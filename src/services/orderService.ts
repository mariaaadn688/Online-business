import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  buildAdminHeaders,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { readJsonSafe } from '../lib/http';
import {
  JobOrder,
  JobOrderFormInput,
  ORDER_CONSTRAINTS,
  OrderStatus,
  ServiceCategory,
  ServicePackage,
} from '../types/order';

function docToJobOrder(id: string, raw: Record<string, unknown>): JobOrder {
  const createdAtRaw = raw.createdAt as { toMillis?: () => number } | number | undefined;
  const updatedAtRaw = raw.updatedAt as { toMillis?: () => number } | number | undefined;
  const createdAtMs =
    createdAtRaw && typeof createdAtRaw === 'object' && typeof createdAtRaw.toMillis === 'function'
      ? createdAtRaw.toMillis()
      : typeof createdAtRaw === 'number'
        ? createdAtRaw
        : Date.now();
  const updatedAtMs =
    updatedAtRaw && typeof updatedAtRaw === 'object' && typeof updatedAtRaw.toMillis === 'function'
      ? updatedAtRaw.toMillis()
      : typeof updatedAtRaw === 'number'
        ? updatedAtRaw
        : createdAtMs;

  return {
    id,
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

async function sendNetlifyTelegramOrderAlert(order: JobOrder): Promise<void> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);
  try {
    await fetch('/.netlify/functions/telegram-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        order: {
          id: order.id,
          orderCode: order.orderCode,
          serviceName: order.serviceName,
          customerName: order.customerName,
          location: order.location,
          phone: order.phone,
          whatsapp: order.whatsapp,
          brief: order.brief,
        },
      }),
      signal: controller.signal,
    });
  } catch {
    // Non-blocking: customer order must remain saved even if Telegram endpoint is absent
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function createJobOrder(
  input: JobOrderFormInput,
  services: ServicePackage[],
  user: User | null,
): Promise<JobOrder> {
  let order: JobOrder | null = null;
  let apiReachable = false;
  let savedByServer = false;

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      apiReachable = true;
      const data = await readJsonSafe<{
        order?: JobOrder;
        firestoreSaved?: boolean;
        error?: string;
      }>(res, 'Dalabka lama diri karin xilligan.');
      if (!res.ok || !data.order) {
        throw new Error(data.error || 'Dalabka lama diri karin xilligan.');
      }
      order = data.order;
      savedByServer = Boolean(data.firestoreSaved);
    }
  } catch (err) {
    if (apiReachable) {
      throw err;
    }
  }

  if (order && savedByServer) {
    return order;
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
  }

  // Persist directly to primary Firebase Firestore (e.g., static host or server retry)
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
      ownerId: apiReachable ? 'guest' : ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    if (!apiReachable) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${order.id}`);
    }
  }

  if (!apiReachable) {
    await sendNetlifyTelegramOrderAlert(order);
  }

  return order;
}

export async function fetchDiwaankaOrders(adminToken: string): Promise<JobOrder[]> {
  try {
    const res = await fetch('/api/orders', {
      headers: await buildAdminHeaders(adminToken),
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

  // Static-host fallback: read orders from primary Firestore SDK
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return snap.docs
      .map((d) => docToJobOrder(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function updateDiwaankaOrderStatus(
  orderId: string,
  status: OrderStatus,
  adminToken: string,
): Promise<JobOrder> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: await buildAdminHeaders(adminToken, {
        'Content-Type': 'application/json',
      }),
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

  // Static-host fallback: update primary Firestore SDK
  const orderRef = doc(db, 'orders', orderId);
  try {
    await updateDoc(orderRef, {
      status,
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(orderRef);
    if (!snap.exists()) {
      throw new Error('Dalabka lama helin.');
    }
    return docToJobOrder(snap.id, snap.data() as Record<string, unknown>);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function deleteDiwaankaOrder(
  orderId: string,
  adminToken: string,
): Promise<void> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: await buildAdminHeaders(adminToken),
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

  try {
    await deleteDoc(doc(db, 'orders', orderId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`);
  }
}
