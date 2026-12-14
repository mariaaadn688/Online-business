import { ServiceCategory, ServicePackage } from '../types/order';

export const SERVICE_PACKAGES: ServicePackage[] = [
  {
    id: 'maamulka-kooxda',
    title: 'Maamulka Kooxda & Hawlaha',
    subtitle: 'Jadwaleyn, warbixin, iyo dabagal',
    description:
      'Dejinta habraaca shaqada kooxda, u qaybinta hawlaha shaqaalaha, iyo kormeerka natiijada toddobaadlaha ah.',
    category: 'maamul',
    categoryLabel: 'Maamulka kooxda',
    price: 280,
    durationDays: '3 maalmood',
    expertName: 'Axmed Cabdullaahi',
    expertRating: '4.9/5',
    deliverables: [
      'Jadwalka hawlaha toddobaadlaha ah',
      'Dejinta KPIs-ka shaqaalaha',
      'Habka warbixinta maalinlaha ah',
    ],
  },
  {
    id: 'istiraatiijiyadda-ganacsiga',
    title: 'Istiraatiijiyadda Ganacsiga',
    subtitle: 'Qorshe kobac iyo falanqayn suuq',
    description:
      'Diyaarinta qorshe ganacsi oo dhammaystiran, daraasadda tartanka, iyo habaynta ilaha dakhliga.',
    category: 'ganacsi',
    categoryLabel: 'Ganacsiga',
    price: 450,
    durationDays: '5 maalmood',
    expertName: 'Hodan Maxamed',
    expertRating: '5.0/5',
    imageUrl: '/src/assets/images/service_business_strategy_1797171546231.jpg',
    imageAlt: 'La-talin ganacsi iyo diyaarinta qorshaha kobaca',
    deliverables: [
      'Qorshe kobac 6-bilood ah',
      'Falanqaynta suuqa iyo tartamayaasha',
      'Qaabeynta ilaha dakhliga',
    ],
  },
  {
    id: 'ololaha-suuqgeynta',
    title: 'Ololaha Suuqgeynta Dhijitaalka',
    subtitle: 'Baraha bulshada & xayeysiinta',
    description:
      'Abuurista qorshe suuqgeyn oo keena macaamiil cusub, nuxur soo jiidasho leh, iyo cabbirka natiijada.',
    category: 'suuqgeyn',
    categoryLabel: 'Suuqgeynta',
    price: 320,
    durationDays: '4 maalmood',
    expertName: 'Yuusuf Cali',
    expertRating: '4.8/5',
    imageUrl: '/src/assets/images/service_digital_marketing_1797171547699.jpg',
    imageAlt: 'Falanqaynta ololaha suuqgeynta dhijitaalka ah',
    deliverables: [
      'Qorshaha xayeysiinta baraha bulshada',
      'Diyaarinta fariimaha iibka',
      'Warbixinta natiijada ololaha',
    ],
  },
  {
    id: 'xisaabaadka-miisaaniyadda',
    title: 'Xisaabaadka & Miisaaniyadda',
    subtitle: 'Maareynta kharashka iyo faa’iidada',
    description:
      'Habaynta buugaagta xisaabaadka, warbixinnada bilaha ah, iyo qorsheynta miisaaniyadda shirkadda.',
    category: 'ganacsi',
    categoryLabel: 'Ganacsiga',
    price: 240,
    durationDays: '3 maalmood',
    expertName: 'Fartuun Xasan',
    expertRating: '4.9/5',
    deliverables: [
      'Nidaamka diiwaanka dakhliga & kharashka',
      'Warbixin maaliyadeed oo bille ah',
      'Talooyin lagu dhimo kharashka',
    ],
  },
  {
    id: 'dhisidda-summada',
    title: 'Dhisidda Summada & Fariinta',
    subtitle: 'Aqoonsi ganacsi oo gaar ah',
    description:
      'Diyaarinta summada ganacsiga, hagaha muuqaalka, iyo fariinta suuqgeynta ee soo jiidata macaamiisha.',
    category: 'suuqgeyn',
    categoryLabel: 'Suuqgeynta',
    price: 390,
    durationDays: '5 maalmood',
    expertName: 'Sharmaarke Nuur',
    expertRating: '4.8/5',
    deliverables: [
      'Hagaha midabada iyo summada',
      'Fariinta kooban ee ganacsiga',
      'Qaabka bandhigga baraha bulshada',
    ],
  },
  {
    id: 'taageerada-macaamiisha',
    title: 'Taageerada Macaamiisha & CRM',
    subtitle: 'Daryeelka iyo ilaalinta macaamiisha',
    description:
      'Dejinta nidaamka jawaab-celinta degdegga ah iyo maareynta xiriirka macaamiisha si joogto ah.',
    category: 'maamul',
    categoryLabel: 'Maamulka kooxda',
    price: 210,
    durationDays: '2 maalmood',
    expertName: 'Samsam Faarax',
    expertRating: '4.9/5',
    deliverables: [
      'Habraaca jawaab-celinta WhatsApp & Telefoon',
      'Diiwaanka dabagalka macaamiisha',
      'Tababar kooban oo kooxda ah',
    ],
  },
];

export const CATEGORY_OPTIONS = [
  { id: 'all', label: 'Dhammaan' },
  { id: 'maamul', label: 'Maamulka kooxda' },
  { id: 'ganacsi', label: 'Ganacsiga' },
  { id: 'suuqgeyn', label: 'Suuqgeynta' },
] as const;

export const COMMON_LOCATIONS = [
  'Nairobi',
  'Jigjiga',
  'Dubai',
  'London',
  'Minneapolis',
  'Stockholm',
  'Toronto',
  'Addis Ababa',
];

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
