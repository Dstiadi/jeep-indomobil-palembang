/**
 * Cloudflare Pages Function — Penerima Penawaran Masuk Jeep Indomobil Palembang
 * Route: POST /api/submit-offer
 *
 * Arsitektur Tanpa Google Apps Script:
 * - Berjalan langsung di Cloudflare Edge Network (Cloudflare Pages Functions).
 * - Terhubung ke Akun Google melalui Google Sheets API v4 (Service Account JWT via Web Crypto).
 * - Mendukung notifikasi email instan ke Gmail melalui Resend API atau Brevo API.
 * - Seluruh rahasia (private key, API key) disimpan di Cloudflare Pages Encrypted Secrets.
 */

const OFFICIAL_CATALOG = {
  'wrangler-4d': { name: 'Rubicon Wrangler 4 Door', priceBW: 2459000000, priceOther: 2471000000 },
  'wrangler-2d': { name: 'Rubicon Wrangler 2 Door', priceBW: 2309000000, priceOther: 2321000000 },
  gladiator: { name: 'Rubicon Gladiator', priceBW: 2649000000, priceOther: 2661000000 }
};

const BW_COLORS = new Set(['PW7', 'PX8']);
const DEFAULT_NOTIFY_EMAIL = 'sales.stellantispalembang@gmail.com';

const SHEET_HEADERS = [
  'Waktu Masuk (WIB)',
  'No. Referensi',
  'Nama Lengkap',
  'No. WhatsApp',
  'Email',
  'Domisili',
  'Kebutuhan',
  'Model Jeep',
  'Kode Warna',
  'Nama Warna',
  'Tier Harga',
  'Harga OTR Resmi (IDR)',
  'Metode Pembelian',
  'DP (%)',
  'Estimasi DP (IDR)',
  'Tenor (Bln)',
  'Bunga Flat (%/Thn)',
  'Est. Angsuran/Bln (IDR)',
  'Catatan',
  'GCLID',
  'GBRAID',
  'WBRAID',
  'UTM Source',
  'UTM Medium',
  'UTM Campaign',
  'UTM Term',
  'UTM Content',
  'Landing Page',
  'Referrer',
  'Status Follow-Up'
];

export async function onRequestPost({ request, env }) {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return jsonResponse({ status: 'error', message: 'Content-Type harus application/json.' }, 415);
    }

    // Batasi ukuran payload untuk mitigasi abuse
    const rawBody = await request.text();
    if (rawBody.length > 16384) {
      return jsonResponse({ status: 'error', message: 'Ukuran payload melebihi batas.' }, 413);
    }

    // Validasi Origin jika ALLOWED_ORIGIN dikonfigurasi di Cloudflare
    if (env.ALLOWED_ORIGIN) {
      const origin = request.headers.get('origin') || '';
      const allowed = env.ALLOWED_ORIGIN.split(',').map((s) => s.trim());
      if (origin && !allowed.includes(origin)) {
        return jsonResponse({ status: 'error', message: 'Origin tidak diizinkan.' }, 403);
      }
    }

    let data;
    try {
      data = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ status: 'error', message: 'Format JSON tidak valid.' }, 400);
    }

    // Honeypot check
    if (data.company_website && String(data.company_website).trim().length > 0) {
      return jsonResponse({ status: 'error', message: 'Permintaan ditolak.' }, 400);
    }

    // Opsional: Verifikasi Cloudflare Turnstile jika secret dikonfigurasi
    if (env.TURNSTILE_SECRET_KEY) {
      const ip = request.headers.get('CF-Connecting-IP') || '';
      const turnstileOk = await verifyTurnstile(env.TURNSTILE_SECRET_KEY, data.turnstileToken, ip);
      if (!turnstileOk) {
        return jsonResponse({ status: 'error', message: 'Verifikasi anti-bot gagal.' }, 403);
      }
    }

    // Validasi & sanitasi input wajib
    const fullName = sanitizeCell(data.fullName, 80);
    const phone = normalizePhone(data.phone);
    const email = sanitizeCell(data.email, 100);
    const unitSpec = OFFICIAL_CATALOG[data.unitId];

    if (fullName.length < 2 || !phone || !isValidEmail(email)) {
      return jsonResponse({ status: 'error', message: 'Nama, nomor WhatsApp, atau email tidak valid.' }, 400);
    }

    if (!unitSpec) {
      return jsonResponse({ status: 'error', message: 'Model Jeep tidak valid.' }, 400);
    }

    // Hitung ulang harga OTR di server agar tidak bisa dimanipulasi dari browser
    const colorCode = sanitizeCell(data.colorCode, 10).toUpperCase();
    const isBW = BW_COLORS.has(colorCode);
    const verifiedOtr = isBW ? unitSpec.priceBW : unitSpec.priceOther;

    const paymentType = sanitizeCell(data.paymentType || 'kredit', 20);
    const isCash = paymentType === 'cash';
    const dpPercent = isCash ? 100 : clampNumber(data.dpPercent, 20, 60, 30);
    const tenorMonths = isCash ? 0 : clampNumber(data.tenorMonths, 12, 60, 36);
    const annualFlatRate = isCash ? 0 : clampNumber(data.annualFlatRate, 1, 20, 4.5);

    const dpAmount = isCash ? verifiedOtr : Math.round((verifiedOtr * dpPercent) / 100);
    const principal = Math.max(0, verifiedOtr - dpAmount);
    const monthlyInstallment = isCash
      ? 0
      : Math.round((principal + principal * (annualFlatRate / 100) * (tenorMonths / 12)) / tenorMonths);

    const timestampWib = formatWibTimestamp(new Date());
    const referenceId = sanitizeCell(data.referenceId, 32) || `JEP-PLG-${Date.now()}`;
    const city = sanitizeCell(data.city || 'Palembang', 60);
    const intent = sanitizeCell(data.intent, 80);
    const colorName = sanitizeCell(data.colorName, 40);
    const colorTier = isBW ? 'Black & White (Standard)' : 'Other Color (+Rp 12 Juta)';
    const notes = sanitizeCell(data.notes, 400);
    const attr = data.attribution || {};

    const leadRecord = {
      timestampWib,
      referenceId,
      fullName,
      phone,
      email,
      city,
      intent,
      unitName: unitSpec.name,
      colorCode,
      colorName,
      colorTier,
      otrPriceIdr: verifiedOtr,
      paymentType,
      dpPercent,
      dpAmountIdr: dpAmount,
      tenorMonths,
      annualFlatRate,
      estimatedMonthlyIdr: monthlyInstallment,
      notes,
      attr: {
        gclid: sanitizeCell(attr.gclid, 120),
        gbraid: sanitizeCell(attr.gbraid, 120),
        wbraid: sanitizeCell(attr.wbraid, 120),
        utm_source: sanitizeCell(attr.utm_source, 80),
        utm_medium: sanitizeCell(attr.utm_medium, 80),
        utm_campaign: sanitizeCell(attr.utm_campaign, 80),
        utm_term: sanitizeCell(attr.utm_term, 80),
        utm_content: sanitizeCell(attr.utm_content, 80),
        landing_page: sanitizeCell(attr.landing_page, 200),
        referrer: sanitizeCell(attr.referrer, 200)
      }
    };

    const sheetsReady = Boolean(
      env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
      env.GOOGLE_PRIVATE_KEY &&
      env.GOOGLE_SPREADSHEET_ID
    );
    const emailReady = Boolean((env.RESEND_API_KEY || env.BREVO_API_KEY) && (env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL));

    if (!sheetsReady && !emailReady) {
      return jsonResponse(
        {
          status: 'unconfigured',
          referenceId,
          message: 'Integrasi Google Sheets API / Email belum dikonfigurasi di Cloudflare Pages Environment Variables.'
        },
        503
      );
    }

    const tasks = [];
    if (sheetsReady) {
      tasks.push(appendToGoogleSheet(env, leadRecord));
    }
    if (emailReady) {
      tasks.push(sendGmailNotification(env, leadRecord));
    }

    await Promise.all(tasks);

    return jsonResponse({
      status: 'ok',
      referenceId,
      verifiedOtr
    });
  } catch (err) {
    return jsonResponse(
      {
        status: 'error',
        message: 'Terjadi kesalahan saat menyimpan penawaran.'
      },
      500
    );
  }
}

/* ===========================
   Google Sheets API v4 (JWT)
   =========================== */

async function appendToGoogleSheet(env, lead) {
  const accessToken = await getGoogleAccessToken(
    env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    env.GOOGLE_PRIVATE_KEY,
    'https://www.googleapis.com/auth/spreadsheets'
  );

  const spreadsheetId = encodeURIComponent(env.GOOGLE_SPREADSHEET_ID.trim());
  const sheetTitle = await resolveSheetTitle(spreadsheetId, accessToken, env.GOOGLE_SHEET_NAME);
  const encodedTitle = encodeURIComponent(sheetTitle);

  // Pastikan baris header ada pada baris 1
  const headerCheckRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedTitle}!A1:A1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!headerCheckRes.ok) {
    throw new Error('Gagal membaca Google Sheet.');
  }
  const headerCheck = await headerCheckRes.json();
  if (!headerCheck.values || headerCheck.values.length === 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedTitle}!A1:AD1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ values: [SHEET_HEADERS] })
      }
    );
  }

  const row = [
    lead.timestampWib,
    lead.referenceId,
    lead.fullName,
    lead.phone,
    lead.email,
    lead.city,
    lead.intent,
    lead.unitName,
    lead.colorCode,
    lead.colorName,
    lead.colorTier,
    lead.otrPriceIdr,
    lead.paymentType,
    lead.dpPercent,
    lead.dpAmountIdr,
    lead.tenorMonths,
    lead.annualFlatRate,
    lead.estimatedMonthlyIdr,
    lead.notes,
    lead.attr.gclid,
    lead.attr.gbraid,
    lead.attr.wbraid,
    lead.attr.utm_source,
    lead.attr.utm_medium,
    lead.attr.utm_campaign,
    lead.attr.utm_term,
    lead.attr.utm_content,
    lead.attr.landing_page,
    lead.attr.referrer,
    'BARU'
  ];

  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedTitle}!A:AD:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ values: [row] })
    }
  );

  if (!appendRes.ok) {
    throw new Error('Gagal menambahkan baris ke Google Sheets.');
  }
}

async function resolveSheetTitle(spreadsheetId, accessToken, preferredTitle) {
  if (preferredTitle && preferredTitle.trim()) {
    return preferredTitle.trim();
  }
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties.title`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (metaRes.ok) {
    const meta = await metaRes.json();
    const firstTitle = meta?.sheets?.[0]?.properties?.title;
    if (firstTitle) return firstTitle;
  }
  return 'Sheet1';
}

async function getGoogleAccessToken(serviceAccountEmail, privateKeyPem, scope) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccountEmail.trim(),
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600
  };

  const signingInput = `${base64UrlEncodeJson(header)}.${base64UrlEncodeJson(payload)}`;
  const key = await importPkcs8PrivateKey(privateKeyPem);
  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const jwt = `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signatureBuffer))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  if (!tokenRes.ok) {
    throw new Error('OAuth2 token exchange Google gagal.');
  }

  const tokenData = await tokenRes.json();
  return tokenData.access_token;
}

async function importPkcs8PrivateKey(pemString) {
  const normalizedPem = pemString
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');

  const binaryStr = atob(normalizedPem);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i += 1) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  return crypto.subtle.importKey(
    'pkcs8',
    bytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

function base64UrlEncodeJson(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  return base64UrlEncodeBytes(bytes);
}

function base64UrlEncodeBytes(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/* ===========================
   Notifikasi Email ke Gmail
   =========================== */

async function sendGmailNotification(env, lead) {
  const subject = `[Penawaran Masuk Jeep Palembang] ${lead.unitName} - ${lead.fullName} (${lead.referenceId})`;
  const html = buildEmailHtml(lead);
  const recipient = (env.NOTIFY_EMAIL || DEFAULT_NOTIFY_EMAIL).trim();

  if (env.RESEND_API_KEY) {
    const fromAddr = (env.RESEND_FROM || 'Jeep Indomobil Palembang <onboarding@resend.dev>').trim();
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [recipient],
        reply_to: lead.email,
        subject,
        html
      })
    });
    if (!res.ok) {
      throw new Error('Gagal mengirim email via Resend.');
    }
    return;
  }

  if (env.BREVO_API_KEY) {
    const senderEmail = (env.BREVO_SENDER_EMAIL || recipient).trim();
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY.trim(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: 'Jeep Indomobil Palembang', email: senderEmail },
        to: [{ email: recipient }],
        replyTo: { email: lead.email, name: lead.fullName },
        subject,
        htmlContent: html
      })
    });
    if (!res.ok) {
      throw new Error('Gagal mengirim email via Brevo.');
    }
  }
}

function buildEmailHtml(lead) {
  return `
    <div style="font-family:Arial,sans-serif;max-width:620px;color:#111827;">
      <h2 style="margin-bottom:4px;">Penawaran Masuk &mdash; Indomobil Stellantis Jeep Palembang</h2>
      <p style="margin-top:0;color:#4b5563;">No. Referensi: <strong>${escapeHtml(lead.referenceId)}</strong> &bull; ${escapeHtml(lead.timestampWib)} WIB</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;">
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Nama</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.fullName)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>WhatsApp</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">+${escapeHtml(lead.phone)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Email</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.email)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Domisili</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.city)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Kebutuhan</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.intent)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Unit &amp; Warna</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.unitName)} (${escapeHtml(lead.colorCode)} - ${escapeHtml(lead.colorName)})</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Harga OTR Palembang</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">Rp ${formatIDR(lead.otrPriceIdr)}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Simulasi</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.paymentType)} | DP ${lead.dpPercent}% (Rp ${formatIDR(lead.dpAmountIdr)}) | Tenor ${lead.tenorMonths} bln | Est. Rp ${formatIDR(lead.estimatedMonthlyIdr)}/bln</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Catatan</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(lead.notes || '-')}</td></tr>
        <tr><td style="padding:8px;border:1px solid #e5e7eb;"><strong>Atribusi Google Ads</strong></td><td style="padding:8px;border:1px solid #e5e7eb;">GCLID: ${escapeHtml(lead.attr.gclid || '-')} | Campaign: ${escapeHtml(lead.attr.utm_campaign || '-')} | Source: ${escapeHtml(lead.attr.utm_source || '-')}</td></tr>
      </table>
      <p style="font-size:12px;color:#6b7280;">Dikirim melalui Cloudflare Pages Function untuk PT Wahana Wirawan Palembang.</p>
    </div>
  `;
}

async function verifyTurnstile(secret, token, ip) {
  if (!token) return false;
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ secret, response: String(token), remoteip: ip })
  });
  if (!res.ok) return false;
  const data = await res.json();
  return Boolean(data.success);
}

/* ===========================
   Helpers & Sanitasi
   =========================== */

function sanitizeCell(value, maxLen = 200) {
  let s = String(value || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (/^08\d{7,12}$/.test(digits)) return '62' + digits.slice(1);
  if (/^\+628\d{7,12}$/.test(digits)) return digits.slice(1);
  if (/^628\d{7,12}$/.test(digits)) return digits;
  return '';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

function clampNumber(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatIDR(num) {
  return Math.round(Number(num) || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatWibTimestamp(date) {
  const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
  const d = new Date(wibMs);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
