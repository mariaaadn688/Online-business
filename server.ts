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

interface AdminSession {
  role: 'admin';
  authMethod: 'google';
  email: string;
  firebaseIdToken?: string;
  expiresAt: number;
}

function readAppletFirebaseConfig(): {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
} {
  let projectId = 'strategic-calling-x6t0w';
  let firestoreDatabaseId = 'ai-studio-9dbb1ac4-14e5-40b3-8c03-a24dc30f5a39';
  let apiKey = '';
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
        projectId?: string;
        firestoreDatabaseId?: string;
        apiKey?: string;
      };
      if (typeof cfg.projectId === 'string' && cfg.projectId.trim()) {
        projectId = cfg.projectId.trim();
      }
      if (typeof cfg.firestoreDatabaseId === 'string' && cfg.firestoreDatabaseId.trim()) {
        firestoreDatabaseId = cfg.firestoreDatabaseId.trim();
      }
      if (typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
        apiKey = cfg.apiKey.trim();
      }
    }
  } catch {
    // Fallback to configured defaults
  }
  return { projectId, firestoreDatabaseId, apiKey };
}

const ADMIN_EMAIL = 'mariaaadn688@gmail.com';
const APPLET_FIREBASE = readAppletFirebaseConfig();
const FIREBASE_PROJECT_ID = APPLET_FIREBASE.projectId;
const FIRESTORE_DATABASE_ID = APPLET_FIREBASE.firestoreDatabaseId;
const ALLOWED_FIREBASE_PROJECT_IDS = new Set([
  FIREBASE_PROJECT_ID,
  'strategic-calling-x6t0w',
  'online-business-ec249',
]);
const FIRESTORE_DB_ROOT = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DATABASE_ID}`;
const FIRESTORE_DOC_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents`;
const FIRESTORE_QUERY_URL = `${FIRESTORE_DOC_BASE}:runQuery`;
const FIRESTORE_COMMIT_URL = `${FIRESTORE_DOC_BASE}:commit`;
const LEGACY_EC249_DOC_BASE =
  'https://firestore.googleapis.com/v1/projects/online-business-ec249/databases/(default)/documents';
const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
const SERVICES_FILE = path.join(DATA_DIR, 'services.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');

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

const activeSessions = new Map<string, AdminSession>();

function createAdminSession(email: string, firebaseIdToken?: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, {
    role: 'admin',
    authMethod: 'google',
    email,
    firebaseIdToken,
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

function getHeaderFirebaseIdToken(req: Request): string | undefined {
  const raw = req.headers['x-firebase-id-token'];
  if (typeof raw === 'string' && raw.split('.').length === 3) {
    return raw.trim();
  }
  return undefined;
}

async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Fadlan ku gal akoonka maamulka.' });
    return;
  }

  const headerIdToken = getHeaderFirebaseIdToken(req);
  const session = activeSessions.get(token);
  if (session) {
    if (session.expiresAt < Date.now()) {
      activeSessions.delete(token);
      res.status(401).json({ error: 'Waqtigii gelitaanka wuu dhacay. Fadlan mar kale gal.' });
      return;
    }
    if (headerIdToken) {
      session.firebaseIdToken = headerIdToken;
    }
    res.locals.firebaseIdToken = headerIdToken || session.firebaseIdToken;
    next();
    return;
  }

  // Also allow a fresh Firebase ID token directly so server restarts never drop admin access
  const candidateJwt = token.split('.').length === 3 ? token : headerIdToken;
  if (candidateJwt) {
    try {
      const verified = await verifyFirebaseIdToken(candidateJwt);
      if (verified.emailVerified && verified.email === ADMIN_EMAIL) {
        res.locals.firebaseIdToken = candidateJwt;
        next();
        return;
      }
      res.status(403).json({
        error: 'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
      });
      return;
    } catch {
      // Fall through to 401
    }
  }

  res.status(401).json({ error: 'Waqtigii gelitaanka wuu dhacay. Fadlan mar kale gal.' });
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

function readAppletFirebaseApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { apiKey?: string };
      return typeof cfg.apiKey === 'string' ? cfg.apiKey.trim() : '';
    }
  } catch {
    // Ignore config read errors
  }
  return '';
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
    firebase?: {
      sign_in_provider?: string;
      identities?: {
        email?: string[];
      };
    };
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !payload.aud ||
    !ALLOWED_FIREBASE_PROJECT_IDS.has(payload.aud) ||
    payload.iss !== `https://securetoken.google.com/${payload.aud}` ||
    !payload.exp ||
    payload.exp <= nowSec - 120 ||
    !payload.sub
  ) {
    throw new Error('Token claims verification failed');
  }

  try {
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

    const rawEmail =
      payload.email || payload.firebase?.identities?.email?.[0] || '';
    const isGoogleProvider =
      payload.firebase?.sign_in_provider === 'google.com';

    return {
      email: String(rawEmail).trim().toLowerCase(),
      emailVerified: Boolean(payload.email_verified || (isGoogleProvider && rawEmail)),
    };
  } catch (certErr) {
    // Fallback to Google Identity Toolkit accounts:lookup if x509 cert fetch fails transiently
    const apiKey = readAppletFirebaseApiKey();
    if (!apiKey) throw certErr;

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!lookupRes.ok) throw certErr;

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const account = lookupData.users?.[0];
    if (!account?.email) throw certErr;

    return {
      email: String(account.email).trim().toLowerCase(),
      emailVerified: Boolean(account.emailVerified),
    };
  }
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
  const rawCategoryLabel =
    typeof input.categoryLabel === 'string' ? input.categoryLabel.trim() : '';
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
  if (rawCategoryLabel && (rawCategoryLabel.length < 2 || rawCategoryLabel.length > 60)) {
    return { valid: false, error: 'Magaca qaybta shaqada waa inuu ahaadaa 2 ilaa 60 xaraf.' };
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
      categoryLabel: rawCategoryLabel || CATEGORY_LABELS[category],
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

function fsAuthHeaders(idToken?: string, json = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers['Content-Type'] = 'application/json';
  if (idToken) headers.Authorization = `Bearer ${idToken}`;
  return headers;
}

async function fsListDocs(
  collectionName: string,
  idToken?: string,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const res = await fetch(FIRESTORE_QUERY_URL, {
    method: 'POST',
    headers: fsAuthHeaders(idToken, true),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collectionName }],
        limit: 200,
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore query failed (${res.status}): ${errText}`);
  }
  const rows = (await res.json()) as Array<{ document?: FsDocument }>;
  const all: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of rows) {
    if (!row.document) continue;
    const id = row.document.name.split('/').pop() || '';
    all.push({ id, data: fromFsFields(row.document.fields) });
  }
  return all;
}

async function fsGetDoc(
  docPath: string,
  idToken?: string,
  baseUrl = FIRESTORE_DOC_BASE,
): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${baseUrl}/${docPath}`, {
    method: 'GET',
    headers: fsAuthHeaders(idToken, false),
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore get failed (${res.status})`);
  const doc = (await res.json()) as FsDocument;
  return fromFsFields(doc.fields);
}

async function fsSetDoc(
  docPath: string,
  obj: Record<string, unknown>,
  idToken?: string,
): Promise<void> {
  const res = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
    method: 'PATCH',
    headers: fsAuthHeaders(idToken, true),
    body: JSON.stringify({ fields: toFsFields(obj) }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore write failed (${res.status}): ${errText}`);
  }
}

async function fsDeleteDoc(docPath: string, idToken?: string): Promise<void> {
  const res = await fetch(`${FIRESTORE_DOC_BASE}/${docPath}`, {
    method: 'DELETE',
    headers: fsAuthHeaders(idToken, false),
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore delete failed (${res.status}): ${errText}`);
  }
}

async function fsCommitCreateOrder(
  order: JobOrder,
  idToken?: string,
): Promise<void> {
  // Enforce exact 20-field blueprint + REQUEST_TIME timestamps matching firestore.rules
  const fields = toFsFields({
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
    ownerId: order.ownerId,
  });

  const res = await fetch(FIRESTORE_COMMIT_URL, {
    method: 'POST',
    headers: fsAuthHeaders(idToken, true),
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${FIRESTORE_DB_ROOT}/documents/orders/${order.id}`,
            fields,
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        },
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore order create failed (${res.status}): ${errText}`);
  }
}

async function fsCommitUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  idToken?: string,
): Promise<void> {
  const res = await fetch(FIRESTORE_COMMIT_URL, {
    method: 'POST',
    headers: fsAuthHeaders(idToken, true),
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${FIRESTORE_DB_ROOT}/documents/orders/${orderId}`,
            fields: {
              status: { stringValue: status },
            },
          },
          updateMask: { fieldPaths: ['status'] },
          updateTransforms: [
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: true },
        },
      ],
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firestore order update failed (${res.status}): ${errText}`);
  }
}

async function fsReadLegacyDocs(
  collectionName: string,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  try {
    const res = await fetch(`${LEGACY_EC249_DOC_BASE}/${collectionName}?pageSize=100`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { documents?: FsDocument[] };
    return (json.documents || []).map((doc) => ({
      id: doc.name.split('/').pop() || '',
      data: fromFsFields(doc.fields),
    }));
  } catch {
    return [];
  }
}

async function savePersistentJobImage(
  buffer: Buffer,
  ext: 'png' | 'jpg' | 'webp',
  fixedId?: string,
  idToken?: string,
): Promise<string> {
  const imageId = fixedId || `job_${crypto.randomUUID()}`;
  const mimeType = MIME_BY_EXT[ext];
  const base64 = buffer.toString('base64');
  const CHUNK_SIZE = 600_000;
  const now = Date.now();

  if (base64.length <= CHUNK_SIZE) {
    await fsSetDoc(
      `job_images/${imageId}`,
      {
        mimeType,
        ext,
        totalChunks: 1,
        data: base64,
        updatedAtMs: now,
      },
      idToken,
    );
  } else {
    const totalChunks = Math.ceil(base64.length / CHUNK_SIZE);
    for (let i = 0; i < totalChunks; i++) {
      await fsSetDoc(
        `job_images/${imageId}_c${i}`,
        {
          data: base64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE),
        },
        idToken,
      );
    }
    await fsSetDoc(
      `job_images/${imageId}`,
      {
        mimeType,
        ext,
        totalChunks,
        updatedAtMs: now,
      },
      idToken,
    );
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

  // Fetch from primary Firestore first, then read-only legacy fallback if not yet migrated
  for (const baseUrl of [FIRESTORE_DOC_BASE, LEGACY_EC249_DOC_BASE]) {
    try {
      const meta = await fsGetDoc(`job_images/${imageId}`, undefined, baseUrl);
      if (!meta) continue;
      const mimeType = typeof meta.mimeType === 'string' ? meta.mimeType : '';
      const ext = EXT_BY_MIME[mimeType];
      if (!ext) continue;

      const totalChunks = Number(meta.totalChunks) || 1;
      let base64 = '';
      if (totalChunks === 1 && typeof meta.data === 'string') {
        base64 = meta.data;
      } else {
        for (let i = 0; i < totalChunks; i++) {
          const chunkDoc = await fsGetDoc(`job_images/${imageId}_c${i}`, undefined, baseUrl);
          if (!chunkDoc || typeof chunkDoc.data !== 'string') {
            base64 = '';
            break;
          }
          base64 += chunkDoc.data;
        }
      }

      if (!base64) continue;
      const buffer = Buffer.from(base64, 'base64');
      imageMemoryCache.set(imageId, { buffer, mimeType });
      const localPath = path.resolve(UPLOADS_DIR, `${imageId}.${ext}`);
      if (localPath.startsWith(UPLOADS_DIR + path.sep)) {
        fs.writeFileSync(localPath, buffer);
      }
      return { buffer, mimeType };
    } catch {
      // Try next source
    }
  }

  return null;
}

async function deletePersistentJobImage(
  imageUrl?: string,
  idToken?: string,
): Promise<void> {
  if (!imageUrl) return;
  if (imageUrl.startsWith('/api/job-images/')) {
    const imageId = imageUrl.slice('/api/job-images/'.length);
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(imageId)) return;
    imageMemoryCache.delete(imageId);
    const meta = await fsGetDoc(`job_images/${imageId}`).catch(() => null);
    const totalChunks = Number(meta?.totalChunks) || 1;
    if (totalChunks > 1) {
      for (let i = 0; i < totalChunks; i++) {
        await fsDeleteDoc(`job_images/${imageId}_c${i}`, idToken).catch(() => {});
      }
    }
    await fsDeleteDoc(`job_images/${imageId}`, idToken).catch(() => {});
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

function buildValidFirestoreServiceDoc(
  svc: ServicePackage,
  sortOrder: number,
  updatedAtMs = Date.now(),
): Record<string, unknown> {
  const deliverables =
    svc.deliverables.length > 0
      ? svc.deliverables.slice(0, 10)
      : ['Qorshe shaqo oo dhammaystiran', 'Warbixin iyo dabagal joogto ah'];
  const docObj: Record<string, unknown> = {
    id: svc.id,
    title: svc.title.slice(0, 120),
    subtitle: (svc.subtitle || svc.title).slice(0, 140),
    description: (svc.description || svc.title).slice(0, 1000),
    category: svc.category,
    categoryLabel: svc.categoryLabel || CATEGORY_LABELS[svc.category],
    price: Math.max(1, Math.min(50000, Math.round(svc.price || 1))),
    durationDays: (svc.durationDays || '3 maalmood').slice(0, 32),
    expertName: (svc.expertName || 'Online business').slice(0, 80),
    expertRating: (svc.expertRating || '5.0/5').slice(0, 16),
    deliverables,
    sortOrder,
    updatedAtMs,
  };
  if (svc.imageUrl) {
    docObj.imageUrl = svc.imageUrl.slice(0, 500);
    docObj.imageAlt = (svc.imageAlt || svc.title).slice(0, 200);
  }
  return docObj;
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

let primaryMigrationPromise: Promise<void> | null = null;

async function syncToPrimaryFirestore(idToken: string): Promise<void> {
  if (primaryMigrationPromise) return primaryMigrationPromise;
  primaryMigrationPromise = (async () => {
    try {
      // 1) Migrate services + job_images if primary Firestore /services is empty
      const primaryServices = await fsListDocs('services');
      if (primaryServices.length === 0) {
        const legacyDocs = await fsReadLegacyDocs('services');
        const legacyServices = legacyDocs
          .map((d) => ({
            svc: normalizeServiceDoc(d.id, d.data),
            sortOrder: typeof d.data.sortOrder === 'number' ? d.data.sortOrder : 0,
          }))
          .filter((x): x is { svc: ServicePackage; sortOrder: number } => x.svc !== null);

        const localServices = readJsonFile<ServicePackage[]>(SERVICES_FILE, DEFAULT_SERVICES);
        const sourceList: Array<{ svc: ServicePackage; sortOrder: number }> =
          legacyServices.length > 0
            ? legacyServices
            : localServices.map((svc, idx) => ({ svc, sortOrder: idx }));

        const migrated: ServicePackage[] = [];
        for (const item of sourceList) {
          const svc = { ...item.svc };
          if (svc.imageUrl && svc.imageUrl.startsWith('/api/job-images/')) {
            const imageId = svc.imageUrl.slice('/api/job-images/'.length);
            const existingMeta = await fsGetDoc(`job_images/${imageId}`).catch(() => null);
            if (!existingMeta) {
              const asset = await loadPersistentJobImage(imageId);
              if (asset) {
                const ext = EXT_BY_MIME[asset.mimeType] || 'jpg';
                await savePersistentJobImage(asset.buffer, ext, imageId, idToken);
              }
            }
          } else if (svc.imageUrl && svc.imageUrl.startsWith('/uploads/')) {
            const fileName = svc.imageUrl.slice('/uploads/'.length);
            const resolved = path.resolve(UPLOADS_DIR, fileName);
            if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
              const buf = fs.readFileSync(resolved);
              const ext = detectImageExtension(buf);
              if (ext) {
                const baseId = fileName.replace(/\.(png|jpe?g|webp)$/i, '');
                svc.imageUrl = await savePersistentJobImage(buf, ext, baseId, idToken);
              }
            }
          }
          await fsSetDoc(
            `services/${svc.id}`,
            buildValidFirestoreServiceDoc(svc, item.sortOrder),
            idToken,
          );
          migrated.push(svc);
        }
        if (migrated.length > 0) {
          writeJsonAtomic(SERVICES_FILE, migrated);
        }
      }

      // 2) Migrate orders from local disk + legacy read-only source if missing in primary Firestore
      const primaryOrders = await fsListDocs('orders', idToken);
      const primaryOrderIds = new Set(primaryOrders.map((o) => o.id));
      const candidateOrders = new Map<string, JobOrder>();
      for (const o of readJsonFile<JobOrder[]>(ORDERS_FILE, [])) {
        candidateOrders.set(o.id, o);
      }
      for (const d of await fsReadLegacyDocs('orders')) {
        const norm = normalizeOrderDoc(d.id, d.data);
        if (norm && !candidateOrders.has(norm.id)) {
          candidateOrders.set(norm.id, norm);
        }
      }

      for (const o of candidateOrders.values()) {
        if (!primaryOrderIds.has(o.id) && /^[a-zA-Z0-9_-]{1,128}$/.test(o.id)) {
          const guestOrder: JobOrder = { ...o, ownerId: 'guest' };
          await fsCommitCreateOrder(guestOrder).catch(() => {});
          if (o.status !== 'cusub') {
            await fsCommitUpdateOrderStatus(o.id, o.status, idToken).catch(() => {});
          }
        }
      }
    } catch (err) {
      console.error('Primary Firestore sync error:', err instanceof Error ? err.message : err);
      primaryMigrationPromise = null;
    }
  })();
  return primaryMigrationPromise;
}

async function loadPersistentServices(): Promise<ServicePackage[]> {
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
    // Fallback below if primary Firestore has not been seeded yet
  }

  const localServices = readJsonFile<ServicePackage[]>(SERVICES_FILE, []);
  if (localServices.length > 0) {
    return localServices;
  }

  const legacyDocs = await fsReadLegacyDocs('services');
  if (legacyDocs.length > 0) {
    const list = legacyDocs
      .map((d) => normalizeServiceDoc(d.id, d.data))
      .filter((s): s is ServicePackage => s !== null);
    if (list.length > 0) {
      writeJsonAtomic(SERVICES_FILE, list);
      return list;
    }
  }

  return DEFAULT_SERVICES;
}

async function loadPersistentOrders(idToken?: string): Promise<JobOrder[]> {
  if (idToken) {
    await syncToPrimaryFirestore(idToken);
    try {
      const docs = await fsListDocs('orders', idToken);
      const list = docs
        .map((d) => normalizeOrderDoc(d.id, d.data))
        .filter((o): o is JobOrder => o !== null)
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      writeJsonAtomic(ORDERS_FILE, list);
      return list;
    } catch {
      // Fall back to local cache
    }
  }
  return readJsonFile<JobOrder[]>(ORDERS_FILE, []).sort(
    (a, b) => b.createdAtMs - a.createdAtMs,
  );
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
    const sendRes = await callTelegramApi(botToken, 'sendMessage', {
      chat_id: chatId,
      text: lines.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    });
    if (!sendRes.ok) {
      notifiedOrderIds.delete(order.id);
      console.error('[telegram] Order alert rejected by Telegram API');
    }
  } catch {
    notifiedOrderIds.delete(order.id);
    // Non-blocking: customer order flow must never fail if Telegram is unreachable
  }
}

async function startServer(): Promise<void> {
  ensureStorageDirs();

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
      res.json({
        firestoreAvailable: cachedFirestoreAvailable.available,
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIRESTORE_DATABASE_ID,
      });
      return;
    }
    try {
      const probe = await fetch(FIRESTORE_QUERY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: { from: [{ collectionId: 'services' }], limit: 1 },
        }),
        signal: AbortSignal.timeout(4000),
      });
      const available = probe.ok || probe.status === 403;
      cachedFirestoreAvailable = { available, checkedAt: Date.now() };
      res.json({
        firestoreAvailable: available,
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIRESTORE_DATABASE_ID,
      });
    } catch {
      res.json({
        firestoreAvailable: false,
        projectId: FIREBASE_PROJECT_ID,
        databaseId: FIRESTORE_DATABASE_ID,
      });
    }
  });

  // Single authorized Gmail login (verifies Firebase ID token server-side & syncs primary DB)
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

      const token = createAdminSession(verified.email, idToken);
      void syncToPrimaryFirestore(idToken);
      res.json({ token, authMethod: 'google' });
    } catch (err) {
      console.error('[admin/google-login]', err instanceof Error ? err.message : err);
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
    const session = activeSessions.get(token);
    res.json({
      authenticated: true,
      authMethod: session?.authMethod ?? 'google',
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

  // Admin: upload job photo (saved persistently to primary Firestore + cached locally)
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
      const idToken = res.locals.firebaseIdToken as string | undefined;
      const imageUrl = await savePersistentJobImage(buffer, ext, undefined, idToken);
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

    const idToken = res.locals.firebaseIdToken as string | undefined;
    if (idToken) {
      await syncToPrimaryFirestore(idToken);
    }

    const services = await loadPersistentServices();
    const created: ServicePackage = {
      id: sanitizeSlugId(validated.data.title),
      ...validated.data,
    };

    try {
      await fsSetDoc(
        `services/${created.id}`,
        buildValidFirestoreServiceDoc(created, -Date.now()),
        idToken,
      );
    } catch (err) {
      console.error('Failed to save service to Firestore:', err);
      res.status(502).json({ error: 'Shaqada lama kaydin karin Firebase Database.' });
      return;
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

    const idToken = res.locals.firebaseIdToken as string | undefined;
    if (idToken) {
      await syncToPrimaryFirestore(idToken);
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

    try {
      const existingFs = await fsGetDoc(`services/${serviceId}`, idToken).catch(() => null);
      const sortOrder =
        typeof existingFs?.sortOrder === 'number' ? existingFs.sortOrder : idx;
      await fsSetDoc(
        `services/${serviceId}`,
        buildValidFirestoreServiceDoc(updated, sortOrder),
        idToken,
      );
    } catch (err) {
      console.error('Failed to update service in Firestore:', err);
      res.status(502).json({ error: 'Shaqada lama cusboonaysiin karin Firebase Database.' });
      return;
    }

    if (existing.imageUrl && existing.imageUrl !== updated.imageUrl) {
      void deletePersistentJobImage(existing.imageUrl, idToken);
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

    const idToken = res.locals.firebaseIdToken as string | undefined;
    if (idToken) {
      await syncToPrimaryFirestore(idToken);
    }

    const services = await loadPersistentServices();
    const target = services.find((s) => s.id === serviceId);
    if (!target) {
      res.status(404).json({ error: 'Shaqada lama helin.' });
      return;
    }

    try {
      await fsDeleteDoc(`services/${serviceId}`, idToken);
      await deletePersistentJobImage(target.imageUrl, idToken);
    } catch (err) {
      console.error('Failed to delete service from Firestore:', err);
      res.status(502).json({ error: 'Shaqada lagama tirtiri karin Firebase Database.' });
      return;
    }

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

    let firestoreSaved = false;
    try {
      await fsCommitCreateOrder(order);
      firestoreSaved = true;
    } catch (err) {
      console.error('Failed to commit guest order to Firestore:', err);
    }

    const existingOrders = readJsonFile<JobOrder[]>(ORDERS_FILE, []);
    writeJsonAtomic(ORDERS_FILE, [order, ...existingOrders]);
    void sendTelegramOrderAlert(order);
    res.status(201).json({ order, firestoreSaved });
  });

  // Admin ONLY: read Diwaanka (all submitted orders)
  app.get('/api/orders', requireAdmin, async (_req: Request, res: Response) => {
    const idToken = res.locals.firebaseIdToken as string | undefined;
    const orders = await loadPersistentOrders(idToken);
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

    const idToken = res.locals.firebaseIdToken as string | undefined;
    const orders = await loadPersistentOrders(idToken);
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) {
      res.status(404).json({ error: 'Dalabka lama helin.' });
      return;
    }

    try {
      await fsCommitUpdateOrderStatus(orderId, status, idToken);
    } catch (err) {
      console.error('Failed to update order status in Firestore:', err);
      res.status(502).json({ error: 'Xaaladda dalabka laguma cusboonaysiin karin Firebase Database.' });
      return;
    }

    const updatedOrder = { ...orders[idx], status, updatedAtMs: Date.now() };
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
    const idToken = res.locals.firebaseIdToken as string | undefined;
    const orders = await loadPersistentOrders(idToken);
    const next = orders.filter((o) => o.id !== orderId);
    if (next.length === orders.length) {
      res.status(404).json({ error: 'Dalabka lama helin.' });
      return;
    }

    try {
      await fsDeleteDoc(`orders/${orderId}`, idToken);
    } catch (err) {
      console.error('Failed to delete order from Firestore:', err);
      res.status(502).json({ error: 'Dalabka lagama tirtiri karin Firebase Database.' });
      return;
    }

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
