const notifiedOrderIds = new Set();

function rememberBounded(set, item, maxSize) {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (oldest !== undefined) set.delete(oldest);
  }
  set.add(item);
}

function escapeTelegramHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getTelegramConfig() {
  const rawToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const botToken = /^\d+:[A-Za-z0-9_-]{20,}$/.test(rawToken) ? rawToken : '';
  const rawChat = (process.env.TELEGRAM_CHAT_ID || '').trim();
  const chatId = /^-?\d{4,20}$/.test(rawChat) ? rawChat : '';
  return { botToken, chatId };
}

function isAllowedSameOrigin(headers) {
  const origin = headers.origin || headers.Origin;
  const host = headers['x-forwarded-host'] || headers.host || headers.Host;
  if (!origin) return true;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function validateOrder(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim() : '';
  const orderCode = typeof raw.orderCode === 'string' ? raw.orderCode.trim() : '';
  const serviceName = typeof raw.serviceName === 'string' ? raw.serviceName.trim() : '';
  const customerName = typeof raw.customerName === 'string' ? raw.customerName.trim() : '';
  const location = typeof raw.location === 'string' ? raw.location.trim() : '';
  const phone = typeof raw.phone === 'string' ? raw.phone.trim() : '';
  const whatsapp = typeof raw.whatsapp === 'string' ? raw.whatsapp.trim() : '';
  const brief = typeof raw.brief === 'string' ? raw.brief.trim() : '';

  if (!/^[a-zA-Z0-9_-]{4,128}$/.test(id)) return null;
  if (!/^OB-[0-9]{3,6}$/.test(orderCode)) return null;
  if (serviceName.length < 2 || serviceName.length > 120) return null;
  if (customerName.length < 2 || customerName.length > 100) return null;
  if (location.length < 2 || location.length > 120) return null;
  if (!/^[+0-9 ()-]{6,24}$/.test(phone)) return null;
  if (!/^[+0-9 ()-]{6,24}$/.test(whatsapp)) return null;
  if (brief.length < 5 || brief.length > 1500) return null;

  return {
    id,
    orderCode,
    serviceName,
    customerName,
    location,
    phone,
    whatsapp,
    brief,
  };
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

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' });
  }

  if (!isAllowedSameOrigin(event.headers || {})) {
    return jsonResponse(403, { error: 'Forbidden origin' });
  }

  const rawBody = typeof event.body === 'string' ? event.body : '';
  if (!rawBody || rawBody.length > 32 * 1024) {
    return jsonResponse(400, { error: 'Invalid payload' });
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse(400, { error: 'Invalid JSON' });
  }

  const order = validateOrder(parsed?.order ?? parsed);
  if (!order) {
    return jsonResponse(400, { error: 'Invalid order payload' });
  }

  if (notifiedOrderIds.has(order.id)) {
    return jsonResponse(200, { ok: true, duplicate: true });
  }

  const { botToken, chatId } = getTelegramConfig();
  if (!botToken || !chatId) {
    return jsonResponse(200, { ok: false, configured: false });
  }

  rememberBounded(notifiedOrderIds, order.id, 500);

  const lines = [
    `<b>Dalab Cusub — ${escapeTelegramHtml(order.orderCode)}</b>`,
    '',
    `<b>Shaqada:</b> ${escapeTelegramHtml(order.serviceName)}`,
    `<b>Magaca:</b> ${escapeTelegramHtml(order.customerName)}`,
    `<b>Goobta:</b> ${escapeTelegramHtml(order.location)}`,
    `<b>Taleefanka:</b> ${escapeTelegramHtml(order.phone)}`,
    `<b>WhatsApp:</b> ${escapeTelegramHtml(order.whatsapp)}`,
    `<b>Faahfaahin:</b> ${escapeTelegramHtml(order.brief.slice(0, 500))}`,
  ];

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: lines.join('\n'),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      notifiedOrderIds.delete(order.id);
      console.error('[telegram-order] Telegram API returned status:', res.status);
      return jsonResponse(200, { ok: false });
    }

    const data = await res.json();
    if (!data?.ok) {
      notifiedOrderIds.delete(order.id);
      console.error('[telegram-order] Telegram API declined message');
      return jsonResponse(200, { ok: false });
    }

    return jsonResponse(200, { ok: true });
  } catch {
    notifiedOrderIds.delete(order.id);
    console.error('[telegram-order] Telegram API request failed');
    return jsonResponse(200, { ok: false });
  }
}
