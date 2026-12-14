import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

type ServiceCategory = 'maamul' | 'ganacsi' | 'suuqgeyn';
type SpeedTier = 'caadi' | 'degdeg';
type OrderStatus = 'cusub' | 'socda' | 'dib_u_eegis' | 'dhammaaday';

interface ServicePackage {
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

interface JobOrder {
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

interface AdminCreds {
  salt: string;
  passwordHash: string;
}

interface AdminSession {
  role: 'admin';
  authMethod: 'password' | 'google';
  email?: string;
  expiresAt: number;
}

const ADMIN_EMAIL = 'mariaaadn688@gmail.com';
const FIREBASE_PROJECT_ID = 'online-business-ec249';
const ALLOWED_FIREBASE_PROJECT_IDS = new Set([
  FIREBASE_PROJECT_ID,
  'strategic-calling-x6t0w',
]);
const FIRESTORE_DOC_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const SERVICES_FILE = path.join(DATA_DIR, 'services.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

const CATEGORY_LABELS: Record<ServiceCategory, string> = {
  maamul: 'Maamulka kooxda',
  ganacsi: 'Ganacsiga',
  suuqgeyn: 'Suuqgeynta',
};

const DEFAULT_SERVICES: ServicePackage[] = [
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

function ensureStorageDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(SERVICES_FILE)) {
    writeJsonAtomic(SERVICES_FILE, DEFAULT_SERVICES);
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    writeJsonAtomic(ORDERS_FILE, []);
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpFile = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), {
    encoding: 'utf-8',
    mode: 0o600,
  });
  fs.renameSync(tmpFile, filePath);
}

function readAdminCreds(): AdminCreds | null {
  const creds = readJsonFile<AdminCreds | null>(ADMIN_FILE, null);
  if (!creds || typeof creds.salt !== 'string' || typeof creds.passwordHash !== 'string') {
    return null;
  }
  return creds;
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyScryptPassword(password: string, creds: AdminCreds): boolean {
  const candidate = Buffer.from(hashPasswordScrypt(password, creds.salt), 'hex');
  const expected = Buffer.from(creds.passwordHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function verifyEnvPassword(password: string, expectedPassword: string): boolean {
  const candidateHash = crypto.createHash('sha256').update(password).digest();
  const expectedHash = crypto.createHash('sha256').update(expectedPassword).digest();
  return crypto.timingSafeEqual(candidateHash, expectedHash);
}

const activeSessions = new Map<string, AdminSession>();

function createAdminSession(
  authMethod: 'password' | 'google',
  email?: string,
): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    role: 'admin',
    authMethod,
    email,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Fadlan ku gal akoonka maamulka.' });
    return;
  }
  const session = activeSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    activeSessions.delete(token);
    res.status(401).json({ error: 'Waqtigii gelitaanka wuu dhacay. Fadlan mar kale gal.' });
    return;
  }
  next();
}

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null =
  null;

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && cachedGoogleCerts && cachedGoogleCerts.expiresAt > Date.now()) {
    return cachedGoogleCerts.certs;
  }
  const response = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(6000) },
  );
  if (!response.ok) {
    throw new Error('Failed to fetch Google public keys');
  }
  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyFirebaseIdToken(
  idToken: string,
): Promise<{ email: string; emailVerified: boolean }> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(
    Buffer.from(headerB64, 'base64url').toString('utf-8'),
  ) as { alg?: string; kid?: string };
  const payload = JSON.parse(
    Buffer.from(payloadB64, 'base64url').toString('utf-8'),
  ) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  let certs = await getGooglePublicCerts();
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureValid = verifier.verify(
    cert,
    Buffer.from(signatureB64, 'base64url'),
  );
  if (!signatureValid) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !payload.aud ||
    !ALLOWED_FIREBASE_PROJECT_IDS.has(payload.aud) ||
    payload.iss !== `https://securetoken.google.com/${payload.aud}` ||
    !payload.exp ||
    payload.exp <= nowSec ||
    !payload.sub
  ) {
    throw new Error('Token claims verification failed');
  }

  return {
    email: String(payload.email || '').toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
  };
}

function isSafeImageUrl(url: string): boolean {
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

function sanitizeSlugId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'shaqo'}-${suffix}`;
}

function validateServicePayload(body: unknown): {
  valid: boolean;
  error?: string;
  data?: Omit<ServicePackage, 'id'>;
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Xogta shaqada ma saxna.' };
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const subtitle =
    typeof input.subtitle === 'string' ? input.subtitle.trim() : '';
  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  const category = input.category as ServiceCategory;
  const price = Number(input.price);
  const durationDays =
    typeof input.durationDays === 'string' ? input.durationDays.trim() : '';
  const expertName =
    typeof input.expertName === 'string' ? input.expertName.trim() : '';
  const imageUrl =
    typeof input.imageUrl === 'string' ? input.imageUrl.trim() : '';
  const deliverablesRaw = Array.isArray(input.deliverables)
    ? input.deliverables
    : [];
  const deliverables = deliverablesRaw
    .filter((d): d is string => typeof d === 'string')
    .map((d) => d.trim())
    .filter((d) => d.length > 0)
    .slice(0, 6);

  if (title.length < 2 || title.length > 120) {
    return { valid: false, error: 'Magaca shaqada waa inuu ahaadaa 2 ilaa 120 xaraf.' };
  }
  if (subtitle.length < 2 || subtitle.length > 140) {
    return { valid: false, error: 'Cinwaanka kooban waa inuu ahaadaa 2 ilaa 140 xaraf.' };
  }
  if (description.length < 5 || description.length > 1000) {
    return { valid: false, error: 'Faahfaahinta shaqada waa inay ahaataa 5 ilaa 1000 xaraf.' };
  }
  if (!['maamul', 'ganacsi', 'suuqgeyn'].includes(category)) {
    return { valid: false, error: 'Dooro qayb sax ah (maamul, ganacsi, ama suuqgeyn).' };
  }
  if (!Number.isFinite(price) || price < 1 || price > 50000) {
    return { valid: false, error: 'Qiimaha waa inuu u dhexeeyaa $1 iyo $50,000.' };
  }
  if (durationDays.length < 2 || durationDays.length > 32) {
    return { valid: false, error: 'Fadlan geli muddada shaqada (tusaale: 3 maalmood).' };
  }
  if (expertName.length < 2 || expertName.length > 80) {
    return { valid: false, error: 'Fadlan geli magaca khabiirka.' };
  }
  if (imageUrl && !isSafeImageUrl(imageUrl)) {
    return { valid: false, error: 'Cinwaanka sawirka ma ansaxna (isticmaal fayl sawir ah ama https://).' };
  }

  return {
    valid: true,
    data: {
      title,
      subtitle,
      description,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      price: Math.round(price),
      durationDays,
      expertName,
      expertRating: '5.0/5',
      ...(imageUrl ? { imageUrl, imageAlt: title } : {}),
      deliverables:
        deliverables.length > 0
          ? deliverables
          : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'],
    },
  };
}

function detectImageExtension(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { timestampValue: string };

interface FsDocument {
  name: string;
  fields?: Record<string, FsValue>;
}

const MIME_BY_EXT: Record<'png' | 'jpg' | 'webp', string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

const EXT_BY_MIME: Record<string, 'png' | 'jpg' | 'webp'> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const imageMemoryCache = new Map<string, { buffer: Buffer; mimeType: string }>();

function toFsValue(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { integerValue: String(val) }
      : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map((item) => toFsValue(item)) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFsValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFsFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFsValue(v);
    }
  }
  return fields;
}

function fromFsValue(val: FsValue | undefined): unknown {
  if (!val) return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return Date.parse(val.timestampValue);
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((v) => fromFsValue(v));
  }
  if ('mapValue' in val) {
    return fromFsFields(val.mapValue.fields || {});
  }
  return undefined;
}

function fromFsFields(fields: Record<string, FsValue> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFsValue(v);
  }
  return out;
}

async function fsListDocs(collectionName: string): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const all: Array<{ id: string; data: Record<string, unknown> }> = [];
  let pageToken = '';
  for (let i = 0; i < 10; i++) {
    const query = pageToken
      ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}`
      : '?pageSize=100';
    const res = await fetch(`${FIRESTORE_DOC_BASE}/${collectionName}${query}`, {
      method: 'GET',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new Error(`Firestore list failed (${res.status})`);
    }
    const json = (await res.json()) as {
      documents?: FsDocument[];
      nextPageToken?: string;
    };
    for (const doc of json.documents || []) {
      const id = doc.name.split('/').pop() || '';
      all.push({ id, data: fromFsFields(doc.fields) });
    }
    if (!json.nextPageToken) break;
    pageToken = json.nextPageToken;
  }
  return all;
}

async function fsGetDoc(docPath: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
    method: 'GET',
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore get failed (${res.status})`);
  const doc = (await res.json()) as FsDocument;
  return fromFsFields(doc.fields);
}

async function fsSetDoc(docPath: string, obj: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: toFsFields(obj) }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore write failed (${res.status}): ${errText}`);
  }
}

async function fsDeleteDoc(docPath: string): Promise<void> {
  await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(6000),
  }).catch(() => {});
}

async function savePersistentJobImage(
  buffer: Buffer,
  ext: 'png' | 'jpg' | 'webp',
  fixedId?: string,
): Promise<string> {
  const imageId = fixedId || `job_${crypto.randomUUID()}`;
  const mimeType = MIME_BY_EXT[ext];
  const base64 = buffer.toString('base64');
  const CHUNK_SIZE = 600_000;
  const now = Date.now();

  if (base64.length <= CHUNK_SIZE) {
    await fsSetDoc(`job_images/${imageId}`, {
      mimeType,
      ext,
      totalChunks: 1,
      data: base64,
      updatedAtMs: now,
    });
  } else {
    const totalChunks = Math.ceil(base64.length / CHUNK_SIZE);
    for (let i = 0; i < totalChunks; i++) {
      await fsSetDoc(`job_images/${imageId}_c${i}`, {
        data: base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
      });
    }
    await fsSetDoc(`job_images/${imageId}`, {
      mimeType,
      ext,
      totalChunks,
      updatedAtMs: now,
    });
  }

  // Also warm local disk and in-memory cache
  imageMemoryCache.set(imageId, { buffer, mimeType });
  const localPath = path.resolve(UPLOADS_DIR, `${imageId}.${ext}`);
  if (localPath.startsWith(UPLOADS_DIR + path.sep)) {
    fs.writeFileSync(localPath, buffer);
  }

  return `/api/job-images/${imageId}`;
}

async function loadPersistentJobImage(
  imageId: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  const cached = imageMemoryCache.get(imageId);
  if (cached) return cached;

  // Check local disk cache first
  for (const ext of ['jpg', 'png', 'webp'] as const) {
    const candidate = path.resolve(UPLOADS_DIR, `${imageId}.${ext}`);
    if (candidate.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(candidate)) {
      const buffer = fs.readFileSync(candidate);
      const mimeType = MIME_BY_EXT[ext];
      imageMemoryCache.set(imageId, { buffer, mimeType });
      return { buffer, mimeType };
    }
  }

  // Fetch from Firestore
  const meta = await fsGetDoc(`job_images/${imageId}`);
  if (!meta) return null;
  const mimeType = typeof meta.mimeType === 'string' ? meta.mimeType : '';
  const ext = EXT_BY_MIME[mimeType];
  if (!ext) return null;

  const totalChunks = Number(meta.totalChunks) || 1;
  let base64 = '';
  if (totalChunks === 1 && typeof meta.data === 'string') {
    base64 = meta.data;
  } else {
    for (let i = 0; i < totalChunks; i++) {
      const chunkDoc = await fsGetDoc(`job_images/${imageId}_c${i}`);
      if (!chunkDoc || typeof chunkDoc.data !== 'string') {
        return null;
      }
      base64 += chunkDoc.data;
    }
  }

  const buffer = Buffer.from(base64, 'base64');
  imageMemoryCache.set(imageId, { buffer, mimeType });
  const localPath = path.resolve(UPLOADS_DIR, `${imageId}.${ext}`);
  if (localPath.startsWith(UPLOADS_DIR + path.sep)) {
    fs.writeFileSync(localPath, buffer);
  }
  return { buffer, mimeType };
}

async function deletePersistentJobImage(imageUrl?: string): Promise<void> {
  if (!imageUrl) return;
  if (imageUrl.startsWith('/api/job-images/')) {
    const imageId = imageUrl.slice('/api/job-images/'.length);
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(imageId)) return;
    imageMemoryCache.delete(imageId);
    const meta = await fsGetDoc(`job_images/${imageId}`).catch(() => null);
    const totalChunks = Number(meta?.totalChunks) || 1;
    if (totalChunks > 1) {
      for (let i = 0; i < totalChunks; i++) {
        await fsDeleteDoc(`job_images/${imageId}_c${i}`);
      }
    }
    await fsDeleteDoc(`job_images/${imageId}`);
    for (const ext of ['jpg', 'png', 'webp'] as const) {
      const candidate = path.resolve(UPLOADS_DIR, `${imageId}.${ext}`);
      if (candidate.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(candidate)) {
        fs.unlinkSync(candidate);
      }
    }
  } else if (imageUrl.startsWith('/uploads/')) {
    const fileName = imageUrl.slice('/uploads/'.length);
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  }
}

function normalizeServiceDoc(id: string, data: Record<string, unknown>): ServicePackage | null {
  const title = typeof data.title === 'string' ? data.title : '';
  if (!title) return null;
  const category = (
    ['maamul', 'ganacsi', 'suuqgeyn'].includes(String(data.category))
      ? data.category
      : 'maamul'
  ) as ServiceCategory;
  return {
    id,
    title,
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    description: typeof data.description === 'string' ? data.description : '',
    category,
    categoryLabel:
      typeof data.categoryLabel === 'string'
        ? data.categoryLabel
        : CATEGORY_LABELS[category],
    price: Number(data.price) || 0,
    durationDays: typeof data.durationDays === 'string' ? data.durationDays : '3 maalmood',
    expertName: typeof data.expertName === 'string' ? data.expertName : 'Online business',
    expertRating: typeof data.expertRating === 'string' ? data.expertRating : '5.0/5',
    ...(typeof data.imageUrl === 'string' && data.imageUrl ? { imageUrl: data.imageUrl } : {}),
    ...(typeof data.imageAlt === 'string' && data.imageAlt ? { imageAlt: data.imageAlt } : {}),
    deliverables: Array.isArray(data.deliverables)
      ? data.deliverables.filter((x): x is string => typeof x === 'string')
      : [],
  };
}

function normalizeOrderDoc(id: string, data: Record<string, unknown>): JobOrder | null {
  const customerName = typeof data.customerName === 'string' ? data.customerName : '';
  if (!customerName) return null;
  const createdAtMs =
    typeof data.createdAtMs === 'number'
      ? data.createdAtMs
      : typeof data.createdAt === 'number'
        ? data.createdAt
        : Date.now();
  const updatedAtMs =
    typeof data.updatedAtMs === 'number'
      ? data.updatedAtMs
      : typeof data.updatedAt === 'number'
        ? data.updatedAt
        : createdAtMs;
  const status = (
    ['cusub', 'socda', 'dib_u_eegis', 'dhammaaday'].includes(String(data.status))
      ? data.status
      : 'cusub'
  ) as OrderStatus;
  const serviceCategory = (
    ['maamul', 'ganacsi', 'suuqgeyn'].includes(String(data.serviceCategory))
      ? data.serviceCategory
      : 'maamul'
  ) as ServiceCategory;
  return {
    id,
    orderCode: typeof data.orderCode === 'string' ? data.orderCode : 'OB-000',
    serviceId: typeof data.serviceId === 'string' ? data.serviceId : '',
    serviceName: typeof data.serviceName === 'string' ? data.serviceName : '',
    serviceCategory,
    basePrice: Number(data.basePrice) || 0,
    speedTier: data.speedTier === 'degdeg' ? 'degdeg' : 'caadi',
    speedFee: Number(data.speedFee) || 0,
    totalPrice: Number(data.totalPrice) || 0,
    estimatedDays: typeof data.estimatedDays === 'string' ? data.estimatedDays : '3 maalmood',
    customerName,
    location: typeof data.location === 'string' ? data.location : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    whatsapp: typeof data.whatsapp === 'string' ? data.whatsapp : '',
    companyName: typeof data.companyName === 'string' ? data.companyName : '',
    brief: typeof data.brief === 'string' ? data.brief : '',
    status,
    assignedExpert: typeof data.assignedExpert === 'string' ? data.assignedExpert : '',
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : 'guest',
    createdAtMs,
    updatedAtMs,
  };
}

let migrationPromise: Promise<void> | null = null;

async function migrateLocalToFirestore(): Promise<void> {
  if (migrationPromise) return migrationPromise;
  migrationPromise = (async () => {
    try {
      const localServices = readJsonFile<ServicePackage[]>(SERVICES_FILE, DEFAULT_SERVICES);
      const fsDocs = await fsListDocs('services');

      if (fsDocs.length === 0) {
        // Seed Firestore with existing local services & upload any local /uploads/ photos
        const migratedServices: ServicePackage[] = [];
        for (let i = 0; i < localServices.length; i++) {
          const svc = { ...localServices[i] };
          if (svc.imageUrl && svc.imageUrl.startsWith('/uploads/')) {
            const fileName = svc.imageUrl.slice('/uploads/'.length);
            const resolved = path.resolve(UPLOADS_DIR, fileName);
            if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
              const buf = fs.readFileSync(resolved);
              const ext = detectImageExtension(buf);
              if (ext) {
                const baseId = fileName.replace(/\.(png|jpe?g|webp)$/i, '');
                svc.imageUrl = await savePersistentJobImage(buf, ext, baseId);
              }
            }
          }
          await fsSetDoc(`services/${svc.id}`, {
            ...svc,
            sortOrder: i,
            updatedAtMs: Date.now(),
          });
          migratedServices.push(svc);
        }
        writeJsonAtomic(SERVICES_FILE, migratedServices);
      } else {
        // Check if any Firestore service still references a local /uploads/ path we have on disk
        for (const doc of fsDocs) {
          const imageUrl = typeof doc.data.imageUrl === 'string' ? doc.data.imageUrl : '';
          if (imageUrl.startsWith('/uploads/')) {
            const fileName = imageUrl.slice('/uploads/'.length);
            const resolved = path.resolve(UPLOADS_DIR, fileName);
            if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
              const buf = fs.readFileSync(resolved);
              const ext = detectImageExtension(buf);
              if (ext) {
                const baseId = fileName.replace(/\.(png|jpe?g|webp)$/i, '');
                const persistentUrl = await savePersistentJobImage(buf, ext, baseId);
                await fsSetDoc(`services/${doc.id}`, {
                  ...doc.data,
                  imageUrl: persistentUrl,
                  updatedAtMs: Date.now(),
                });
              }
            }
          }
        }
      }

      // Sync any local orders into Firestore if missing
      const localOrders = readJsonFile<JobOrder[]>(ORDERS_FILE, []);
      if (localOrders.length > 0) {
        const fsOrderDocs = await fsListDocs('orders');
        const fsOrderIds = new Set(fsOrderDocs.map((d) => d.id));
        for (const o of localOrders) {
          if (!fsOrderIds.has(o.id)) {
            await fsSetDoc(`orders/${o.id}`, { ...o });
          }
        }
      }
    } catch {
      // Allow retry if offline during boot
      migrationPromise = null;
    }
  })();
  return migrationPromise;
}

async function loadPersistentServices(): Promise<ServicePackage[]> {
  await migrateLocalToFirestore();
  try {
    const docs = await fsListDocs('services');
    if (docs.length > 0) {
      const sorted = docs.sort((a, b) => {
        const sa = typeof a.data.sortOrder === 'number' ? a.data.sortOrder : 9999;
        const sb = typeof b.data.sortOrder === 'number' ? b.data.sortOrder : 9999;
        if (sa !== sb) return sa - sb;
        return (Number(b.data.updatedAtMs) || 0) - (Number(a.data.updatedAtMs) || 0);
      });
      const list = sorted
        .map((d) => normalizeServiceDoc(d.id, d.data))
        .filter((s): s is ServicePackage => s !== null);
      if (list.length > 0) {
        writeJsonAtomic(SERVICES_FILE, list);
        return list;
      }
    }
  } catch {
    // Fallback to local cache
  }
  return readJsonFile<ServicePackage[]>(SERVICES_FILE, DEFAULT_SERVICES);
}

async function loadPersistentOrders(): Promise<JobOrder[]> {
  await migrateLocalToFirestore();
  try {
    const docs = await fsListDocs('orders');
    const list = docs
      .map((d) => normalizeOrderDoc(d.id, d.data))
      .filter((o): o is JobOrder => o !== null)
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    writeJsonAtomic(ORDERS_FILE, list);
    return list;
  } catch {
  return readJsonFile<JobOrder[]>(ORDERS_FILE, []).sort(
      (a, b) => b.createdAtMs - a.createdAtMs,
    );
  }
}

const notifiedOrderIds = new Set<string>();
const processedTelegramUpdateIds = new Set<number>();

function rememberBounded<T>(set: Set<T>, item: T, maxSize: number): void {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(item);
}

function escapeTelegramHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTelegramConfig(): {
  botToken: string;
  chatId: string;
  webhookSecret: string;
} {
  const rawToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const botToken = /^\d+:[A-Za-z0-9_-]{20,}$/.test(rawToken) ? rawToken : '';
  const rawChat = process.env.TELEGRAM_CHAT_ID?.trim() || '';
  const chatId = /^-?\d{4,20}$/.test(rawChat) ? rawChat : '';
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || '';
  return { botToken, chatId, webhookSecret };
}

function verifySecretToken(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

async function callTelegramApi(
  botToken: string,
  method: 'getMe' | 'getWebhookInfo' | 'sendMessage' | 'setWebhook',
  payload?: Record<string, unknown>,
): Promise<{ ok: boolean; result?: Record<string, unknown>; description?: string }> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  return (await res.json()) as {
    ok: boolean;
    result?: Record<string, unknown>;
    description?: string;
  };
}

async function sendTelegramOrderAlert(order: JobOrder): Promise<void> {
  if (notifiedOrderIds.has(order.id)) return;
  const { botToken, chatId } = getTelegramConfig();
  if (!botToken || !chatId) return;

  rememberBounded(notifiedOrderIds, order.id, 500);

  const lines = [
    `<b>Dalab Cusub — ${escapeTelegramHtml(order.orderCode)}</b>`,
    ``,
    `<b>Shaqada:</b> ${escapeTelegramHtml(order.serviceName)}`,
    `<b>Magaca:</b> ${escapeTelegramHtml(order.customerName)}`,
    `<b>Goobta:</b> ${escapeTelegramHtml(order.location)}`,
    `<b>Taleefanka:</b> ${escapeTelegramHtml(order.phone)}`,
    `<b>WhatsApp:</b> ${escapeTelegramHtml(order.whatsapp)}`,
    `<b>Faahfaahin:</b> ${escapeTelegramHtml(order.brief.slice(0, 500))}`,
  ];

  try {
    await callTelegramApi(botToken, 'sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
  } catch {
    // Non-blocking: customer order flow must never fail if Telegram is unreachable
  }
}

async function startServer(): Promise<void> {
  ensureStorageDirs();
  void migrateLocalToFirestore();

  const app = express();
  app.use(express.json({ limit: '6mb' }));

  // Serve uploaded job photos safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  let cachedFirestoreAvailable: { available: boolean; checkedAt: number } | null = null;

  // Server-side check avoids browser console 404 errors when Firestore DB is not provisioned yet
  app.get('/api/firebase-status', async (_req: Request, res: Response) => {
    if (cachedFirestoreAvailable && Date.now() - cachedFirestoreAvailable.checkedAt < 60_000) {
      res.json({ firestoreAvailable: cachedFirestoreAvailable.available });
      return;
    }
    try {
      let appletProjectId = 'strategic-calling-x6t0w';
      let appletDbId = 'ai-studio-9dbb1ac4-14e5-40b3-8c03-a24dc30f5a39';
      try {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
          const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
            projectId?: string;
            firestoreDatabaseId?: string;
          };
          if (cfg.projectId) appletProjectId = cfg.projectId;
          if (cfg.firestoreDatabaseId) appletDbId = cfg.firestoreDatabaseId;
        }
      } catch {
        // Use defaults
      }

      const probeUrls = [
        `https://firestore.googleapis.com/v1/projects/${appletProjectId}/databases/${encodeURIComponent(appletDbId)}/documents/test/connection`,
        `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/test/connection`,
      ];

      let available = false;
      for (const url of probeUrls) {
        const probe = await fetch(url, {
          method: 'GET',
          signal: AbortSignal.timeout(3500),
        });
        if (probe.ok || probe.status === 403) {
          available = true;
          break;
        }
        if (probe.status === 404) {
          const body = await probe.json().catch(() => null);
          const msg = String(body?.error?.message ?? '');
          if (!msg.includes('does not exist')) {
            available = true;
            break;
          }
        }
      }
      cachedFirestoreAvailable = { available, checkedAt: Date.now() };
      res.json({ firestoreAvailable: available });
    } catch {
      res.json({ firestoreAvailable: false });
    }
  });

  // Admin auth status (never returns secrets)
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    const passwordClaimed = Boolean(readAdminCreds());
    res.json({
      envConfigured,
      passwordClaimed,
    });
  });

  // First-run password claim when ADMIN_PASSWORD env var is unset and no local hash exists
  app.post('/api/admin/claim-password', (req: Request, res: Response) => {
    if (process.env.ADMIN_PASSWORD?.trim() || readAdminCreds()) {
      res.status(409).json({
        error: 'Password-ka maamulka horay ayaa loo dejiyey. Fadlan ku gal password-kaaga.',
      });
      return;
    }

    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password-ku waa inuu ka koobnaadaa ugu yaraan 6 xaraf.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(password, salt);
    writeJsonAtomic(ADMIN_FILE, { salt, passwordHash });

    const token = createAdminSession('password');
    res.status(201).json({ token, authMethod: 'password' });
  });

  // Password login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Fadlan geli password-ka maamulka.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword) {
      if (!verifyEnvPassword(password, envPassword)) {
        res.status(401).json({ error: 'Password-ka maamulka wuu khaldan yahay.' });
        return;
      }
      const token = createAdminSession('password');
      res.json({ token, authMethod: 'password' });
      return;
    }

    const creds = readAdminCreds();
    if (!creds) {
      res.status(400).json({
        error: 'Password weli lama dejin. Fadlan marka hore samee password-ka maamulka.',
      });
      return;
    }

    if (!verifyScryptPassword(password, creds)) {
      res.status(401).json({ error: 'Password-ka maamulka wuu khaldan yahay.' });
      return;
    }

    const token = createAdminSession('password');
    res.json({ token, authMethod: 'password' });
  });

  // Single authorized Gmail login (verifies Firebase ID token server-side)
  app.post('/api/admin/google-login', async (req: Request, res: Response) => {
    const idToken =
      typeof req.body?.idToken === 'string' ? req.body.idToken : '';
    if (!idToken) {
      res.status(400).json({ error: 'Aqoonsiga Google lama helin.' });
      return;
    }

    try {
      const verified = await verifyFirebaseIdToken(idToken);
      if (!verified.emailVerified || verified.email !== ADMIN_EMAIL) {
        res.status(403).json({
          error: 'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
        });
        return;
      }

      const token = createAdminSession('google', verified.email);
      res.json({ token, authMethod: 'google', email: verified.email });
    } catch {
      res.status(401).json({ error: 'Xaqiijinta Google way fashilantay.' });
    }
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    if (token) {
      activeSessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/me', requireAdmin, (req: Request, res: Response) => {
    const token = getBearerToken(req)!;
    const session = activeSessions.get(token)!;
    res.json({
      authenticated: true,
      authMethod: session.authMethod,
      email: session.email ?? null,
    });
  });

  // Serve persistent job photos (memory -> local disk -> Firestore chunked storage)
  app.get('/api/job-images/:id', async (req: Request, res: Response) => {
    const imageId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(imageId)) {
      res.status(400).json({ error: 'Invalid image ID' });
      return;
    }

    try {
      const asset = await loadPersistentJobImage(imageId);
      if (!asset) {
        res.status(404).json({ error: 'Sawirka lama helin.' });
        return;
      }
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(asset.buffer);
    } catch {
      res.status(500).json({ error: 'Sawirka lama soo akhrin karin.' });
    }
  });

  // Public services catalog
  app.get('/api/services', async (_req: Request, res: Response) => {
    const services = await loadPersistentServices();
    res.json({ services });
  });

  // Admin: upload job photo (saved persistently to Firestore + cached locally)
  app.post('/api/services/upload-image', requireAdmin, async (req: Request, res: Response) => {
    const dataUrl =
      typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = dataUrl.match(
      /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/,
    );
    if (!match) {
      res.status(400).json({
        error: 'Fadlan dooro sawir sax ah (PNG, JPG, ama WEBP).',
      });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({
        error: 'Cabirka sawirku waa inuu ka yaraadaa 3MB.',
      });
      return;
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      res.status(400).json({
        error: 'Faylka sawirka lama aqoonsan. Isticmaal PNG, JPG, ama WEBP.',
      });
      return;
    }

    try {
      const imageUrl = await savePersistentJobImage(buffer, ext);
      res.status(201).json({ imageUrl });
    } catch {
      res.status(500).json({ error: 'Sawirka lama kaydin karin.' });
    }
  });

  // Admin: create service
  app.post('/api/services', requireAdmin, async (req: Request, res: Response) => {
    const validated = validateServicePayload(req.body);
    if (!validated.valid || !validated.data) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const services = await loadPersistentServices();
    const created: ServicePackage = {
      id: sanitizeSlugId(validated.data.title),
      ...validated.data,
    };

    try {
      await fsSetDoc(`services/${created.id}`, {
        ...created,
        sortOrder: -Date.now(),
        updatedAtMs: Date.now(),
      });
    } catch {
      // Local fallback below keeps request working if Firestore temporarily fails
    }

    writeJsonAtomic(SERVICES_FILE, [created, ...services]);
    res.status(201).json({ service: created });
  });

  // Admin: update service
  app.put('/api/services/:id', requireAdmin, async (req: Request, res: Response) => {
    const serviceId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(serviceId)) {
      res.status(400).json({ error: 'Aqoonsiga shaqada ma saxna.' });
      return;
    }

    const validated = validateServicePayload(req.body);
    if (!validated.valid || !validated.data) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const services = await loadPersistentServices();
    const idx = services.findIndex((s) => s.id === serviceId);
    if (idx === -1) {
      res.status(404).json({ error: 'Shaqada lama helin.' });
      return;
    }

    const existing = services[idx];
    const updated: ServicePackage = {
      ...existing,
      ...validated.data,
      id: existing.id,
      imageUrl: validated.data.imageUrl,
      imageAlt: validated.data.imageUrl ? validated.data.title : undefined,
    };

    if (existing.imageUrl && existing.imageUrl !== updated.imageUrl) {
      void deletePersistentJobImage(existing.imageUrl);
    }

    try {
      const existingFs = await fsGetDoc(`services/${serviceId}`);
      await fsSetDoc(`services/${serviceId}`, {
        ...updated,
        sortOrder:
          typeof existingFs?.sortOrder === 'number' ? existingFs.sortOrder : idx,
        updatedAtMs: Date.now(),
      });
    } catch {
      // Local fallback below
    }

    services[idx] = updated;
    writeJsonAtomic(SERVICES_FILE, services);
    res.json({ service: updated });
  });

  // Admin: delete service
  app.delete('/api/services/:id', requireAdmin, async (req: Request, res: Response) => {
    const serviceId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,64}$/.test(serviceId)) {
      res.status(400).json({ error: 'Aqoonsiga shaqada ma saxna.' });
      return;
    }

    const services = await loadPersistentServices();
    const target = services.find((s) => s.id === serviceId);
    if (!target) {
      res.status(404).json({ error: 'Shaqada lama helin.' });
      return;
    }

    await deletePersistentJobImage(target.imageUrl);
    await fsDeleteDoc(`services/${serviceId}`);

    const next = services.filter((s) => s.id !== serviceId);
    writeJsonAtomic(SERVICES_FILE, next);
    res.json({ ok: true });
  });

  // Public: submit a job order (goes straight into Diwaanka)
  app.post('/api/orders', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const serviceId = typeof body.serviceId === 'string' ? body.serviceId.trim() : '';
    const speedTier: SpeedTier = body.speedTier === 'degdeg' ? 'degdeg' : 'caadi';
    const customerName =
      typeof body.customerName === 'string' ? body.customerName.trim() : '';
    const location = typeof body.location === 'string' ? body.location.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
    const companyName =
      typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const brief = typeof body.brief === 'string' ? body.brief.trim() : '';

    if (customerName.length < 2 || customerName.length > 100) {
      res.status(400).json({ error: 'Fadlan geli magacaaga oo dhammaystiran.' });
      return;
    }
    if (location.length < 2 || location.length > 120) {
      res.status(400).json({ error: 'Fadlan geli goobta aad ku sugan tahay.' });
      return;
    }
    if (!/^[+0-9 ()-]{6,24}$/.test(phone)) {
      res.status(400).json({ error: 'Fadlan geli lambar taleefan oo sax ah.' });
      return;
    }
    if (!/^[+0-9 ()-]{6,24}$/.test(whatsapp)) {
      res.status(400).json({ error: 'Fadlan geli lambar WhatsApp oo sax ah.' });
      return;
    }
    if (companyName.length > 100) {
      res.status(400).json({ error: 'Magaca shirkadda aad buu u dheer yahay.' });
      return;
    }
    if (brief.length < 5 || brief.length > 1500) {
      res.status(400).json({ error: 'Fadlan qor faahfaahin kooban (ugu yaraan 5 xaraf).' });
      return;
    }

    const services = await loadPersistentServices();
    const pkg = services.find((s) => s.id === serviceId) ?? services[0];
    if (!pkg) {
      res.status(400).json({ error: 'Adeegga la doortay lama helin.' });
      return;
    }

    const speedFee = speedTier === 'degdeg' ? 60 : 0;
    const now = Date.now();
    const order: JobOrder = {
      id: crypto.randomUUID(),
      orderCode: `OB-${Math.floor(410 + Math.random() * 580)}`,
      serviceId: pkg.id,
      serviceName: pkg.title,
      serviceCategory: pkg.category,
      basePrice: pkg.price,
      speedTier,
      speedFee,
      totalPrice: pkg.price + speedFee,
      estimatedDays: pkg.durationDays,
      customerName,
      location,
      phone,
      whatsapp,
      companyName,
      brief,
      status: 'cusub',
      assignedExpert: pkg.expertName,
      ownerId: 'guest',
      createdAtMs: now,
      updatedAtMs: now,
    };

    try {
      await fsSetDoc(`orders/${order.id}`, { ...order });
    } catch {
      // Local fallback below
    }

    const existingOrders = readJsonFile<JobOrder[]>(ORDERS_FILE, []);
    writeJsonAtomic(ORDERS_FILE, [order, ...existingOrders]);
    void sendTelegramOrderAlert(order);
    res.status(201).json({ order });
  });

  // Admin ONLY: read Diwaanka (all submitted orders)
  app.get('/api/orders', requireAdmin, async (_req: Request, res: Response) => {
    const orders = await loadPersistentOrders();
    res.json({ orders });
  });

  // Admin ONLY: update order status in Diwaanka
  app.patch('/api/orders/:id', requireAdmin, async (req: Request, res: Response) => {
    const orderId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(orderId)) {
      res.status(400).json({ error: 'Aqoonsiga dalabka ma saxna.' });
      return;
    }
    const status = req.body?.status as OrderStatus;
    if (!['cusub', 'socda', 'dib_u_eegis', 'dhammaaday'].includes(status)) {
      res.status(400).json({ error: 'Xaaladda dalabka ma saxna.' });
      return;
    }

    const orders = await loadPersistentOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Dalabka lama helin.' });
      return;
    }

    const updatedOrder = { ...orders[idx], status, updatedAtMs: Date.now() };
    try {
      await fsSetDoc(`orders/${orderId}`, { ...updatedOrder });
    } catch {
      // Local fallback below
    }

    orders[idx] = updatedOrder;
    writeJsonAtomic(ORDERS_FILE, orders);
    res.json({ order: updatedOrder });
  });

  // Admin ONLY: delete order from Diwaanka
  app.delete('/api/orders/:id', requireAdmin, async (req: Request, res: Response) => {
    const orderId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{2,128}$/.test(orderId)) {
      res.status(400).json({ error: 'Aqoonsiga dalabka ma saxna.' });
      return;
    }
    const orders = await loadPersistentOrders();
    const next = orders.filter((o) => o.id !== orderId);
    if (next.length === orders.length) {
      res.status(404).json({ error: 'Dalabka lama helin.' });
      return;
    }
    await fsDeleteDoc(`orders/${orderId}`);
    writeJsonAtomic(ORDERS_FILE, next);
    res.json({ ok: true });
  });

  // Admin ONLY: Telegram readiness & conflict protection status (no secrets exposed)
  app.get('/api/telegram/status', requireAdmin, (_req: Request, res: Response) => {
    const { botToken, chatId, webhookSecret } = getTelegramConfig();
    const rawAppUrl = process.env.APP_URL?.trim() || '';
    let appUrlHttps = false;
    try {
      if (rawAppUrl) {
        appUrlHttps = new URL(rawAppUrl).protocol === 'https:';
      }
    } catch {
      appUrlHttps = false;
    }
    res.json({
      tokenConfigured: Boolean(botToken),
      chatIdConfigured: Boolean(chatId),
      webhookSecretConfigured: Boolean(webhookSecret),
      appUrlHttps,
      pollingDisabled: true,
      webhookPath: '/api/telegram/webhook',
    });
  });

  // Admin ONLY: Verify bot connection, check for webhook/polling conflicts, and send a safe test alert
  app.post('/api/telegram/test', requireAdmin, async (_req: Request, res: Response) => {
    const { botToken, chatId } = getTelegramConfig();
    if (!botToken || !chatId) {
      res.status(400).json({
        error:
          'Fadlan marka hore geli TELEGRAM_BOT_TOKEN iyo TELEGRAM_CHAT_ID qaybta Secrets.',
      });
      return;
    }

    try {
      const [me, webhookInfo] = await Promise.all([
        callTelegramApi(botToken, 'getMe'),
        callTelegramApi(botToken, 'getWebhookInfo'),
      ]);

      if (!me.ok || !me.result) {
        res.status(400).json({
          error: 'Furaha TELEGRAM_BOT_TOKEN ma shaqaynayo. Fadlan hubi @BotFather.',
        });
        return;
      }

      const sendRes = await callTelegramApi(botToken, 'sendMessage', {
        chat_id: chatId,
        text: 'Tijaabo guul leh: Online business Telegram Bot waa diyaar, wax iska hor imaansho ahna ma jiraan.',
      });

      if (!sendRes.ok) {
        res.status(400).json({
          error:
            'Fariinta lama diri karin. Hubi inaad /start ku dhufatay bot-ka iyo in TELEGRAM_CHAT_ID sax yahay.',
        });
        return;
      }

      const existingWebhookUrl =
        typeof webhookInfo.result?.url === 'string' ? webhookInfo.result.url : '';

      res.json({
        ok: true,
        botUsername:
          typeof me.result.username === 'string' ? `@${me.result.username}` : 'Bot',
        webhookActive: Boolean(existingWebhookUrl),
        pendingUpdateCount: Number(webhookInfo.result?.pending_update_count) || 0,
      });
    } catch {
      res.status(502).json({
        error: 'Xiriirka Telegram waa la gaari waayey xilligan.',
      });
    }
  });

  // Admin ONLY: Safely register this server's webhook URL (prevents 409 getUpdates polling clashes)
  app.post('/api/telegram/sync-webhook', requireAdmin, async (_req: Request, res: Response) => {
    const { botToken, webhookSecret } = getTelegramConfig();
    if (!botToken || !webhookSecret) {
      res.status(400).json({
        error:
          'Waxaa loo baahan yahay TELEGRAM_BOT_TOKEN iyo TELEGRAM_WEBHOOK_SECRET oo ku jira Secrets.',
      });
      return;
    }

    const rawAppUrl = process.env.APP_URL?.trim() || '';
    let webhookUrl = '';
    try {
      const parsed = new URL(rawAppUrl);
      if (parsed.protocol !== 'https:') {
        res.status(400).json({
          error: 'APP_URL waa inuu ahaadaa https:// si Telegram Webhook u shaqeeyo.',
        });
        return;
      }
      webhookUrl = `${parsed.origin}/api/telegram/webhook`;
    } catch {
      res.status(400).json({
        error: 'APP_URL sax ah lama helin.',
      });
      return;
    }

    try {
      const result = await callTelegramApi(botToken, 'setWebhook', {
        url: webhookUrl,
        secret_token: webhookSecret,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      });

      if (!result.ok) {
        res.status(400).json({
          error: 'Webhook-ka lama dejin karin. Hubi TELEGRAM_BOT_TOKEN.',
        });
        return;
      }

      res.json({ ok: true, webhookPath: '/api/telegram/webhook' });
    } catch {
      res.status(502).json({
        error: 'Xiriirka Telegram waa la gaari waayey xilligan.',
      });
    }
  });

  // Telegram Webhook (fail-closed secret check, idempotent update_id, authorized admin chat lock)
  app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
    const { botToken, chatId, webhookSecret } = getTelegramConfig();
    if (!webhookSecret) {
      res.status(503).json({ error: 'Webhook secret not configured' });
      return;
    }

    const headerSecret = String(
      req.headers['x-telegram-bot-api-secret-token'] || '',
    );
    if (!verifySecretToken(headerSecret, webhookSecret)) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const body = (req.body || {}) as {
      update_id?: unknown;
      message?: { chat?: { id?: unknown }; text?: unknown };
    };
    const updateId = Number(body.update_id);
    if (!Number.isInteger(updateId) || updateId <= 0) {
      res.status(400).json({ error: 'Invalid update' });
      return;
    }

    if (processedTelegramUpdateIds.has(updateId)) {
      res.json({ ok: true, duplicate: true });
      return;
    }
    rememberBounded(processedTelegramUpdateIds, updateId, 1000);

    const incomingChatId = String(body.message?.chat?.id ?? '');
    const text = typeof body.message?.text === 'string' ? body.message.text.trim() : '';

    if (botToken && chatId && incomingChatId === chatId && text.startsWith('/')) {
      const cmd = text.split(/\s+/)[0].toLowerCase();
      if (cmd === '/start' || cmd === '/status') {
        void callTelegramApi(botToken, 'sendMessage', {
          chat_id: chatId,
          text: 'Online business Bot waa diyaar. Dalabyada cusub toos ayaad halkan uga heli doontaa.',
        }).catch(() => {});
      } else if (cmd === '/dalabyo') {
        try {
          const orders = await loadPersistentOrders();
          const recent = orders.slice(0, 5);
          const summary =
            recent.length === 0
              ? 'Diwaanku hadda wuu madhan yahay.'
              : recent
                  .map(
                    (o) =>
                      `• <b>${escapeTelegramHtml(o.orderCode)}</b> — ${escapeTelegramHtml(o.customerName)} (${escapeTelegramHtml(o.serviceName)})`,
                  )
                  .join('\n');
          void callTelegramApi(botToken, 'sendMessage', {
            chat_id: chatId,
            text: `<b>Dalabyada ugu dambeeyey (${orders.length}):</b>\n${summary}`,
            parse_mode: 'HTML',
          }).catch(() => {});
        } catch {
          // Ignore transient read failures in webhook response
        }
      }
    }

    res.json({ ok: true });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
      res.status(400).json({ error: 'Xogta JSON ma saxna.' });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Cabirka xogta ama sawirku aad buu u weyn yahay.' });
      return;
    }
    next(err);
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Bogga API-ga lama helin.' });
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
