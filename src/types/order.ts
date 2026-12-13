export type ServiceCategory = 'maamul' | 'ganacsi' | 'suuqgeyn';

export type SpeedTier = 'caadi' | 'degdeg';

export type OrderStatus = 'cusub' | 'socda' | 'dib_u_eegis' | 'dhammaaday';

export interface ServicePackage {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: ServiceCategory;
  categoryLabel: string;
  price: number;
  durationDays: string;
  expertName: string;
  expertRating: string;
  imageUrl?: string;
  imageAlt?: string;
  deliverables: string[];
}

export interface JobOrder {
  id: string;
  orderCode: string;
  serviceId: string;
  serviceName: string;
  serviceCategory: ServiceCategory;
  basePrice: number;
  speedTier: SpeedTier;
  speedFee: number;
  totalPrice: number;
  estimatedDays: string;
  customerName: string;
  location: string;
  phone: string;
  whatsapp: string;
  companyName: string;
  brief: string;
  status: OrderStatus;
  assignedExpert: string;
  ownerId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface JobOrderFormInput {
  serviceId: string;
  speedTier: SpeedTier;
  customerName: string;
  location: string;
  phone: string;
  whatsapp: string;
  companyName: string;
  brief: string;
}

/**
 * Synchronized verbatim with firebase-blueprint.json & firestore.rules.
 */
export const ORDER_CONSTRAINTS = {
  customerName: { minLength: 2, maxLength: 100 },
  location: { minLength: 2, maxLength: 120 },
  phone: { minLength: 6, maxLength: 24, pattern: /^[+0-9 ()-]{6,24}$/ },
  whatsapp: { minLength: 6, maxLength: 24, pattern: /^[+0-9 ()-]{6,24}$/ },
  companyName: { maxLength: 100 },
  brief: { minLength: 5, maxLength: 1500 },
  speedFeeExpedited: 60,
} as const;

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bgClass: string; textClass: string }
> = {
  cusub: {
    label: 'Cusub',
    bgClass: 'bg-secondary-container',
    textClass: 'text-on-secondary-container',
  },
  socda: {
    label: 'Socda',
    bgClass: 'bg-surface-container-high',
    textClass: 'text-on-surface',
  },
  dib_u_eegis: {
    label: 'Dib-u-eegis',
    bgClass: 'bg-amber-100',
    textClass: 'text-amber-900',
  },
  dhammaaday: {
    label: 'Dhammaaday',
    bgClass: 'bg-primary/10',
    textClass: 'text-primary',
  },
};
