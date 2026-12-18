import { SITE_CONFIG } from './config.js';
import { JEEP_MODELS, JEEP_COLORS, HERO_SPOTLIGHTS } from './catalog.js';
import {
  sanitizeText,
  normalizeIndonesianPhone,
  checkSubmissionRateLimit,
  markSubmissionTime,
  generateReferenceId,
  validateOfferFields
} from './security.js';
import {
  captureAdsAttribution,
  getAdsAttribution,
  initAnalyticsAndConsent,
  saveAndApplyConsent,
  setEnhancedConversionUserData,
  trackEvent,
  trackAdsConversion
} from './analytics.js';

const THEME_STORAGE_KEY = 'jeep_plg_theme';
const formOpenedAt = Date.now();

const simState = {
  unitId: 'wrangler-4d',
  colorCode: 'PW7',
  paymentType: 'kredit',
  dpPercent: 30,
  tenorMonths: 36,
  annualFlatRate: 4.5
};

function formatIDR(amount) {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

function getSelectedModel() {
  return JEEP_MODELS[simState.unitId] || JEEP_MODELS['wrangler-4d'];
}

function getSelectedColor() {
  return JEEP_COLORS.find((c) => c.code === simState.colorCode) || JEEP_COLORS[0];
}

function computeSimulation() {
  const model = getSelectedModel();
  const color = getSelectedColor();
  const otr = color.tier === 'bw' ? model.priceBW : model.priceOther;

  if (simState.paymentType === 'cash') {
    return {
      model,
      color,
      otr,
      dpAmount: otr,
      principal: 0,
      monthlyInstallment: 0,
      isCash: true
    };
  }

  const dpAmount = Math.round((otr * simState.dpPercent) / 100);
  const principal = Math.max(0, otr - dpAmount);
  const years = simState.tenorMonths / 12;
  const totalInterest = principal * (simState.annualFlatRate / 100) * years;
  const monthlyInstallment = Math.round((principal + totalInterest) / simState.tenorMonths);

  return {
    model,
    color,
    otr,
    dpAmount,
    principal,
    monthlyInstallment,
    isCash: false
  };
}

function updateSimulationUI() {
  const calc = computeSimulation();

  document.getElementById('sim-dp-percent-label').textContent = `${simState.dpPercent}%`;
  document.getElementById('sim-dp-amount-label').textContent = formatIDR(calc.dpAmount);
  document.getElementById('res-otr').textContent = formatIDR(calc.otr);

  const dpBlock = document.getElementById('sim-dp-block');
  const tenorGroup = document.getElementById('sim-tenor-group');
  const dpRow = document.getElementById('res-dp-row');
  const principalRow = document.getElementById('res-principal-row');
  const installmentLabel = document.getElementById('res-installment-label');
  const installmentValue = document.getElementById('res-installment');

  if (calc.isCash) {
    dpBlock.hidden = true;
    tenorGroup.hidden = true;
    dpRow.hidden = true;
    principalRow.hidden = true;
    installmentLabel.textContent = 'Total Pembayaran Cash OTR';
    installmentValue.textContent = formatIDR(calc.otr);
  } else {
    dpBlock.hidden = false;
    tenorGroup.hidden = false;
    dpRow.hidden = false;
    principalRow.hidden = false;
    document.getElementById('res-dp').textContent = formatIDR(calc.dpAmount);
    document.getElementById('res-principal').textContent = formatIDR(calc.principal);
    installmentLabel.textContent = `Estimasi Angsuran / Bulan (${simState.tenorMonths}x)`;
    installmentValue.textContent = formatIDR(calc.monthlyInstallment);
  }

  // Update ringkasan pada form penawaran secara aman (tanpa innerHTML)
  const pill = document.getElementById('offer-summary-pill');
  pill.replaceChildren();
  pill.append('Unit dipilih: ');
  const strongUnit = document.createElement('strong');
  strongUnit.textContent = calc.model.name;
  pill.append(strongUnit, ` • ${calc.color.code} - ${calc.color.name} • `);
  const spanScheme = document.createElement('span');
  spanScheme.textContent = calc.isCash
    ? 'Cash Keras'
    : `DP ${simState.dpPercent}% • Tenor ${simState.tenorMonths} Bln`;
  pill.append(spanScheme);
}

function getSavedTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'light' || val === 'dark' || val === 'auto' ? val : 'auto';
  } catch {
    return 'auto';
  }
}

function applyTheme(choice) {
  const root = document.documentElement;
  if (choice === 'light' || choice === 'dark') {
    root.setAttribute('data-theme', choice);
  } else {
    root.removeAttribute('data-theme');
  }

  const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
  const effectiveLight = choice === 'light' || (choice === 'auto' && prefersLight);
  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) {
    metaTheme.setAttribute('content', effectiveLight ? '#f4f6f9' : '#0b0d0f');
  }

  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    const active = btn.dataset.themeChoice === choice;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function initThemeController() {
  const saved = getSavedTheme();
  applyTheme(saved);

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onSystemChange = () => {
      if (getSavedTheme() === 'auto') {
        applyTheme('auto');
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onSystemChange);
    }
  }
}

function renderColorExplorerAndSelect() {
  const swatchGrid = document.getElementById('swatch-grid');
  const colorSelect = document.getElementById('sim-color');
  if (swatchGrid) swatchGrid.replaceChildren();
  colorSelect.replaceChildren();

  JEEP_COLORS.forEach((color) => {
    const opt = document.createElement('option');
    opt.value = color.code;
    opt.textContent = `${color.code} - ${color.name} (${color.tier === 'bw' ? 'Standard' : '+Rp 12 Jt'})`;
    colorSelect.appendChild(opt);

    if (swatchGrid) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-btn${color.code === simState.colorCode ? ' is-active' : ''}`;
      btn.dataset.colorCode = color.code;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(color.code === simState.colorCode));

      const dot = document.createElement('span');
      dot.className = `swatch-circle ${color.cssClass}`;

      const meta = document.createElement('span');
      meta.className = 'swatch-meta';
      const title = document.createElement('strong');
      title.textContent = `${color.code} - ${color.name}`;
      const sub = document.createElement('span');
      sub.textContent = color.tier === 'bw' ? 'Black & White' : 'Other Color (+12 Jt)';

      meta.append(title, sub);
      btn.append(dot, meta);
      swatchGrid.appendChild(btn);
    }
  });

  syncColorReadout();
}

function syncColorReadout() {
  const color = getSelectedColor();
  const dotPreview = document.getElementById('color-dot-preview');
  if (dotPreview) {
    dotPreview.className = `color-dot-preview ${color.cssClass}`;
  }
  const nameLabel = document.getElementById('color-name-label');
  if (nameLabel) nameLabel.textContent = `${color.code} - ${color.name}`;
  const tierLabel = document.getElementById('color-tier-label');
  if (tierLabel) tierLabel.textContent = `Kategori: ${color.tierLabel}`;

  document.getElementById('sim-color').value = color.code;
  document.querySelectorAll('.swatch-btn').forEach((btn) => {
    const active = btn.dataset.colorCode === color.code;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', String(active));
  });
}

function selectUnitAndScroll(unitId, focusForm = false) {
  if (JEEP_MODELS[unitId]) {
    simState.unitId = unitId;
    document.getElementById('sim-unit').value = unitId;
    updateSimulationUI();
  }
  const section = document.getElementById('simulasi-penawaran');
  section.scrollIntoView({ behavior: 'smooth' });
  if (focusForm) {
    setTimeout(() => {
      document.getElementById('lead-name').focus();
    }, 450);
  }
  trackEvent('select_item', { item_id: unitId, item_name: getSelectedModel().name });
}

function buildWhatsAppUrl(customMessage) {
  const cleanDigits = String(SITE_CONFIG.whatsappNumber || '').replace(/[^\d]/g, '');
  if (!cleanDigits || cleanDigits.includes('X')) {
    return '';
  }
  const text = encodeURIComponent(customMessage);
  return `https://wa.me/${cleanDigits}?text=${text}`;
}

function openWhatsAppConsult(source = 'cta', customText = '') {
  const calc = computeSimulation();
  const msg =
    customText ||
    `Halo ${SITE_CONFIG.salesHeadName} (${SITE_CONFIG.salesRole}), saya tertarik dengan unit ${calc.model.name} warna ${calc.color.code} - ${calc.color.name} (OTR ${formatIDR(calc.otr)}) di Jl. Demang Lebar Daun No. 24 Palembang. Mohon informasi penawaran resminya.`;

  trackEvent('contact_whatsapp', { source, model: calc.model.name });
  trackAdsConversion('whatsappClick', calc.otr);

  const url = buildWhatsAppUrl(msg);
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    selectUnitAndScroll(calc.model.id, true);
    showFeedback(
      'is-success',
      `Silakan lengkapi formulir penawaran di atas agar langsung diproses oleh ${SITE_CONFIG.salesHeadName} (${SITE_CONFIG.phoneDisplay}).`
    );
  }
}

function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

function showFeedback(typeClass, message, referenceId = '', waSummary = '') {
  const box = document.getElementById('form-feedback');
  box.className = `form-feedback ${typeClass}`;
  box.replaceChildren();

  const p = document.createElement('p');
  p.textContent = message;
  box.appendChild(p);

  if (referenceId) {
    const refP = document.createElement('p');
    const strong = document.createElement('strong');
    strong.textContent = `Nomor Referensi Penawaran: ${referenceId}`;
    refP.appendChild(strong);
    box.appendChild(refP);
  }

  const waUrl = waSummary ? buildWhatsAppUrl(waSummary) : '';
  if (waUrl) {
    const actions = document.createElement('div');
    actions.className = 'feedback-actions';
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className = 'btn btn-sm btn-gold';
    link.textContent = 'Kirim Salinan via WhatsApp Sales';
    actions.appendChild(link);
    box.appendChild(actions);
  }

  box.hidden = false;
}

function clearFieldErrors() {
  ['err-name', 'err-phone', 'err-email', 'err-privacy'].forEach((id) => {
    document.getElementById(id).textContent = '';
  });
}

async function handleOfferSubmit(event) {
  event.preventDefault();
  clearFieldErrors();
  document.getElementById('form-feedback').hidden = true;

  const rateCheck = checkSubmissionRateLimit();
  if (!rateCheck.allowed) {
    showFeedback('is-error', `Mohon tunggu ${rateCheck.waitSec} detik sebelum mengirim penawaran berikutnya.`);
    return;
  }

  const fullName = document.getElementById('lead-name').value;
  const phone = document.getElementById('lead-phone').value;
  const email = document.getElementById('lead-email').value;
  const city = document.getElementById('lead-city').value;
  const intent = document.getElementById('lead-intent').value;
  const notes = document.getElementById('lead-notes').value;
  const privacyAccepted = document.getElementById('lead-privacy').checked;
  const honeypot = document.getElementById('company_website').value;

  const errors = validateOfferFields({
    fullName,
    phone,
    email,
    privacyAccepted,
    honeypot,
    formOpenedAt
  });

  if (errors.bot) {
    showFeedback('is-error', errors.bot);
    return;
  }
  if (errors.fullName) document.getElementById('err-name').textContent = errors.fullName;
  if (errors.phone) document.getElementById('err-phone').textContent = errors.phone;
  if (errors.email) document.getElementById('err-email').textContent = errors.email;
  if (errors.privacy) document.getElementById('err-privacy').textContent = errors.privacy;

  if (Object.keys(errors).length > 0) {
    showFeedback('is-error', 'Mohon periksa kembali kolom yang bertanda merah.');
    return;
  }

  const calc = computeSimulation();
  const referenceId = generateReferenceId();
  const attribution = getAdsAttribution();
  const cleanPhone = normalizeIndonesianPhone(phone);

  const payload = {
    referenceId,
    submittedAt: new Date().toISOString(),
    dealer: SITE_CONFIG.companyLegalName,
    unitId: calc.model.id,
    unitName: calc.model.name,
    colorCode: calc.color.code,
    colorName: calc.color.name,
    colorTier: calc.color.tierLabel,
    otrPriceIdr: calc.otr,
    paymentType: simState.paymentType,
    dpPercent: calc.isCash ? 100 : simState.dpPercent,
    dpAmountIdr: calc.dpAmount,
    tenorMonths: calc.isCash ? 0 : simState.tenorMonths,
    annualFlatRate: calc.isCash ? 0 : simState.annualFlatRate,
    estimatedMonthlyIdr: calc.monthlyInstallment,
    fullName: sanitizeText(fullName, 80),
    phone: cleanPhone,
    email: sanitizeText(email, 100),
    city: sanitizeText(city || 'Palembang', 60),
    intent: sanitizeText(intent, 80),
    notes: sanitizeText(notes, 400),
    company_website: honeypot,
    attribution
  };

  const waSummary = [
    `Halo ${SITE_CONFIG.salesHeadName} (${SITE_CONFIG.dealerName}), saya baru saja mengirim penawaran resmi (${referenceId}).`,
    `Nama: ${payload.fullName}`,
    `Unit: ${payload.unitName} (${payload.colorCode} - ${payload.colorName})`,
    `OTR Palembang: ${formatIDR(payload.otrPriceIdr)}`,
    calc.isCash
      ? 'Metode: Cash Keras'
      : `Simulasi: DP ${payload.dpPercent}% (${formatIDR(payload.dpAmountIdr)}) • Tenor ${payload.tenorMonths} Bln • Est. ${formatIDR(payload.estimatedMonthlyIdr)}/bln`,
    `Kebutuhan: ${payload.intent}`
  ].join('\n');

  const submitBtn = document.getElementById('btn-submit-offer');
  const originalLabel = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = 'Mengirim Penawaran...';

  try {
    const endpoint = String(SITE_CONFIG.offerApiEndpoint || '/api/submit-offer').trim();
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (response.status === 404 || response.status === 405) {
      markSubmissionTime();
      setEnhancedConversionUserData(payload.email, cleanPhone);
      trackEvent('generate_lead_preview', {
        currency: 'IDR',
        value: calc.otr,
        item_name: calc.model.name,
        transaction_id: referenceId
      });
      showFeedback(
        'is-success',
        `Simulasi penawaran siap (${referenceId}). Pada pratinjau statis GitHub Pages, silakan lanjutkan pengiriman data penawaran ini melalui tombol WhatsApp ${SITE_CONFIG.salesHeadName} di bawah (atau aktifkan backend di Cloudflare Pages saat live).`,
        referenceId,
        waSummary
      );
      return;
    }

    const result = await response.json().catch(() => null);

    if (response.status === 503 && result?.status === 'unconfigured') {
      markSubmissionTime();
      setEnhancedConversionUserData(payload.email, cleanPhone);
      trackEvent('generate_lead_preview', {
        currency: 'IDR',
        value: calc.otr,
        item_name: calc.model.name,
        transaction_id: referenceId
      });
      showFeedback(
        'is-success',
        'Simulasi & data penawaran siap (Cloudflare Env Vars Google API belum diisi). Admin dapat melengkapi Environment Variables di Cloudflare Pages agar otomatis masuk ke Google Sheets & Gmail.',
        referenceId,
        waSummary
      );
      return;
    }

    if (!response.ok || !result || result.status !== 'ok') {
      throw new Error(result?.message || `HTTP ${response.status}`);
    }

    markSubmissionTime();
    setEnhancedConversionUserData(payload.email, cleanPhone);
    trackEvent('generate_lead', {
      currency: 'IDR',
      value: result.verifiedOtr || calc.otr,
      item_name: calc.model.name,
      transaction_id: referenceId
    });
    trackAdsConversion('submitOffer', result.verifiedOtr || calc.otr, referenceId);

    showFeedback(
      'is-success',
      'Terima kasih! Penawaran Anda berhasil dikirim ke server Cloudflare dan tercatat otomatis untuk tim Sales Jeep Indomobil Palembang.',
      referenceId,
      waSummary
    );
    document.getElementById('offer-form').reset();
    document.getElementById('lead-city').value = 'Palembang';
  } catch (err) {
    showFeedback(
      'is-error',
      `Pengiriman ke server penawaran belum dapat diproses (${err.message}). Anda tetap dapat mengirim salinan simulasi ini langsung via WhatsApp Sales.`,
      referenceId,
      waSummary
    );
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = originalLabel;
  }
}

function wireEvents() {
  // Mobile menu
  const navToggle = document.getElementById('nav-toggle');
  const primaryNav = document.getElementById('primary-nav');
  navToggle.addEventListener('click', () => {
    const isOpen = primaryNav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });

  primaryNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      primaryNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });

  // Hero spotlight switcher
  document.querySelectorAll('[data-hero-unit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.heroUnit;
      const item = HERO_SPOTLIGHTS[key];
      if (!item) return;

      document.querySelectorAll('[data-hero-unit]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });

      const heroImg = document.getElementById('hero-showcase-img');
      heroImg.src = item.image;
      heroImg.alt = item.alt;
      document.getElementById('spotlight-title').textContent = item.title;
      document.getElementById('spotlight-desc').textContent = item.desc;
      document.getElementById('spotlight-price-bw').textContent = formatIDR(item.priceBW);
      document.getElementById('spotlight-price-other').textContent = formatIDR(item.priceOther);
      document.getElementById('spotlight-cta').dataset.unit = item.unitId;
    });
  });

  // Lineup card buttons
  document.querySelectorAll('.js-select-unit').forEach((btn) => {
    btn.addEventListener('click', () => selectUnitAndScroll(btn.dataset.unit, false));
  });

  document.querySelectorAll('.js-offer-unit').forEach((btn) => {
    btn.addEventListener('click', () => selectUnitAndScroll(btn.dataset.unit, true));
  });

  // Theme switcher (Perangkat / Mode Siang / Mode Malam)
  document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choice = btn.dataset.themeChoice;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, choice);
      } catch {
        // Abaikan jika storage diblokir
      }
      applyTheme(choice);
    });
  });

  // Swatches (jika ada)
  const swatchGridEl = document.getElementById('swatch-grid');
  if (swatchGridEl) {
    swatchGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.swatch-btn');
      if (!btn) return;
      simState.colorCode = btn.dataset.colorCode;
      syncColorReadout();
      updateSimulationUI();
    });
  }

  // Simulator controls
  document.getElementById('sim-unit').addEventListener('change', (e) => {
    simState.unitId = e.target.value;
    updateSimulationUI();
    trackEvent('calculate_simulation', { unit: simState.unitId });
  });

  document.getElementById('sim-color').addEventListener('change', (e) => {
    simState.colorCode = e.target.value;
    syncColorReadout();
    updateSimulationUI();
  });

  document.getElementById('sim-payment-type').addEventListener('change', (e) => {
    simState.paymentType = e.target.value;
    updateSimulationUI();
  });

  document.getElementById('sim-tenor').addEventListener('change', (e) => {
    simState.tenorMonths = Number(e.target.value) || 36;
    updateSimulationUI();
  });

  const dpRange = document.getElementById('sim-dp-range');
  const syncDpPresets = (val) => {
    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.classList.toggle('is-active', Number(btn.dataset.dp) === val);
    });
  };

  dpRange.addEventListener('input', (e) => {
    simState.dpPercent = Number(e.target.value);
    syncDpPresets(simState.dpPercent);
    updateSimulationUI();
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dp = Number(btn.dataset.dp);
      simState.dpPercent = dp;
      dpRange.value = String(dp);
      syncDpPresets(dp);
      updateSimulationUI();
    });
  });

  document.getElementById('sim-rate').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    if (!Number.isNaN(val) && val >= 1 && val <= 20) {
      simState.annualFlatRate = val;
      updateSimulationUI();
    }
  });

  // Gallery filter & lightbox
  document.querySelectorAll('[data-gallery-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.galleryFilter;
      document.querySelectorAll('[data-gallery-filter]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('.gallery-item').forEach((item) => {
        item.hidden = filter !== 'all' && item.dataset.category !== filter;
      });
    });
  });

  document.getElementById('gallery-grid').addEventListener('click', (e) => {
    const figure = e.target.closest('.gallery-item');
    if (!figure) return;
    const img = figure.querySelector('img');
    const caption = figure.querySelector('figcaption');
    document.getElementById('lightbox-img').src = img.src;
    document.getElementById('lightbox-img').alt = img.alt;
    document.getElementById('lightbox-caption').textContent = caption ? caption.textContent : img.alt;
    openModal('lightbox-modal');
  });

  document.getElementById('btn-open-brochure').addEventListener('click', () => {
    document.getElementById('lightbox-img').src = './assets/images/brosur-jeep-palembang.jpg';
    document.getElementById('lightbox-img').alt = 'Brosur Resmi Jeep Indomobil Palembang';
    document.getElementById('lightbox-caption').textContent = 'Brosur Resmi PT Wahana Wirawan Palembang — Jl. Demang Lebar Daun No. 24';
    openModal('lightbox-modal');
    trackEvent('view_brochure');
    trackAdsConversion('brochureView');
  });

  // Privacy modal & Consent banner
  ['btn-open-privacy', 'btn-footer-privacy'].forEach((id) => {
    document.getElementById(id).addEventListener('click', () => openModal('privacy-modal'));
  });

  document.getElementById('btn-footer-consent').addEventListener('click', () => {
    document.getElementById('consent-banner').hidden = false;
  });

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal('lightbox-modal');
      closeModal('privacy-modal');
    }
  });

  document.getElementById('btn-consent-accept').addEventListener('click', () => {
    saveAndApplyConsent('granted');
    document.getElementById('consent-banner').hidden = true;
  });

  document.getElementById('btn-consent-essential').addEventListener('click', () => {
    saveAndApplyConsent('essential');
    document.getElementById('consent-banner').hidden = true;
  });

  // WhatsApp & Telephone buttons
  document.querySelectorAll('.js-whatsapp-cta').forEach((btn) => {
    btn.addEventListener('click', () => openWhatsAppConsult(btn.dataset.source || 'cta'));
  });

  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    link.addEventListener('click', () => {
      trackEvent('contact_phone', { phone: SITE_CONFIG.phoneDisplay });
      trackAdsConversion('phoneClick');
    });
  });

  // Offer form submit
  document.getElementById('offer-form').addEventListener('submit', handleOfferSubmit);
}

function init() {
  initThemeController();
  captureAdsAttribution();
  const savedConsent = initAnalyticsAndConsent();
  if (!savedConsent) {
    document.getElementById('consent-banner').hidden = false;
  }
  renderColorExplorerAndSelect();
  updateSimulationUI();
  wireEvents();
}

document.addEventListener('DOMContentLoaded', init);
