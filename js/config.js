/**
 * Konfigurasi Publik Website Indomobil Stellantis — Jeep Indomobil Palembang.
 * Dihosting di Cloudflare Pages (atau pratinjau sementara di GitHub Pages).
 *
 * PENTING (Keamanan Repository Publik):
 * - File ini dapat terlihat di repository GitHub.
 * - JANGAN PERNAH menaruh Google Private Key, Service Account JSON, API Key Email,
 *   token rahasia, atau data pribadi internal di file ini.
 * - ID publik Google Ads (AW-...), GA4 (G-...), dan GTM (GTM-...) memang dirancang
 *   bersifat publik untuk pelacakan browser.
 */
export const SITE_CONFIG = {
  dealerName: 'Indomobil Stellantis — Jeep Palembang',
  brandHouseName: 'Stellantis Brand House Palembang',
  companyLegalName: 'PT. Wahana Wirawan Palembang (Indomobil Group)',
  address: 'Jl. Demang Lebar Daun No. 24 (Depan RS. Siti Khodijah), Palembang, Sumatera Selatan',

  // Kontak Sales Resmi (sama dengan citroenjeepleapmotorpalembang.com)
  salesHeadName: 'Feby Fiona',
  salesRole: 'Sales Head — Indomobil Stellantis Palembang',
  phoneDisplay: '0821-8399-1720',
  phoneHref: '+6282183991720',
  whatsappNumber: '6282183991720',
  salesEmail: 'sales@stellantispalembang.id',

  // Endpoint Cloudflare Pages Function (otomatis fallback ke Mode Pratinjau saat dibuka di GitHub Pages).
  offerApiEndpoint: '/api/submit-offer',

  // Konfigurasi Google Ads, GA4 & Google Tag Manager (isi saat kampanye Google Ads siap dijalankan).
  gtmId: '', // Opsional, contoh: 'GTM-XXXXXXX'
  googleAdsId: '', // Contoh: 'AW-1234567890'
  ga4MeasurementId: '', // Contoh: 'G-XXXXXXXXXX'
  enhancedConversions: false, // Ubah ke true jika Enhanced Conversions sudah diaktifkan di akun Google Ads

  // Label konversi Google Ads ('AW-XXXXXXXXXX/LabelKonversi').
  conversions: {
    submitOffer: '',
    whatsappClick: '',
    phoneClick: '',
    brochureView: ''
  }
};
