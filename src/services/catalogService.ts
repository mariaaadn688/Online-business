import { readJsonSafe } from '../lib/http';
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

const FIRESTORE_REST_BASE =
  'https://firestore.googleapis.com/v1/projects/online-business-ec249/databases/(default)/documents';

type FsVal =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { arrayValue: { values?: FsVal[] } };

function readFsValue(val: FsVal | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => readFsValue(v));
  }
  return undefined;
}

function readFsFields(fields: Record<string, FsVal> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = readFsValue(v);
  }
  return out;
}

async function fetchServicesFromFirestoreRest(): Promise<ServicePackage[] | null> {
  try {
    const res = await fetch(`${FIRESTORE_REST_BASE}/services?pageSize=100`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      documents?: Array<{ name: string; fields?: Record<string, FsVal> }>;
    };
    const docs = (json.documents || []).map((doc) => ({
      id: doc.name.split('/').pop() || '',
      data: readFsFields(doc.fields),
    }));
    if (docs.length === 0) return null;

    docs.sort((a, b) => {
      const sa = typeof a.data.sortOrder === 'number' ? a.data.sortOrder : 9999;
      const sb = typeof b.data.sortOrder === 'number' ? b.data.sortOrder : 9999;
      if (sa !== sb) return sa - sb;
      return (Number(b.data.updatedAtMs) || 0) - (Number(a.data.updatedAtMs) || 0);
    });

    const categoryLabels: Record<ServiceCategory, string> = {
      maamul: 'Maamulka kooxda',
      ganacsi: 'Ganacsiga',
      suuqgeyn: 'Suuqgeynta',
    };

    const parsed: ServicePackage[] = [];
    for (const d of docs) {
      const title = typeof d.data.title === 'string' ? d.data.title : '';
      if (!d.id || !title) continue;
      const category = (
        ['maamul', 'ganacsi', 'suuqgeyn'].includes(String(d.data.category))
          ? d.data.category
          : 'maamul'
      ) as ServiceCategory;
      parsed.push({
        id: d.id,
        title,
        subtitle: typeof d.data.subtitle === 'string' ? d.data.subtitle : '',
        description: typeof d.data.description === 'string' ? d.data.description : '',
        category,
        categoryLabel:
          typeof d.data.categoryLabel === 'string'
            ? d.data.categoryLabel
            : categoryLabels[category],
        price: Number(d.data.price) || 0,
        durationDays:
          typeof d.data.durationDays === 'string' ? d.data.durationDays : '3 maalmood',
        expertName:
          typeof d.data.expertName === 'string' ? d.data.expertName : 'Online business',
        expertRating:
          typeof d.data.expertRating === 'string' ? d.data.expertRating : '5.0/5',
        ...(typeof d.data.imageUrl === 'string' && d.data.imageUrl
          ? { imageUrl: d.data.imageUrl }
          : {}),
        ...(typeof d.data.imageAlt === 'string' && d.data.imageAlt
          ? { imageAlt: d.data.imageAlt }
          : {}),
        deliverables: Array.isArray(d.data.deliverables)
          ? d.data.deliverables.filter((x): x is string => typeof x === 'string')
          : [],
      });
    }
    if (parsed.length === 0) return null;

    const resolved = await Promise.all(
      parsed.map(async (svc) => {
        if (svc.imageUrl?.startsWith('/api/job-images/')) {
          const dataUrl = await resolveJobImageFallbackUrl(svc.imageUrl);
          if (dataUrl) {
            return { ...svc, imageUrl: dataUrl };
          }
        }
        return svc;
      }),
    );
    return resolved;
  } catch {
    return null;
  }
}

const jobImageFallbackCache = new Map<string, Promise<string | null>>();

export function resolveJobImageFallbackUrl(imageUrl: string): Promise<string | null> {
  if (!imageUrl.startsWith('/api/job-images/')) {
    return Promise.resolve(null);
  }
  const imageId = imageUrl.slice('/api/job-images/'.length).trim();
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(imageId)) {
    return Promise.resolve(null);
  }

  const existing = jobImageFallbackCache.get(imageId);
  if (existing) return existing;

  const task = (async (): Promise<string | null> => {
    try {
      const metaRes = await fetch(`${FIRESTORE_REST_BASE}/job_images/${imageId}`);
      if (!metaRes.ok) return null;
      const metaDoc = (await metaRes.json()) as { fields?: Record<string, FsVal> };
      const meta = readFsFields(metaDoc.fields);
      const mimeType = typeof meta.mimeType === 'string' ? meta.mimeType : '';
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        return null;
      }

      const totalChunks = Number(meta.totalChunks) || 1;
      let base64 = '';
      if (totalChunks === 1 && typeof meta.data === 'string') {
        base64 = meta.data;
      } else if (totalChunks > 1 && totalChunks <= 20) {
        const chunkPromises = Array.from({ length: totalChunks }, (_, i) =>
          fetch(`${FIRESTORE_REST_BASE}/job_images/${imageId}_c${i}`)
            .then((r) => (r.ok ? (r.json() as Promise<{ fields?: Record<string, FsVal> }>) : null))
            .catch(() => null),
        );
        const chunkDocs = await Promise.all(chunkPromises);
        for (const chunkDoc of chunkDocs) {
          const chunkData = chunkDoc ? readFsFields(chunkDoc.fields).data : undefined;
          if (typeof chunkData !== 'string') return null;
          base64 += chunkData;
        }
      } else {
        return null;
      }

      if (!/^[A-Za-z0-9+/=]+$/.test(base64)) {
        jobImageFallbackCache.delete(imageId);
        return null;
      }
      return `data:${mimeType};base64,${base64}`;
    } catch {
      jobImageFallbackCache.delete(imageId);
      return null;
    }
  })();

  const guardedTask = task.then((result) => {
    if (!result) {
      jobImageFallbackCache.delete(imageId);
    }
    return result;
  });

  jobImageFallbackCache.set(imageId, guardedTask);
  return guardedTask;
}

export async function fetchServices(): Promise<ServicePackage[]> {
  try {
    const res = await fetch('/api/services');
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data.services) && data.services.length > 0) {
        return data.services as ServicePackage[];
      }
    }
  } catch {
    // Fall through to direct Firestore REST read (static hosts like Netlify)
  }

  const fsServices = await fetchServicesFromFirestoreRest();
  return fsServices ?? SERVICE_PACKAGES;
}

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  maamul: 'Maamulka kooxda',
  ganacsi: 'Ganacsiga',
  suuqgeyn: 'Suuqgeynta',
};

function sanitizeSlugId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const rand = Math.floor(100000 + Math.random() * 900000).toString(16);
  return `${base || 'shaqo'}-${rand}`;
}

function buildFsServiceFields(
  svc: ServicePackage,
  sortOrder: number,
): Record<string, FsVal> {
  const deliverables =
    svc.deliverables.length > 0
      ? svc.deliverables
      : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'];
  const fields: Record<string, FsVal> = {
    id: { stringValue: svc.id },
    title: { stringValue: svc.title },
    subtitle: { stringValue: svc.subtitle },
    description: { stringValue: svc.description },
    category: { stringValue: svc.category },
    categoryLabel: { stringValue: svc.categoryLabel },
    price: { integerValue: String(Math.round(svc.price)) },
    durationDays: { stringValue: svc.durationDays },
    expertName: { stringValue: svc.expertName },
    expertRating: { stringValue: svc.expertRating || '5.0/5' },
    deliverables: {
      arrayValue: {
        values: deliverables.map((item) => ({ stringValue: item })),
      },
    },
    sortOrder: { integerValue: String(Math.round(sortOrder)) },
    updatedAtMs: { integerValue: String(Date.now()) },
  };
  if (svc.imageUrl) {
    fields.imageUrl = { stringValue: svc.imageUrl };
    fields.imageAlt = { stringValue: svc.imageAlt || svc.title };
  }
  return fields;
}

export async function uploadJobImage(
  dataUrl: string,
  adminToken: string,
): Promise<string> {
  try {
    const res = await fetch('/api/services/upload-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ dataUrl }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ imageUrl?: string; error?: string }>(
        res,
        'Sawirka lama soo gelin karin xilligan.',
      );
      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || 'Sawirka lama soo gelin karin.');
      }
      return String(data.imageUrl);
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Static-host fallback: save directly to Firestore job_images
  const match = dataUrl.match(
    /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/,
  );
  if (!match) {
    throw new Error('Fadlan dooro sawir sax ah (PNG, JPG, ama WEBP).');
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const base64 = match[2];
  const uuid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const imageId = `job_${uuid}`;
  const CHUNK_SIZE = 600_000;
  const now = Date.now();

  if (base64.length <= CHUNK_SIZE) {
    const r = await fetch(`${FIRESTORE_REST_BASE}/job_images/${imageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          mimeType: { stringValue: mimeType },
          ext: { stringValue: ext },
          totalChunks: { integerValue: '1' },
          data: { stringValue: base64 },
          updatedAtMs: { integerValue: String(now) },
        },
      }),
    });
    if (!r.ok) throw new Error('Sawirka lama kaydin karin.');
  } else {
    const totalChunks = Math.ceil(base64.length / CHUNK_SIZE);
    for (let i = 0; i < totalChunks; i++) {
      const cr = await fetch(`${FIRESTORE_REST_BASE}/job_images/${imageId}_c${i}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            data: { stringValue: base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE) },
          },
        }),
      });
      if (!cr.ok) throw new Error('Sawirka lama kaydin karin.');
    }
    const mr = await fetch(`${FIRESTORE_REST_BASE}/job_images/${imageId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          mimeType: { stringValue: mimeType },
          ext: { stringValue: ext },
          totalChunks: { integerValue: String(totalChunks) },
          updatedAtMs: { integerValue: String(now) },
        },
      }),
    });
    if (!mr.ok) throw new Error('Sawirka lama kaydin karin.');
  }

  return `/api/job-images/${imageId}`;
}

export async function createServiceItem(
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  try {
    const res = await fetch('/api/services', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ service?: ServicePackage; error?: string }>(
        res,
        'Shaqada lama kaydin karin xilligan.',
      );
      if (!res.ok || !data.service) {
        throw new Error(data.error || 'Shaqada lama kaydin karin.');
      }
      return data.service;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const created: ServicePackage = {
    id: sanitizeSlugId(payload.title),
    title: payload.title,
    subtitle: payload.subtitle,
    description: payload.description,
    category: payload.category,
    categoryLabel: CATEGORY_LABELS[payload.category],
    price: Math.round(payload.price),
    durationDays: payload.durationDays,
    expertName: payload.expertName,
    expertRating: '5.0/5',
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl, imageAlt: payload.title } : {}),
    deliverables:
      payload.deliverables.length > 0
        ? payload.deliverables
        : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'],
  };

  const fsRes = await fetch(`${FIRESTORE_REST_BASE}/services/${encodeURIComponent(created.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: buildFsServiceFields(created, -Date.now()) }),
  });
  if (!fsRes.ok) throw new Error('Shaqada lama kaydin karin.');
  return created;
}

export async function updateServiceItem(
  id: string,
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  try {
    const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ service?: ServicePackage; error?: string }>(
        res,
        'Shaqada lama cusboonaysiin karin xilligan.',
      );
      if (!res.ok || !data.service) {
        throw new Error(data.error || 'Shaqada lama cusboonaysiin karin.');
      }
      return data.service;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const updated: ServicePackage = {
    id,
    title: payload.title,
    subtitle: payload.subtitle,
    description: payload.description,
    category: payload.category,
    categoryLabel: CATEGORY_LABELS[payload.category],
    price: Math.round(payload.price),
    durationDays: payload.durationDays,
    expertName: payload.expertName,
    expertRating: '5.0/5',
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl, imageAlt: payload.title } : {}),
    deliverables:
      payload.deliverables.length > 0
        ? payload.deliverables
        : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'],
  };

  const fsRes = await fetch(`${FIRESTORE_REST_BASE}/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: buildFsServiceFields(updated, 0) }),
  });
  if (!fsRes.ok) throw new Error('Shaqada lama cusboonaysiin karin.');
  return updated;
}

export async function deleteServiceItem(
  id: string,
  adminToken: string,
): Promise<void> {
  try {
    const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = await readJsonSafe<{ ok?: boolean; error?: string }>(
        res,
        'Shaqada lama tirtiri karin xilligan.',
      );
      if (!res.ok) {
        throw new Error(data.error || 'Shaqada lama tirtiri karin.');
      }
      return;
    }
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  const fsRes = await fetch(`${FIRESTORE_REST_BASE}/services/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!fsRes.ok) throw new Error('Shaqada lama tirtiri karin.');
}
