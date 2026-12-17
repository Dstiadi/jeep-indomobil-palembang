/**
 * Modul Keamanan Input, Anti-Spam, dan Sanitasi.
 */

const LAST_SUBMIT_KEY = 'jeep_plg_last_submit_ts';
const COOLDOWN_MS = 30000;

/**
 * Membersihkan karakter kontrol dan menetralkan awalan formula spreadsheet (=, +, -, @, tab, cr).
 */
export function sanitizeText(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  let cleaned = value
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

  if (/^[=+\-@\t\r]/.test(cleaned)) {
    cleaned = "'" + cleaned;
  }
  return cleaned;
}

export function normalizeIndonesianPhone(raw) {
  const digits = String(raw || '').replace(/[^\d+]/g, '');
  if (/^08\d{7,12}$/.test(digits)) {
    return '62' + digits.slice(1);
  }
  if (/^\+628\d{7,12}$/.test(digits)) {
    return digits.slice(1);
  }
  if (/^628\d{7,12}$/.test(digits)) {
    return digits;
  }
  return '';
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim());
}

export function checkSubmissionRateLimit() {
  try {
    const prev = Number(sessionStorage.getItem(LAST_SUBMIT_KEY) || '0');
    const now = Date.now();
    if (prev && now - prev < COOLDOWN_MS) {
      const waitSec = Math.ceil((COOLDOWN_MS - (now - prev)) / 1000);
      return { allowed: false, waitSec };
    }
    return { allowed: true, waitSec: 0 };
  } catch {
    return { allowed: true, waitSec: 0 };
  }
}

export function markSubmissionTime() {
  try {
    sessionStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
  } catch {
    // Abaikan jika storage dinonaktifkan oleh browser
  }
}

export function generateReferenceId() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const randBytes = new Uint16Array(2);
  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
    window.crypto.getRandomValues(randBytes);
  } else {
    randBytes[0] = Math.floor(Math.random() * 65535);
    randBytes[1] = Math.floor(Math.random() * 65535);
  }
  const code = ((randBytes[0] + randBytes[1]) % 9000 + 1000).toString();
  return `JEP-PLG-${y}${m}${d}-${code}`;
}

export function validateOfferFields({ fullName, phone, email, privacyAccepted, honeypot, formOpenedAt }) {
  const errors = {};

  if (honeypot && honeypot.trim().length > 0) {
    errors.bot = 'Permintaan tidak valid.';
    return errors;
  }

  if (Date.now() - formOpenedAt < 2500) {
    errors.bot = 'Mohon lengkapi formulir secara normal sebelum mengirim.';
    return errors;
  }

  const cleanName = sanitizeText(fullName, 80);
  if (cleanName.length < 2) {
    errors.fullName = 'Nama lengkap minimal 2 karakter.';
  }

  const normalizedPhone = normalizeIndonesianPhone(phone);
  if (!normalizedPhone) {
    errors.phone = 'Masukkan nomor WhatsApp Indonesia yang valid (contoh: 0812xxxxxxxx).';
  }

  if (!isValidEmail(email)) {
    errors.email = 'Masukkan alamat email aktif yang valid.';
  }

  if (!privacyAccepted) {
    errors.privacy = 'Anda harus menyetujui Kebijakan Privasi sebelum mengirim penawaran.';
  }

  return errors;
}
