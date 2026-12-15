import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import {
  buildAdminHeaders,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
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
    expertRating: '5.0/5',
    imageUrl: '/src/assets/images/job_3493bcd6-6315-4f38-ab72-1ec2d68d9b38.jpg',
    imageAlt: 'Maamulka Kooxda & Hawlaha',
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
    expertRating: '5.0/5',
    imageUrl: '/src/assets/images/job_07c460e6-009d-40b7-b5e4-2fe1dacd553c.jpg',
    imageAlt: 'Xisaabaadka & Miisaaniyadda',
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
    expertRating: '5.0/5',
    imageUrl: '/src/assets/images/job_1b415b1c-9240-4de3-a2d2-c94a6ce7a6e9.jpg',
    imageAlt: 'Dhisidda Summada & Fariinta',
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
    expertRating: '5.0/5',
    imageUrl: '/src/assets/images/job_5a2531a2-443a-4296-8f67-e253d15261c5.jpg',
    imageAlt: 'Taageerada Macaamiisha & CRM',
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
  categoryLabel?: string;
  price: number;
  durationDays: string;
  expertName: string;
  imageUrl?: string;
  deliverables: string[];
}

const LEGACY_READONLY_REST_BASE =
  'https://firestore.googleapis.com/v1/projects/online-business-ec249/databases/(default)/documents';

export const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  maamul: 'Maamulka kooxda',
  ganacsi: 'Ganacsiga',
  suuqgeyn: 'Suuqgeynta',
};

export const PRESET_JOB_IMAGES: Array<{ id: string; label: string; url: string }> = [
  {
    id: 'team',
    label: 'Maamul & Koox',
    url: '/src/assets/images/job_3493bcd6-6315-4f38-ab72-1ec2d68d9b38.jpg',
  },
  {
    id: 'strategy',
    label: 'Qorshe Ganacsi',
    url: '/src/assets/images/service_business_strategy_1797171546231.jpg',
  },
  {
    id: 'marketing',
    label: 'Suuqgeyn Dhijitaal',
    url: '/src/assets/images/service_digital_marketing_1797171547699.jpg',
  },
  {
    id: 'finance',
    label: 'Xisaabaad',
    url: '/src/assets/images/job_07c460e6-009d-40b7-b5e4-2fe1dacd553c.jpg',
  },
  {
    id: 'brand',
    label: 'Summad & Naqshad',
    url: '/src/assets/images/job_1b415b1c-9240-4de3-a2d2-c94a6ce7a6e9.jpg',
  },
  {
    id: 'support',
    label: 'Daryeel & CRM',
    url: '/src/assets/images/job_5a2531a2-443a-4296-8f67-e253d15261c5.jpg',
  },
];

const BUNDLED_JOB_IMAGE_FALLBACKS: Record<string, string> = {
  'job_3493bcd6-6315-4f38-ab72-1ec2d68d9b38':
    '/src/assets/images/job_3493bcd6-6315-4f38-ab72-1ec2d68d9b38.jpg',
  'job_07c460e6-009d-40b7-b5e4-2fe1dacd553c':
    '/src/assets/images/job_07c460e6-009d-40b7-b5e4-2fe1dacd553c.jpg',
  'job_1b415b1c-9240-4de3-a2d2-c94a6ce7a6e9':
    '/src/assets/images/job_1b415b1c-9240-4de3-a2d2-c94a6ce7a6e9.jpg',
  'job_5a2531a2-443a-4296-8f67-e253d15261c5':
    '/src/assets/images/job_5a2531a2-443a-4296-8f67-e253d15261c5.jpg',
};

type FsVal =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { arrayValue: { values?: FsVal[] } };

function readLegacyFsString(val: FsVal | undefined): string {
  return val && 'stringValue' in val ? val.stringValue : '';
}

function readLegacyFsNum(val: FsVal | undefined): number {
  if (!val) return 0;
  if ('integerValue' in val) return Number(val.integerValue) || 0;
  if ('doubleValue' in val) return Number(val.doubleValue) || 0;
  return 0;
}

function readLegacyFsStringArray(val: FsVal | undefined): string[] {
  if (!val || !('arrayValue' in val)) return [];
  return (val.arrayValue.values || [])
    .map((item) => readLegacyFsString(item))
    .filter((item) => item.length > 0);
}

const jobImageFallbackCache = new Map<string, Promise<string | null>>();
const jobImageResolvedSync = new Map<string, string>();

export function getCachedJobImageUrl(imageUrl?: string): string | undefined {
  if (!imageUrl) return undefined;
  return jobImageResolvedSync.get(imageUrl) ?? imageUrl;
}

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
      // 1) Read from primary Firebase db first
      const metaSnap = await getDoc(doc(db, 'job_images', imageId));
      if (metaSnap.exists()) {
        const meta = metaSnap.data() as Record<string, unknown>;
        const mimeType = typeof meta.mimeType === 'string' ? meta.mimeType : '';
        if (['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          const totalChunks = Number(meta.totalChunks) || 1;
          let base64 = '';
          if (totalChunks === 1 && typeof meta.data === 'string') {
            base64 = meta.data;
          } else if (totalChunks > 1 && totalChunks <= 20) {
            const chunkSnaps = await Promise.all(
              Array.from({ length: totalChunks }, (_, i) =>
                getDoc(doc(db, 'job_images', `${imageId}_c${i}`)),
              ),
            );
            for (const c of chunkSnaps) {
              const chunkData = c.exists() ? c.data()?.data : undefined;
              if (typeof chunkData !== 'string') {
                base64 = '';
                break;
              }
              base64 += chunkData;
            }
          }
          if (base64 && /^[A-Za-z0-9+/=]+$/.test(base64)) {
            return `data:${mimeType};base64,${base64}`;
          }
        }
      }
    } catch {
      // Fall through to legacy read-only or bundled fallback
    }

    try {
      // 2) Read-only fallback for unmigrated images on static hosts
      const metaRes = await fetch(`${LEGACY_READONLY_REST_BASE}/job_images/${imageId}`);
      if (metaRes.ok) {
        const metaDoc = (await metaRes.json()) as { fields?: Record<string, FsVal> };
        const fields = metaDoc.fields || {};
        const mimeType = readLegacyFsString(fields.mimeType);
        if (['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          const totalChunks = readLegacyFsNum(fields.totalChunks) || 1;
          let base64 = '';
          if (totalChunks === 1) {
            base64 = readLegacyFsString(fields.data);
          } else if (totalChunks > 1 && totalChunks <= 20) {
            const chunkDocs = await Promise.all(
              Array.from({ length: totalChunks }, (_, i) =>
                fetch(`${LEGACY_READONLY_REST_BASE}/job_images/${imageId}_c${i}`)
                  .then((r) => (r.ok ? (r.json() as Promise<{ fields?: Record<string, FsVal> }>) : null))
                  .catch(() => null),
              ),
            );
            for (const chunkDoc of chunkDocs) {
              const chunkData = chunkDoc?.fields ? readLegacyFsString(chunkDoc.fields.data) : '';
              if (!chunkData) {
                base64 = '';
                break;
              }
              base64 += chunkData;
            }
          }

          if (base64 && /^[A-Za-z0-9+/=]+$/.test(base64)) {
            return `data:${mimeType};base64,${base64}`;
          }
        }
      }
    } catch {
      // Fall through to bundled asset fallback
    }

    return BUNDLED_JOB_IMAGE_FALLBACKS[imageId] ?? null;
  })();

  const guardedTask = task.then((result) => {
    if (!result) {
      jobImageFallbackCache.delete(imageId);
    } else {
      jobImageResolvedSync.set(imageUrl, result);
    }
    return result;
  });

  jobImageFallbackCache.set(imageId, guardedTask);
  return guardedTask;
}

async function resolveStaticServiceImages(list: ServicePackage[]): Promise<ServicePackage[]> {
  await Promise.all(
    list.map(async (svc) => {
      if (svc.imageUrl?.startsWith('/api/job-images/')) {
        await resolveJobImageFallbackUrl(svc.imageUrl);
      }
    }),
  );
  return list;
}

async function fetchServicesFromLegacyReadonly(): Promise<ServicePackage[] | null> {
  try {
    const res = await fetch(`${LEGACY_READONLY_REST_BASE}/services?pageSize=100`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      documents?: Array<{ name: string; fields?: Record<string, FsVal> }>;
    };
    const rawDocs = (json.documents || []).map((docItem) => {
      const id = docItem.name.split('/').pop() || '';
      const fields = docItem.fields || {};
      return {
        id,
        sortOrder: readLegacyFsNum(fields.sortOrder) || 9999,
        updatedAtMs: readLegacyFsNum(fields.updatedAtMs) || 0,
        fields,
      };
    });

    rawDocs.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return b.updatedAtMs - a.updatedAtMs;
    });

    const parsed: ServicePackage[] = [];
    for (const d of rawDocs) {
      const title = readLegacyFsString(d.fields.title);
      if (!d.id || !title) continue;
      const rawCat = readLegacyFsString(d.fields.category);
      const category = (
        ['maamul', 'ganacsi', 'suuqgeyn'].includes(rawCat) ? rawCat : 'maamul'
      ) as ServiceCategory;
      const imageUrl = readLegacyFsString(d.fields.imageUrl);
      const imageAlt = readLegacyFsString(d.fields.imageAlt);
      parsed.push({
        id: d.id,
        title,
        subtitle: readLegacyFsString(d.fields.subtitle),
        description: readLegacyFsString(d.fields.description),
        category,
        categoryLabel:
          readLegacyFsString(d.fields.categoryLabel) || CATEGORY_LABELS[category],
        price: readLegacyFsNum(d.fields.price) || 0,
        durationDays: readLegacyFsString(d.fields.durationDays) || '3 maalmood',
        expertName: readLegacyFsString(d.fields.expertName) || 'Online business',
        expertRating: readLegacyFsString(d.fields.expertRating) || '5.0/5',
        ...(imageUrl ? { imageUrl } : {}),
        ...(imageAlt ? { imageAlt } : {}),
        deliverables: readLegacyFsStringArray(d.fields.deliverables),
      });
    }

    if (parsed.length === 0) return null;
    return resolveStaticServiceImages(parsed);
  } catch {
    return null;
  }
}

async function fetchServicesFromPrimaryFirestore(): Promise<ServicePackage[] | null> {
  try {
    const snap = await getDocs(query(collection(db, 'services'), limit(100)));
    if (snap.empty) {
      return fetchServicesFromLegacyReadonly();
    }

    const rawDocs = snap.docs.map((d) => ({
      id: d.id,
      data: d.data() as Record<string, unknown>,
    }));

    rawDocs.sort((a, b) => {
      const sa = typeof a.data.sortOrder === 'number' ? a.data.sortOrder : 9999;
      const sb = typeof b.data.sortOrder === 'number' ? b.data.sortOrder : 9999;
      if (sa !== sb) return sa - sb;
      return (Number(b.data.updatedAtMs) || 0) - (Number(a.data.updatedAtMs) || 0);
    });

    const parsed: ServicePackage[] = [];
    for (const d of rawDocs) {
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
            : CATEGORY_LABELS[category],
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
    if (parsed.length === 0) {
      return fetchServicesFromLegacyReadonly();
    }

    return resolveStaticServiceImages(parsed);
  } catch {
    return fetchServicesFromLegacyReadonly();
  }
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
    // Fall through to primary Firestore SDK read (static hosts like Netlify)
  }

  const fsServices = await fetchServicesFromPrimaryFirestore();
  return fsServices ?? SERVICE_PACKAGES;
}

function sanitizeSlugId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const rand = Math.floor(100000 + Math.random() * 900000).toString(16);
  return `${base || 'shaqo'}-${rand}`;
}

function buildServiceDocPayload(
  svc: ServicePackage,
  sortOrder: number,
): Record<string, unknown> {
  const deliverables =
    svc.deliverables.length > 0
      ? svc.deliverables.slice(0, 10)
      : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'];
  const docObj: Record<string, unknown> = {
    id: svc.id,
    title: svc.title.slice(0, 120),
    subtitle: svc.subtitle.slice(0, 140),
    description: svc.description.slice(0, 1000),
    category: svc.category,
    categoryLabel: svc.categoryLabel,
    price: Math.max(1, Math.min(50000, Math.round(svc.price))),
    durationDays: svc.durationDays.slice(0, 32),
    expertName: svc.expertName.slice(0, 80),
    expertRating: (svc.expertRating || '5.0/5').slice(0, 16),
    deliverables,
    sortOrder,
    updatedAtMs: Date.now(),
  };
  if (svc.imageUrl) {
    docObj.imageUrl = svc.imageUrl.slice(0, 500);
    docObj.imageAlt = (svc.imageAlt || svc.title).slice(0, 200);
  }
  return docObj;
}

export async function uploadJobImage(
  dataUrl: string,
  adminToken: string,
): Promise<string> {
  try {
    const res = await fetch('/api/services/upload-image', {
      method: 'POST',
      headers: await buildAdminHeaders(adminToken, {
        'Content-Type': 'application/json',
      }),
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

  // Static-host fallback: save directly to primary Firestore job_images via SDK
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

  try {
    if (base64.length <= CHUNK_SIZE) {
      await setDoc(doc(db, 'job_images', imageId), {
        mimeType,
        ext,
        totalChunks: 1,
        data: base64,
        updatedAtMs: now,
      });
    } else {
      const totalChunks = Math.ceil(base64.length / CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        await setDoc(doc(db, 'job_images', `${imageId}_c${i}`), {
          data: base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
        });
      }
      await setDoc(doc(db, 'job_images', imageId), {
        mimeType,
        ext,
        totalChunks,
        updatedAtMs: now,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `job_images/${imageId}`);
  }

  const resolvedDataUrl = `data:${mimeType};base64,${base64}`;
  const publicUrl = `/api/job-images/${imageId}`;
  jobImageResolvedSync.set(publicUrl, resolvedDataUrl);
  jobImageFallbackCache.set(imageId, Promise.resolve(resolvedDataUrl));
  return publicUrl;
}

function isSafeServiceImageUrl(url: string): boolean {
  if (!url) return true;
  if (
    url.startsWith('/api/job-images/') ||
    url.startsWith('/uploads/') ||
    url.startsWith('/src/assets/')
  ) {
    return !url.includes('..');
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function validateServiceMutationInput(payload: ServiceMutationPayload): void {
  const title = payload.title.trim();
  const subtitle = payload.subtitle.trim();
  const description = payload.description.trim();
  const categoryLabel = (payload.categoryLabel || '').trim();
  const durationDays = payload.durationDays.trim();
  const expertName = payload.expertName.trim();
  const imageUrl = (payload.imageUrl || '').trim();
  const price = Number(payload.price);

  if (title.length < 2 || title.length > 120) {
    throw new Error('Cinwaanka shaqada waa inuu ahaadaa 2 ilaa 120 xaraf.');
  }
  if (subtitle.length < 2 || subtitle.length > 140) {
    throw new Error('Magaca shirkadda / qaybta waa inuu ahaadaa 2 ilaa 140 xaraf.');
  }
  if (description.length < 5 || description.length > 1000) {
    throw new Error('Faahfaahinta shaqada waa inay ahaataa 5 ilaa 1000 xaraf.');
  }
  if (!['maamul', 'ganacsi', 'suuqgeyn'].includes(payload.category)) {
    throw new Error('Dooro qayb sax ah (maamul, ganacsi, ama suuqgeyn).');
  }
  if (categoryLabel && (categoryLabel.length < 2 || categoryLabel.length > 60)) {
    throw new Error('Magaca qaybta shaqada waa inuu ahaadaa 2 ilaa 60 xaraf.');
  }
  if (!Number.isFinite(price) || price < 1 || price > 50000) {
    throw new Error('Qiimaha / mushaharka waa inuu u dhexeeyaa $1 iyo $50,000.');
  }
  if (durationDays.length < 2 || durationDays.length > 32) {
    throw new Error('Fadlan dooro nooca shaqada ama muddada.');
  }
  if (expertName.length < 2 || expertName.length > 80) {
    throw new Error('Fadlan geli goobta shaqada ama magaca khabiirka.');
  }
  if (imageUrl && !isSafeServiceImageUrl(imageUrl)) {
    throw new Error('Cinwaanka sawirka ma ansaxna (isticmaal sawir soo gelis ama https://).');
  }
}

async function ensurePrimaryServicesSeededForAdmin(): Promise<void> {
  try {
    const existing = await getDocs(query(collection(db, 'services'), limit(1)));
    if (!existing.empty) return;
    const legacy = await fetchServicesFromLegacyReadonly();
    const seedList = legacy && legacy.length > 0 ? legacy : SERVICE_PACKAGES;
    await Promise.all(
      seedList.map((svc, idx) =>
        setDoc(doc(db, 'services', svc.id), buildServiceDocPayload(svc, idx)),
      ),
    );
  } catch {
    // Proceed with direct write if seeding check is skipped
  }
}

export async function createServiceItem(
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  validateServiceMutationInput(payload);
  try {
    const res = await fetch('/api/services', {
      method: 'POST',
      headers: await buildAdminHeaders(adminToken, {
        'Content-Type': 'application/json',
      }),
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

  await ensurePrimaryServicesSeededForAdmin();

  const created: ServicePackage = {
    id: sanitizeSlugId(payload.title),
    title: payload.title.trim(),
    subtitle: payload.subtitle.trim(),
    description: payload.description.trim(),
    category: payload.category,
    categoryLabel:
      payload.categoryLabel?.trim() || CATEGORY_LABELS[payload.category],
    price: Math.round(payload.price),
    durationDays: payload.durationDays.trim(),
    expertName: payload.expertName.trim(),
    expertRating: '5.0/5',
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl.trim(), imageAlt: payload.title.trim() } : {}),
    deliverables:
      payload.deliverables.length > 0
        ? payload.deliverables
        : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'],
  };

  try {
    await setDoc(
      doc(db, 'services', created.id),
      buildServiceDocPayload(created, -Date.now()),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `services/${created.id}`);
  }
  return created;
}

export async function updateServiceItem(
  id: string,
  payload: ServiceMutationPayload,
  adminToken: string,
): Promise<ServicePackage> {
  validateServiceMutationInput(payload);
  try {
    const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: await buildAdminHeaders(adminToken, {
        'Content-Type': 'application/json',
      }),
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

  await ensurePrimaryServicesSeededForAdmin();

  const updated: ServicePackage = {
    id,
    title: payload.title.trim(),
    subtitle: payload.subtitle.trim(),
    description: payload.description.trim(),
    category: payload.category,
    categoryLabel:
      payload.categoryLabel?.trim() || CATEGORY_LABELS[payload.category],
    price: Math.round(payload.price),
    durationDays: payload.durationDays.trim(),
    expertName: payload.expertName.trim(),
    expertRating: '5.0/5',
    ...(payload.imageUrl ? { imageUrl: payload.imageUrl.trim(), imageAlt: payload.title.trim() } : {}),
    deliverables:
      payload.deliverables.length > 0
        ? payload.deliverables
        : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'],
  };

  try {
    await setDoc(doc(db, 'services', id), buildServiceDocPayload(updated, 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `services/${id}`);
  }
  return updated;
}

export async function deleteServiceItem(
  id: string,
  adminToken: string,
): Promise<void> {
  try {
    const res = await fetch(`/api/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: await buildAdminHeaders(adminToken),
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

  await ensurePrimaryServicesSeededForAdmin();

  try {
    await deleteDoc(doc(db, 'services', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `services/${id}`);
  }
}
