import { SITE_CONFIG } from './config.js';
import { sanitizeText } from './security.js';

const CONSENT_STORAGE_KEY = 'jeep_plg_consent_v2';
const ATTRIBUTION_STORAGE_KEY = 'jeep_plg_ads_attribution';

let gtagLoaded = false;
let gtmLoaded = false;

function ensureDataLayer() {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments);
    };
  }
}

export function captureAdsAttribution() {
  const params = new URLSearchParams(window.location.search);
  const keys = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  const incoming = {};
  let hasIncoming = false;

  keys.forEach((key) => {
    const val = params.get(key);
    if (val) {
      incoming[key] = sanitizeText(val, 120);
      hasIncoming = true;
    }
  });

  try {
    const existingRaw = sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    const merged = {
      ...existing,
      ...(hasIncoming ? incoming : {}),
      landing_page: existing.landing_page || sanitizeText(window.location.pathname + window.location.search, 200),
      referrer: existing.referrer || sanitizeText(document.referrer || 'direct', 200)
    };
    sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return {
      ...incoming,
      landing_page: sanitizeText(window.location.pathname, 200),
      referrer: sanitizeText(document.referrer || 'direct', 200)
    };
  }
}

export function getAdsAttribution() {
  try {
    const raw = sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    return raw ? JSON.parse(raw) : captureAdsAttribution();
  } catch {
    return {};
  }
}

function isValidTagId(id) {
  return typeof id === 'string' && /^(AW|G|GT)-[A-Z0-9]{6,}$/i.test(id.trim());
}

function isValidGtmId(id) {
  return typeof id === 'string' && /^GTM-[A-Z0-9]{5,}$/i.test(id.trim());
}

export function initAnalyticsAndConsent() {
  ensureDataLayer();

  // Default Google Consent Mode v2: denied sampai pengunjung memilih setuju
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    wait_for_update: 500
  });

  const savedConsent = getSavedConsent();
  if (savedConsent) {
    applyConsent(savedConsent);
  }

  // Muat Google Tag Manager jika gtmId diisi
  if (isValidGtmId(SITE_CONFIG.gtmId) && !gtmLoaded) {
    gtmLoaded = true;
    const gtmId = SITE_CONFIG.gtmId.trim();
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    const gtmScript = document.createElement('script');
    gtmScript.async = true;
    gtmScript.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`;
    document.head.appendChild(gtmScript);
  }

  // Muat Google Tag (gtag.js) jika googleAdsId atau ga4MeasurementId diisi
  const primaryId = isValidTagId(SITE_CONFIG.googleAdsId)
    ? SITE_CONFIG.googleAdsId.trim()
    : isValidTagId(SITE_CONFIG.ga4MeasurementId)
      ? SITE_CONFIG.ga4MeasurementId.trim()
      : '';

  if (primaryId && !gtagLoaded) {
    gtagLoaded = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`;
    document.head.appendChild(script);

    window.gtag('js', new Date());
    if (isValidTagId(SITE_CONFIG.googleAdsId)) {
      window.gtag('config', SITE_CONFIG.googleAdsId.trim(), {
        allow_enhanced_conversions: Boolean(SITE_CONFIG.enhancedConversions)
      });
    }
    if (isValidTagId(SITE_CONFIG.ga4MeasurementId)) {
      window.gtag('config', SITE_CONFIG.ga4MeasurementId.trim(), { anonymize_ip: true });
    }
  }

  return savedConsent;
}

export function getSavedConsent() {
  try {
    const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
    return raw === 'granted' || raw === 'essential' ? raw : null;
  } catch {
    return null;
  }
}

export function saveAndApplyConsent(choice) {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Abaikan jika storage diblokir
  }
  applyConsent(choice);
}

function applyConsent(choice) {
  ensureDataLayer();
  if (choice === 'granted') {
    window.gtag('consent', 'update', {
      ad_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
      analytics_storage: 'granted'
    });
  } else {
    window.gtag('consent', 'update', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied'
    });
  }
}

/**
 * Mengirim data Enhanced Conversions (email & nomor HP E.164) ke Google Tag
 * hanya jika fitur diaktifkan dan pengunjung telah menyetujui ad_user_data.
 */
export function setEnhancedConversionUserData(email, phoneDigits62) {
  if (!SITE_CONFIG.enhancedConversions || getSavedConsent() !== 'granted') return;
  if (typeof window.gtag !== 'function') return;

  const userData = {};
  if (email && email.includes('@')) {
    userData.email = email.trim().toLowerCase();
  }
  if (phoneDigits62 && /^628\d{7,12}$/.test(phoneDigits62)) {
    userData.phone_number = `+${phoneDigits62}`;
  }

  if (Object.keys(userData).length > 0) {
    window.gtag('set', 'user_data', userData);
  }
}

export function trackEvent(eventName, params = {}) {
  ensureDataLayer();
  window.gtag('event', eventName, params);
}

export function trackAdsConversion(conversionKey, valueIdr = 0, transactionId = '') {
  ensureDataLayer();
  const sendTo = SITE_CONFIG.conversions[conversionKey];
  if (!sendTo || !sendTo.includes('/')) return;

  window.gtag('event', 'conversion', {
    send_to: sendTo,
    value: valueIdr,
    currency: 'IDR',
    transaction_id: transactionId
  });
}
