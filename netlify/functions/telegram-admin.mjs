import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ADMIN_EMAIL_SHA256 =
  'f6a8263bf8430037b3dbd7b94b7741f3660a361abf652f2c0445ccd7badbafc6';
const ALLOWED_FIREBASE_PROJECT_IDS = new Set([
  'strategic-calling-x6t0w',
  'online-business-ec249',
]);
const processedTelegramUpdateIds = new Set();

let cachedGoogleCerts = null;

function rememberBounded(set, item, maxSize) {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(item);
}

function readAppletFirebaseConfig() {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
      if (typeof cfg.projectId === 'string' && cfg.projectId.trim()) {
        ALLOWED_FIREBASE_PROJECT_IDS.add(cfg.projectId.trim());
      }
      return {
        apiKey: typeof cfg.apiKey === 'string' ? cfg.apiKey.trim() : '',
      };
    }
  } catch {
    // Ignore when config file is absent in bundled Lambda
  }
  return { apiKey: '' };
}

function getTelegramConfig() {
  const rawToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const botToken = /^\d+:[A-Za-z0-9_-]{20,}$/.test(rawToken) ? rawToken : '';
  const rawChat = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const chatId = /^-?\d{4,20}$/.test(rawChat) ? rawChat : '';
  const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  return { botToken, chatId, webhookSecret };
}

function verifySecretToken(provided, expected) {
  if (!provided || !expected) return false;
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function isAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return false;
  const digest = crypto.createHash('sha256').update(normalized).digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(digest, 'hex'),
    Buffer.from(ADMIN_EMAIL_SHA256, 'hex'),
  );
}

async function getGooglePublicCerts(forceRefresh = false) {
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
  const certs = await response.json();
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyFirebaseIdToken(idToken) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8'));
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));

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
    const { apiKey } = readAppletFirebaseConfig();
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

    const lookupData = await lookupRes.json();
    const account = lookupData.users?.[0];
    if (!account?.email) throw certErr;

    return {
      email: String(account.email).trim().toLowerCase(),
      emailVerified: Boolean(account.emailVerified),
    };
  }
}

async function authorizeAdmin(headers) {
  const authHeader = headers.authorization || headers.Authorization || '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const idTokenHeader =
    headers['x-firebase-id-token'] || headers['X-Firebase-Id-Token'] || '';
  const candidateJwt =
    typeof idTokenHeader === 'string' && idTokenHeader.split('.').length === 3
      ? idTokenHeader.trim()
      : bearer.split('.').length === 3
        ? bearer
        : '';

  if (!candidateJwt) {
    return { ok: false, status: 401, error: 'Fadlan ku gal akoonka maamulka.' };
  }

  try {
    const verified = await verifyFirebaseIdToken(candidateJwt);
    if (!verified.emailVerified || !isAdminEmail(verified.email)) {
      return {
        ok: false,
        status: 403,
        error: 'Qaybtan waa maamulka bis. Gmail-kan looma oggola inuu galo.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 401, error: 'Waqtigii gelitaanka wuu dhacay. Fadlan mar kale gal.' };
  }
}

async function callTelegramApi(botToken, method, payload) {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  return res.json();
}

function getSafeSiteOrigin(headers) {
  const envUrl = (process.env.APP_URL || process.env.URL || '').trim();
  const candidates = [envUrl];
  const host = headers['x-forwarded-host'] || headers.host || headers.Host;
  if (typeof host === 'string' && host.trim()) {
    candidates.push(`https://${host.trim()}`);
  }
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (
        parsed.protocol === 'https:' &&
        !['localhost', '127.0.0.1'].includes(parsed.hostname)
      ) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed candidate
    }
  }
  return '';
}

function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function getSubPath(event) {
  const rawPath = event.path || '';
  if (rawPath.includes('/.netlify/functions/telegram-admin')) {
    return rawPath.split('/.netlify/functions/telegram-admin')[1] || '/';
  }
  if (rawPath.includes('/api/telegram')) {
    return rawPath.split('/api/telegram')[1] || '/';
  }
  return rawPath;
}

export async function handler(event) {
  const headers = event.headers || {};
  const method = event.httpMethod || 'GET';
  const subPath = getSubPath(event);

  if (subPath === '/webhook' && method === 'POST') {
    const { botToken, chatId, webhookSecret } = getTelegramConfig();
    if (!webhookSecret) {
      return jsonResponse(503, { error: 'Webhook secret not configured' });
    }
    const headerSecret = String(
      headers['x-telegram-bot-api-secret-token'] ||
        headers['X-Telegram-Bot-Api-Secret-Token'] ||
        '',
    );
    if (!verifySecretToken(headerSecret, webhookSecret)) {
      return jsonResponse(401, { error: 'Unauthorized' });
    }

    let body = {};
    try {
      body = event.body ? JSON.parse(event.body) : {};
    } catch {
      return jsonResponse(400, { error: 'Invalid JSON' });
    }

    const updateId = Number(body.update_id);
    if (!Number.isInteger(updateId) || updateId <= 0) {
      return jsonResponse(400, { error: 'Invalid update' });
    }
    if (processedTelegramUpdateIds.has(updateId)) {
      return jsonResponse(200, { ok: true, duplicate: true });
    }
    rememberBounded(processedTelegramUpdateIds, updateId, 1000);

    const incomingChatId = String(body.message?.chat?.id ?? '');
    const text = typeof body.message?.text === 'string' ? body.message.text.trim() : '';
    if (botToken && chatId && incomingChatId === chatId && text.startsWith('/')) {
      const cmd = text.split(/\s+/)[0].toLowerCase();
      if (cmd === '/start' || cmd === '/status') {
        await callTelegramApi(botToken, 'sendMessage', {
          chat_id: chatId,
          text: 'Online business Bot waa diyaar. Dalabyada cusub toos ayaad halkan uga heli doontaa.',
        }).catch(() => {});
      }
    }
    return jsonResponse(200, { ok: true });
  }

  const auth = await authorizeAdmin(headers);
  if (!auth.ok) {
    return jsonResponse(auth.status, { error: auth.error });
  }

  if (subPath === '/status' && method === 'GET') {
    const { botToken, chatId, webhookSecret } = getTelegramConfig();
    const siteOrigin = getSafeSiteOrigin(headers);
    return jsonResponse(200, {
      tokenConfigured: Boolean(botToken),
      chatIdConfigured: Boolean(chatId),
      webhookSecretConfigured: Boolean(webhookSecret),
      appUrlHttps: Boolean(siteOrigin),
      pollingDisabled: true,
      webhookPath: '/api/telegram/webhook',
    });
  }

  if (subPath === '/test' && method === 'POST') {
    const { botToken, chatId } = getTelegramConfig();
    if (!botToken || !chatId) {
      return jsonResponse(400, {
        error:
          'Fadlan marka hore geli TELEGRAM_BOT_TOKEN iyo TELEGRAM_CHAT_ID qaybta Environment Variables.',
      });
    }

    try {
      const [me, webhookInfo] = await Promise.all([
        callTelegramApi(botToken, 'getMe'),
        callTelegramApi(botToken, 'getWebhookInfo'),
      ]);
      if (!me.ok || !me.result) {
        return jsonResponse(400, {
          error: 'Furaha TELEGRAM_BOT_TOKEN ma shaqaynayo. Fadlan hubi @BotFather.',
        });
      }

      const sendRes = await callTelegramApi(botToken, 'sendMessage', {
        chat_id: chatId,
        text: 'Tijaabo guul leh: Online business Telegram Bot waa diyaar, wax iska hor imaansho ahna ma jiraan.',
      });
      if (!sendRes.ok) {
        return jsonResponse(400, {
          error:
            'Fariinta lama diri karin. Hubi inaad /start ku dhufatay bot-ka iyo in TELEGRAM_CHAT_ID sax yahay.',
        });
      }

      const existingWebhookUrl =
        typeof webhookInfo.result?.url === 'string' ? webhookInfo.result.url : '';
      return jsonResponse(200, {
        ok: true,
        botUsername:
          typeof me.result.username === 'string' ? `@${me.result.username}` : 'Bot',
        webhookActive: Boolean(existingWebhookUrl),
        pendingUpdateCount: Number(webhookInfo.result?.pending_update_count) || 0,
      });
    } catch {
      return jsonResponse(502, {
        error: 'Xiriirka Telegram waa la gaari waayey xilligan.',
      });
    }
  }

  if (subPath === '/sync-webhook' && method === 'POST') {
    const { botToken, webhookSecret } = getTelegramConfig();
    if (!botToken || !webhookSecret) {
      return jsonResponse(400, {
        error:
          'Waxaa loo baahan yahay TELEGRAM_BOT_TOKEN iyo TELEGRAM_WEBHOOK_SECRET oo ku jira Environment Variables.',
      });
    }

    const siteOrigin = getSafeSiteOrigin(headers);
    if (!siteOrigin) {
      return jsonResponse(400, {
        error: 'Cinwaan HTTPS ah (APP_URL / URL) lama helin si Webhook loo xiro.',
      });
    }

    try {
      const result = await callTelegramApi(botToken, 'setWebhook', {
        url: `${siteOrigin}/api/telegram/webhook`,
        secret_token: webhookSecret,
        allowed_updates: ['message'],
        drop_pending_updates: false,
      });
      if (!result.ok) {
        return jsonResponse(400, {
          error: 'Webhook-ka lama dejin karin. Hubi TELEGRAM_BOT_TOKEN.',
        });
      }
      return jsonResponse(200, { ok: true, webhookPath: '/api/telegram/webhook' });
    } catch {
      return jsonResponse(502, {
        error: 'Xiriirka Telegram waa la gaari waayey xilligan.',
      });
    }
  }

  return jsonResponse(404, { error: 'Not found' });
}
