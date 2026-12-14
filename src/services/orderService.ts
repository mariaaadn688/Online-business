import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { readJsonSafe } from '../lib/http';
import {
  JobOrder,
  JobOrderFormInput,
  ORDER_CONSTRAINTS,
  OrderStatus,
  ServicePackage,
} from '../types/order';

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

    const toFsNum = (value: number) =>
      Number.isInteger(value)
        ? { integerValue: String(value) }
        : { doubleValue: value };

    const fsOrderRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/online-business-ec249/databases/(default)/documents/orders/${encodeURIComponent(order.id)}`,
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
  const res = await fetch('/api/orders', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const data = await readJsonSafe<{ orders?: JobOrder[]; error?: string }>(
    res,
    'Diwaanka lama soo akhrin karin xilligan.',
  );
  if (!res.ok) {
    throw new Error(data.error || 'Diwaanka lama soo akhrin karin.');
  }
  return Array.isArray(data.orders) ? data.orders : [];
}

export async function updateDiwaankaOrderStatus(
  orderId: string,
  status: OrderStatus,
  adminToken: string,
): Promise<JobOrder> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await readJsonSafe<{ order?: JobOrder; error?: string }>(
    res,
    'Xaaladda lama cusboonaysiin karin xilligan.',
  );
  if (!res.ok || !data.order) {
    throw new Error(data.error || 'Xaaladda lama cusboonaysiin karin.');
  }
  return data.order;
}

export async function deleteDiwaankaOrder(
  orderId: string,
  adminToken: string,
): Promise<void> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await readJsonSafe<{ ok?: boolean; error?: string }>(
    res,
    'Dalabka lama tirtiri karin xilligan.',
  );
  if (!res.ok) {
    throw new Error(data.error || 'Dalabka lama tirtiri karin.');
  }
}
