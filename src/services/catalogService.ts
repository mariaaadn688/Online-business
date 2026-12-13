import { SERVICE_PACKAGES } from '../data/services';
import { ServiceCategory, ServicePackage } from '../types/order';

export interface ServiceMutationPayload {
  title: string;
  subtitle: string;
  description: string;
  category: ServiceCategory;
  price: number;
  durationDays: string;
  expertName: string;
  imageUrl?: string;
  deliverables: string[];
}

export async function fetchServices(): Promise<ServicePackage[]> {
  try {
    const res = await fetch('/api/services');
    if (!res.ok) return SERVICE_PACKAGES;
    const data = await res.json();
    return Array.isArray(data.services) ? (data.services as ServicePackage[]) : SERVICE_PACKAGES;
  } catch {
    return SERVICE_PACKAGES;
  }
}

export async function uploadJobImage(
  dataUrl: string,
  adminToken: string,
): Promise<string> {
  const res = await fetch('/api/services/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ dataUrl }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Sawirka lama soo gelin karin.');
  }
  return String(data.imageUrl);
}

export async function createServiceItem(
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  const res = await fetch('/api/services', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Shaqada lama kaydin karin.');
  }
  return data.service as ServicePackage;
}

export async function updateServiceItem(
  id: string,
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Shaqada lama cusboonaysiin karin.');
  }
  return data.service as ServicePackage;
}

export async function deleteServiceItem(
  id: string,
  adminToken: string,
): Promise<void> {
  const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Shaqada lama tirtiri karin.');
  }
}
