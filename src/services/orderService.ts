import { User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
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
  _services: ServicePackage[],
  user: User | null,
): Promise<JobOrder> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Dalabka lama diri karin xilligan.');
  }
  const order = data.order as JobOrder;

  const ownerId = user && user.emailVerified ? user.uid : 'guest';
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
      // Server persistence already succeeded; keep customer order flow intact
    }
  }

  return order;
}

export async function fetchDiwaankaOrders(adminToken: string): Promise<JobOrder[]> {
  const res = await fetch('/api/orders', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Diwaanka lama soo akhrin karin.');
  }
  return Array.isArray(data.orders) ? (data.orders as JobOrder[]) : [];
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Xaaladda lama cusboonaysiin karin.');
  }
  return data.order as JobOrder;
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Dalabka lama tirtiri karin.');
  }
}
