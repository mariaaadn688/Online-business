import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { readJsonSafe } from '../lib/http';
import {
  JobOrder,
  JobOrderFormInput,
  ORDER_CONSTRAINTS,
  OrderStatus,
  ServiceCategory,
  ServicePackage,
} from '../types/order';

const EC249_FIRESTORE_BASE =
  'https://firestore.googleapis.com/v1/projects/online-business-ec249/databases/(default)/documents';

type FsVal =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { timestampValue: string };

function readFsNum(v: FsVal | undefined, fallback = 0): number {
  if (!v) return fallback;
  if ('integerValue' in v) return Number(v.integerValue) || fallback;
  if ('doubleValue' in v) return Number(v.doubleValue) || fallback;
  if ('timestampValue' in v) return Date.parse(v.timestampValue) || fallback;
  return fallback;
}

function readFsStr(v: FsVal | undefined, fallback = ''): string {
  if (!v) return fallback;
  if ('stringValue' in v) return v.stringValue;
  return fallback;
}

function toFsNum(value: number) {
  return Number.isInteger(value)
    ? { integerValue: String(value) }
    : { doubleValue: value };
}

function normalizeRestOrder(
  id: string,
  fields: Record<string, FsVal> | undefined,
): JobOrder | null {
  if (!fields) return null;
  const customerName = readFsStr(fields.customerName);
  if (!customerName) return null;
  const statusRaw = readFsStr(fields.status, 'cusub');
  const status = (
    ['cusub', 'socda', 'dib_u_eegis', 'dhammaaday'].includes(statusRaw)
      ? statusRaw
      : 'cusub'
  ) as OrderStatus;
  const catRaw = readFsStr(fields.serviceCategory, 'maamul');
  const serviceCategory = (
    ['maamul', 'ganacsi', 'suuqgeyn'].includes(catRaw) ? catRaw : 'maamul'
  ) as ServiceCategory;
  const createdAtMs = readFsNum(fields.createdAtMs, Date.now());
  return {
    id,
    orderCode: readFsStr(fields.orderCode, 'OB-000'),
    serviceId: readFsStr(fields.serviceId),
    serviceName: readFsStr(fields.serviceName),
    serviceCategory,
    basePrice: readFsNum(fields.basePrice),
    speedTier: readFsStr(fields.speedTier) === 'degdeg' ? 'degdeg' : 'caadi',
    speedFee: readFsNum(fields.speedFee),
    totalPrice: readFsNum(fields.totalPrice),
    estimatedDays: readFsStr(fields.estimatedDays, '3 maalmood'),
    customerName,
    location: readFsStr(fields.location),
    phone: readFsStr(fields.phone),
    whatsapp: readFsStr(fields.whatsapp),
    companyName: readFsStr(fields.companyName),
    brief: readFsStr(fields.brief),
    status,
    assignedExpert: readFsStr(fields.assignedExpert),
    ownerId: readFsStr(fields.ownerId, 'guest'),
    createdAtMs,
    updatedAtMs: readFsNum(fields.updatedAtMs, createdAtMs),
  };
}

export function validateOrderInput(input: JobOrderFormInput): string | null {
  const name = input.customerName.trim();
  const location = input.location.trim();
  const phone = input.phone.trim();
  const whatsapp = input.whatsapp.trim();
  const company = input.companyName.trim();
  const brief = input.brief.trim();

  if (
    name.length < ORDER_CONSTRAINTS.customerName.minLength ||
    name.length > ORDER_CONSTRAINTS.customerName.maxLength
  ) {
    return 'Fadlan geli magacaaga oo dhammaystiran (ugu yaraan 2 xaraf).';
  }
  if (
    location.length < ORDER_CONSTRAINTS.location.minLength ||
    location.length > ORDER_CONSTRAINTS.location.maxLength
  ) {
    return 'Fadlan geli goobta aad ku sugan tahay (magaalada ama degmada).';
  }
  if (!ORDER_CONSTRAINTS.phone.pattern.test(phone)) {
    return 'Fadlan geli lambar taleefan oo sax ah (tusaale: +252 61 500 0000).';
  }
  if (!ORDER_CONSTRAINTS.whatsapp.pattern.test(whatsapp)) {
    return 'Fadlan geli lambar WhatsApp oo sax ah (tusaale: +252 61 500 0000).';
  }
  if (company.length > ORDER_CONSTRAINTS.companyName.maxLength) {
    return 'Magaca shirkadda waa inuu ka yaraado 100 xaraf.';
  }
  if (
    brief.length < ORDER_CONSTRAINTS.brief.minLength ||
    brief.length > ORDER_CONSTRAINTS.brief.maxLength
  ) {
    return 'Fadlan qor faahfaahin kooban oo ku saabsan shaqada (ugu yaraan 5 xaraf).';
  }
  return null;
}

export async function createJobOrder(
  input: JobOrderFormInput,
  services: ServicePackage[],
  user: User | null,
): Promise<JobOrder> {
  let order: JobOrder | null = null;
  let apiReachable = false;

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      apiReachable = true;
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Dalabka lama diri karin xilligan.');
      }
      order = data.order as JobOrder;
    }
  } catch (err) {
    if (apiReachable) {
      throw err;
    }
  }

  const ownerId = user && user.emailVerified ? user.uid : 'guest';

  if (!order) {
    const pkg = services.find((s) => s.id === input.serviceId) ?? services[0];
    if (!pkg) {
      throw new Error('Adeegga la doortay lama helin.');
    }
    const now = Date.now();
    const speedFee = input.speedTier === 'degdeg' ? 60 : 0;
    const orderId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord-${now}-${Math.floor(Math.random() * 10000)}`;
    order = {
      id: orderId,
      orderCode: `OB-${Math.floor(410 + Math.random() * 580)}`,
      serviceId: pkg.id,
      serviceName: pkg.title,
      serviceCategory: pkg.category,
      basePrice: pkg.price,
      speedTier: input.speedTier,
      speedFee,
      totalPrice: pkg.price + speedFee,
      estimatedDays: pkg.durationDays,
      customerName: input.customerName.trim(),
      location: input.location.trim(),
      phone: input.phone.trim(),
      whatsapp: input.whatsapp.trim(),
      companyName: input.companyName.trim(),
      brief: input.brief.trim(),
      status: 'cusub',
      assignedExpert: pkg.expertName,
      ownerId,
      createdAtMs: now,
      updatedAtMs: now,
    };

    const fsOrderRes = await fetch(
      `${EC249_FIRESTORE_BASE}/orders/${encodeURIComponent(order.id)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            id: { stringValue: order.id },
            orderCode: { stringValue: order.orderCode },
            serviceId: { stringValue: order.serviceId },
            serviceName: { stringValue: order.serviceName },
            serviceCategory: { stringValue: order.serviceCategory },
            basePrice: toFsNum(order.basePrice),
            speedTier: { stringValue: order.speedTier },
            speedFee: toFsNum(order.speedFee),
            totalPrice: toFsNum(order.totalPrice),
            estimatedDays: { stringValue: order.estimatedDays },
            customerName: { stringValue: order.customerName },
            location: { stringValue: order.location },
            phone: { stringValue: order.phone },
            whatsapp: { stringValue: order.whatsapp },
            companyName: { stringValue: order.companyName },
            brief: { stringValue: order.brief },
            status: { stringValue: order.status },
            assignedExpert: { stringValue: order.assignedExpert },
            ownerId: { stringValue: order.ownerId },
            createdAtMs: toFsNum(order.createdAtMs),
            updatedAtMs: toFsNum(order.updatedAtMs),
          },
        }),
      },
    );
    if (!fsOrderRes.ok) {
      throw new Error('Dalabka lama diri karin xilligan.');
    }
  }

  try {
    await setDoc(doc(db, 'orders', order.id), {
      orderCode: order.orderCode,
      serviceId: order.serviceId,
      serviceName: order.serviceName,
      serviceCategory: order.serviceCategory,
      basePrice: order.basePrice,
      speedTier: order.speedTier,
      speedFee: order.speedFee,
      totalPrice: order.totalPrice,
      estimatedDays: order.estimatedDays,
      customerName: order.customerName,
      location: order.location,
      phone: order.phone,
      whatsapp: order.whatsapp,
      companyName: order.companyName,
      brief: order.brief,
      status: 'cusub',
      assignedExpert: order.assignedExpert,
      ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.CREATE, `orders/${order.id}`);
    } catch {
      // Primary persistence already succeeded; keep customer order flow intact
    }
  }

  return order;
}

export async function fetchDiwaankaOrders(adminToken: string): Promise<JobOrder[]> {
  try {
    const res = await fetch('/api/orders', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ orders?: JobOrder[]; error?: string }>(
        res,
        'Diwaanka lama soo akhrin karin xilligan.',
      );
      if (!res.ok) {
        throw new Error(data.error || 'Diwaanka lama soo akhrin karin.');
      }
      return Array.isArray(data.orders) ? data.orders : [];
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Static-host fallback: read orders from Firestore
  const merged = new Map<string, JobOrder>();
  try {
    const res = await fetch(`${EC249_FIRESTORE_BASE}/orders?pageSize=100`);
    if (res.ok) {
      const json = (await res.json()) as {
        documents?: Array<{ name: string; fields?: Record<string, FsVal> }>;
      };
      for (const d of json.documents || []) {
        const id = d.name.split('/').pop() || '';
        const norm = normalizeRestOrder(id, d.fields);
        if (norm) merged.set(norm.id, norm);
      }
    }
  } catch {
    // Ignore secondary read error
  }

  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    for (const d of snap.docs) {
      if (merged.has(d.id)) continue;
      const raw = d.data();
      const createdAtMs =
        typeof raw.createdAt?.toMillis === 'function'
          ? raw.createdAt.toMillis()
          : Date.now();
      const updatedAtMs =
        typeof raw.updatedAt?.toMillis === 'function'
          ? raw.updatedAt.toMillis()
          : createdAtMs;
      merged.set(d.id, {
        id: d.id,
        orderCode: String(raw.orderCode || 'OB-000'),
        serviceId: String(raw.serviceId || ''),
        serviceName: String(raw.serviceName || ''),
        serviceCategory: (raw.serviceCategory || 'maamul') as ServiceCategory,
        basePrice: Number(raw.basePrice) || 0,
        speedTier: raw.speedTier === 'degdeg' ? 'degdeg' : 'caadi',
        speedFee: Number(raw.speedFee) || 0,
        totalPrice: Number(raw.totalPrice) || 0,
        estimatedDays: String(raw.estimatedDays || '3 maalmood'),
        customerName: String(raw.customerName || ''),
        location: String(raw.location || ''),
        phone: String(raw.phone || ''),
        whatsapp: String(raw.whatsapp || ''),
        companyName: String(raw.companyName || ''),
        brief: String(raw.brief || ''),
        status: (raw.status || 'cusub') as OrderStatus,
        assignedExpert: String(raw.assignedExpert || ''),
        ownerId: String(raw.ownerId || 'guest'),
        createdAtMs,
        updatedAtMs,
      });
    }
  } catch {
    // Keep any orders already fetched from REST
  }

  return Array.from(merged.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export async function updateDiwaankaOrderStatus(
  orderId: string,
  status: OrderStatus,
  adminToken: string,
): Promise<JobOrder> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ order?: JobOrder; error?: string }>(
        res,
        'Xaaladda lama cusboonaysiin karin xilligan.',
      );
      if (!res.ok || !data.order) {
        throw new Error(data.error || 'Xaaladda lama cusboonaysiin karin.');
      }
      return data.order;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const now = Date.now();
  const patchRes = await fetch(
    `${EC249_FIRESTORE_BASE}/orders/${encodeURIComponent(orderId)}?updateMask.fieldPaths=status&updateMask.fieldPaths=updatedAtMs`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          status: { stringValue: status },
          updatedAtMs: toFsNum(now),
        },
      }),
    },
  );

  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Primary REST update checked below
  }

  if (!patchRes.ok) {
    throw new Error('Xaaladda lama cusboonaysiin karin.');
  }

  const docJson = (await patchRes.json()) as {
    name: string;
    fields?: Record<string, FsVal>;
  };
  const normalized = normalizeRestOrder(orderId, docJson.fields);
  if (!normalized) {
    throw new Error('Xaaladda lama cusboonaysiin karin.');
  }
  return normalized;
}

export async function deleteDiwaankaOrder(
  orderId: string,
  adminToken: string,
): Promise<void> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ ok?: boolean; error?: string }>(
        res,
        'Dalabka lama tirtiri karin xilligan.',
      );
      if (!res.ok) {
        throw new Error(data.error || 'Dalabka lama tirtiri karin.');
      }
      return;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const delRes = await fetch(
    `${EC249_FIRESTORE_BASE}/orders/${encodeURIComponent(orderId)}`,
    { method: 'DELETE' },
  );
  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch {
    // Primary REST delete checked below
  }
  if (!delRes.ok) {
    throw new Error('Dalabka lama tirtiri karin.');
  }
}
