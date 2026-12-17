# Indomobil Stellantis — Website Resmi Jeep Indomobil Palembang (Cloudflare Pages + GitHub)

Website penjualan resmi **Jeep Indomobil Palembang — PT. Wahana Wirawan Palembang (Indomobil Group / Stellantis Brand House)** di **Jl. Demang Lebar Daun No. 24 (Depan RS. Siti Khodijah), Palembang**, dirancang untuk **Cloudflare Pages** yang terhubung langsung ke **repository GitHub**, **tanpa menggunakan Google Apps Script**.

- **Kontak Sales Head Resmi:** Feby Fiona (`0821-8399-1720` / `wa.me/6282183991720` / `sales@stellantispalembang.id`)
- **Leasing Rekanan:** IMFI / Indomobil Finance • BCA Finance • Mandiri Tunas Finance
- **Rekening Resmi Perusahaan:** BCA `021-168-7788` & Mandiri `124-000-602-6216` a.n. PT Wahana Wirawan Palembang

## Arsitektur Sistem
- **Frontend Statis:** `index.html`, `css/styles.css`, `js/*.js`, dan aset foto/video showroom di `assets/`.
- **Backend Serverless (Cloudflare Pages Functions):**
  - `functions/api/submit-offer.js` (`POST /api/submit-offer`): memvalidasi input, menghitung ulang OTR resmi di server, menandatangani token OAuth2 JWT untuk **Google Sheets API v4** menggunakan Web Crypto API, serta mengirim notifikasi email ke **Gmail** melalui Resend atau Brevo API.
  - `functions/api/health.js` (`GET /api/health`): memeriksa status kesiapan integrasi Cloudflare Environment Variables tanpa mengekspos rahasia.
- **HTTP Security Headers:** `_headers` untuk enforcing `Content-Security-Policy`, `X-Frame-Options: DENY`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`, dan caching aset statis.

---

## Uji Coba Lokal Sebelum Deploy Hosting

Anda dapat melakukan pengujian lengkap di komputer Windows sebelum mengunggah ke GitHub dan Cloudflare Pages melalui dua cara:

### Cara A — Uji Lengkap Frontend + Cloudflare Pages Functions (`wrangler pages dev`) — *Direkomendasikan*
Cara ini menjalankan website statis **sekaligus** backend `/api/submit-offer` dan `/api/health` persis seperti di server Cloudflare Pages:
1. Pastikan **Node.js (v18+)** sudah terpasang (`node -v`).
2. Buka PowerShell di folder proyek (`C:\Users\asus\.gemini\antigravity\scratch\indomobil-stellantis-jeep-palembang`).
3. *(Opsional untuk menguji tulis ke Google Sheets & Email secara lokal)* Salin `.dev.vars.example` menjadi `.dev.vars` lalu isi `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SPREADSHEET_ID`, `NOTIFY_EMAIL`, dan `RESEND_API_KEY`/`BREVO_API_KEY`. File `.dev.vars` sudah masuk `.gitignore` agar tidak ikut ter-upload ke GitHub.
4. Jalankan emulator lokal Cloudflare Pages:
   ```powershell
   npx wrangler pages dev . --port 8788
   ```
5. Buka browser ke `http://127.0.0.1:8788` (atau uji dengan parameter Google Ads tiruan: `http://127.0.0.1:8788/?gclid=TEST_GCLID_001&utm_source=google&utm_medium=cpc&utm_campaign=jeep_palembang`).
6. Lakukan daftar cek berikut di browser:
   - **Health Check API:** Buka `http://127.0.0.1:8788/api/health` dan pastikan JSON merespons `status: "ok"`.
   - **Tampilan & Responsivitas:** Periksa tampilan Desktop dan Mobile (DevTools `F12` → Toggle Device Toolbar) serta pastikan seluruh foto & 4 video unit tampil tanpa *broken image*.
   - **Simulasi Kredit:** Ubah model (`Wrangler 4 Door`, `Wrangler 2 Door`, `Gladiator`), pilih warna `Black & White` vs `Other Color`, ubah slider DP & tenor, lalu pastikan harga OTR dan estimasi cicilan berubah akurat.
   - **Submit Penawaran:** Isi form dan klik **Kirim Penawaran Resmi Sekarang**. Jika `.dev.vars` belum diisi, sistem menampilkan status pratinjau + tombol salinan WhatsApp ke Feby Fiona (`0821-8399-1720`). Jika `.dev.vars` sudah diisi, pastikan baris baru masuk ke Google Sheets beserta `GCLID`/`UTM` dan email notifikasi masuk ke Gmail.
   - **Keamanan & Console Browser:** Buka DevTools → tab **Console** dan pastikan tidak ada error CSP (*Content Security Policy*) atau error JavaScript.

### Cara B — Uji Cepat Frontend Statis (`python -m http.server`)
Jika hanya ingin memeriksa UI, layout, galeri, video, dan simulasi kredit tanpa menjalankan backend `functions/`:
```powershell
python -m http.server 8080 --bind 127.0.0.1
```
Lalu buka `http://127.0.0.1:8080` di browser. *(Catatan: pada server Python statis, endpoint `/api/submit-offer` belum aktif sehingga submit form hanya bisa diuji penuh dengan Cara A `wrangler pages dev`).*

---

## Deploy Sementara ke Repository GitHub (Pratinjau Client) dengan Keamanan Informasi Terjaga

Jika Anda ingin memperlihatkan website ini terlebih dahulu ke client melalui **GitHub Pages** sebelum migrasi final ke Cloudflare Pages & Google Ads:

1. **Pastikan Tidak Ada File Rahasia sebelum Commit:**
   - Pastikan Anda **tidak** memasukkan file `.dev.vars`, Service Account JSON, API key email, maupun password ke folder proyek.
   - File [.gitignore](.gitignore) sudah memblokir `.dev.vars`, `.dev.vars.*`, `.wrangler/`, dan `node_modules/`.
   - Di [js/config.js](js/config.js), hanya ada informasi showroom publik (`Feby Fiona`, `0821-8399-1720`, `sales@stellantispalembang.id`, `Jl. Demang Lebar Daun No. 24`), tanpa kredensial privat apa pun.
2. **Buat Repository GitHub & Push Kode:**
   ```powershell
   cd "C:\Users\asus\.gemini\antigravity\scratch\indomobil-stellantis-jeep-palembang"
   git init
   git branch -M main
   git status
   ```
   *(Cek output `git status` — pastikan hanya file proyek yang aman dan **tidak ada** `.dev.vars` atau `.json` Service Account.)*
   ```powershell
   git add .
   git commit -m "Initial preview: Indomobil Stellantis Jeep Palembang"
   git remote add origin https://github.com/USERNAME_ANDA/NAMA_REPO.git
   git push -u origin main
   ```
3. **Aktifkan GitHub Pages untuk Pratinjau Client:**
   - Buka repository di GitHub → **Settings → Pages**.
   - Pada **Build and deployment → Source**, pilih **Deploy from a branch**.
   - Pilih Branch **`main`** dan folder **`/ (root)`**, lalu klik **Save**.
   - Tunggu ~1–2 menit hingga muncul URL pratinjau: `https://USERNAME_ANDA.github.io/NAMA_REPO/`.
4. **Catatan Keamanan & Perilaku Selama Pratinjau Sementara:**
   - **GitHub Pages hanya untuk pratinjau frontend:** Karena endpoint Cloudflare `/api/submit-offer` belum aktif di GitHub Pages, submit form di GitHub Pages otomatis berjalan dalam **Mode Pratinjau** (menghasilkan nomor referensi + tombol salin penawaran langsung ke WhatsApp Feby Fiona `0821-8399-1720`).
   - **Jangan indeks mesin pencari saat masih tahap pratinjau (opsional):** Jika belum ingin URL sementara GitHub muncul di Google Search sebelum domain resmi siap, ubah sementara `<meta name="robots" content="index, follow">` di `index.html` menjadi `<meta name="robots" content="noindex, nofollow">` selama pratinjau, lalu kembalikan ke `index, follow` saat siap iklan Google Ads.
   - **Hapus / Arsipkan GitHub Pages setelah live:** Setelah client menyetujui dan Anda men-deploy versi produksi ke **Cloudflare Pages** (dengan repo GitHub diubah menjadi **Private**), matikan GitHub Pages di **Settings → Pages** agar tidak ada duplikasi situs publik.

---

## Langkah-Langkah Rinci Hosting & Integrasi Cloudflare Pages (Produksi + Google Ads)

### Tahap 1 — Unggah Kode ke Repository GitHub
1. Buat repository baru di GitHub (disarankan **Private Repository** atau **Public Repository**), misalnya `jeep-indomobil-palembang`.
2. Edit file `js/config.js`:
   - Isi `whatsappNumber` dengan nomor WhatsApp Sales resmi (`628...` tanpa `+` atau spasi).
   - Isi `googleAdsId`, `ga4MeasurementId`, dan `conversions` jika akun Google Ads sudah tersedia.
   - **Jangan** menaruh private key atau API key rahasia di `js/config.js`.
3. Unggah seluruh isi folder proyek ini (`index.html`, `css/`, `js/`, `assets/`, `functions/`, `_headers`, `404.html`, `.nojekyll`, `robots.txt`, `sitemap.xml`) ke branch `main` GitHub.
   - *Catatan jika sebelumnya memakai GitHub Pages:* Anda tidak perlu mengaktifkan GitHub Pages Deployment karena **Cloudflare Pages** akan menarik source langsung dari GitHub dan melayani sekaligus frontend statis serta folder `functions/`.

---

### Tahap 2 — Hubungkan Repository GitHub ke Cloudflare Pages
1. Masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com) dan pilih akun Anda.
2. Di sidebar kiri, buka **Compute (Workers) → Workers & Pages** (atau **Workers & Pages**).
3. Klik **Create → Pages → Connect to Git**.
4. Otorisasi akun GitHub Anda, lalu pilih repository `jeep-indomobil-palembang`.
5. Pada halaman **Set up builds and deployments**, isi:
   - **Project name:** `jeep-indomobil-palembang` (akan menghasilkan domain `jeep-indomobil-palembang.pages.dev`)
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(kosongkan)*
   - **Build output directory:** `/` *(atau `.` / root)*
6. Klik **Save and Deploy**.
7. Cloudflare Pages otomatis membaca:
   - Seluruh halaman statis (`index.html`, `assets/`, `css/`, `js/`)
   - File `_headers` untuk HTTP Security Headers
   - Folder `functions/` untuk endpoint `/api/submit-offer` dan `/api/health`.

---

### Tahap 3 — Hubungkan ke Akun Google (Google Sheets API v4 — Tanpa Apps Script)
Agar penawaran masuk otomatis tersimpan ke Google Sheets di Akun Google Anda:

1. **Buat Google Sheet Tujuan:**
   - Buka [Google Sheets](https://sheets.google.com) dengan Akun Google Anda.
   - Buat spreadsheet baru, beri nama misalnya `Penawaran Masuk Jeep Palembang`.
   - Salin **Spreadsheet ID** dari URL browser:
     `https://docs.google.com/spreadsheets/d/`**`1AbCdEfGhIjKlMnOpQrStUvWxYz`**`/edit`
2. **Aktifkan Google Sheets API di Google Cloud Console:**
   - Buka [Google Cloud Console](https://console.cloud.google.com) menggunakan Akun Google Anda.
   - Buat Project baru (mis. `jeep-palembang-leads`).
   - Buka **APIs & Services → Library**, cari **Google Sheets API**, lalu klik **Enable**.
3. **Buat Service Account & Kunci JSON:**
   - Buka **IAM & Admin → Service Accounts → Create Service Account**.
   - Beri nama misalnya `cf-pages-sheets-writer`, klik **Create and Continue → Done**.
   - Klik Service Account yang baru dibuat, buka tab **Keys → Add Key → Create new key → JSON**.
   - File `.json` akan terunduh ke komputer Anda. Buka file tersebut dan catat 2 nilai:
     - `client_email` (contoh: `cf-pages-sheets-writer@jeep-palembang-leads.iam.gserviceaccount.com`)
     - `private_key` (teks panjang diawali `-----BEGIN PRIVATE KEY-----...`)
   - **JANGAN** unggah file JSON ini ke GitHub!
4. **Bagikan Google Sheet ke Service Account:**
   - Kembali ke Google Sheet `Penawaran Masuk Jeep Palembang`.
   - Klik tombol **Share** di kanan atas, tempel alamat `client_email` Service Account tadi, beri peran **Editor**, lalu klik **Send** (hapus centang *Notify people* jika diminta).

---

### Tahap 4 — Aktifkan Notifikasi Email Masuk ke Gmail Anda
Agar setiap penawaran baru langsung mengirim email ke inbox Gmail Anda dari Cloudflare Pages Function (tanpa Apps Script):

- **Opsi A — Resend (Direkomendasikan, gratis hingga 3.000 email/bulan):**
  1. Daftar di [Resend](https://resend.com) lalu buat **API Key** (`re_...`).
  2. Jika sudah memiliki domain sendiri (mis. `jeeppalembang.id`), verifikasi domain di Resend dan set `RESEND_FROM` (mis. `Jeep Palembang <noreply@jeeppalembang.id>`).
- **Opsi B — Brevo (Alternatif gratis 300 email/hari tanpa wajib domain kustom):**
  1. Daftar di [Brevo](https://www.brevo.com), buka **SMTP & API → API Keys → Generate a new API key**.
  2. Gunakan `BREVO_API_KEY` dan `BREVO_SENDER_EMAIL`.

---

### Tahap 5 — Masukkan Encrypted Secrets di Cloudflare Pages
1. Di Dashboard Cloudflare Pages, buka proyek **`jeep-indomobil-palembang`**.
2. Masuk ke **Settings → Variables and Secrets** (untuk environment **Production** dan **Preview**).
3. Tambahkan variabel berikut sebagai **Secret (Encrypt)**:

| Nama Variabel | Wajib? | Isi Nilai |
|---|---|---|
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Wajib (Sheets) | `client_email` dari file JSON Service Account |
| `GOOGLE_PRIVATE_KEY` | Wajib (Sheets) | `private_key` lengkap dari file JSON |
| `GOOGLE_SPREADSHEET_ID` | Wajib (Sheets) | ID Spreadsheet Google Anda |
| `GOOGLE_SHEET_NAME` | Opsional | Nama tab sheet (kosongkan agar otomatis pakai tab pertama) |
| `NOTIFY_EMAIL` | Wajib (Email) | Alamat Gmail penerima notifikasi penawaran masuk |
| `RESEND_API_KEY` | Salah satu Email | API Key Resend (`re_...`) |
| `RESEND_FROM` | Opsional | Email pengirim terverifikasi Resend |
| `BREVO_API_KEY` | Alternatif Email | API Key Brevo jika memakai Brevo |
| `BREVO_SENDER_EMAIL` | Opsional | Email pengirim terverifikasi Brevo |
| `ALLOWED_ORIGIN` | Disarankan | Domain resmi situs, mis. `https://jeep-indomobil-palembang.pages.dev,https://domainanda.com` |

4. Setelah menyimpan variables, buka tab **Deployments → Retry deployment** pada deployment terbaru agar Secrets aktif.
5. Uji endpoint kesehatan di browser: `https://domain-anda.pages.dev/api/health` — pastikan `googleSheetsApi: true` dan `emailNotification: true`.

---

### Tahap 6 — Konfigurasi Google Ads & Custom Domain
1. **Custom Domain (Opsional namun direkomendasikan untuk Google Ads):**
   - Di Cloudflare Pages → **Custom domains → Set up a custom domain**, tambahkan domain Anda (mis. `jeepindomobilpalembang.com`).
   - Pastikan di Cloudflare **SSL/TLS** mode disetel ke **Full (strict)** dan **Always Use HTTPS** aktif.
2. **Google Ads Tracking:**
   - Isi `googleAdsId`, `ga4MeasurementId`, dan `conversions` di `js/config.js`, lalu push ke `main` (Cloudflare otomatis deploy ulang dalam ~30 detik).
   - Parameter `gclid`, `gbraid`, `wbraid`, dan `utm_*` otomatis ikut tersimpan ke Google Sheets untuk kebutuhan **Offline Conversion Import** di Google Ads.
3. **Verifikasi Keamanan Tambahan (Cloudflare Dashboard):**
   - Aktifkan **Security → Bots → Bot Fight Mode**.
   - Jika ingin proteksi anti-bot tambahan di formulir, buat widget **Turnstile** di Cloudflare Dashboard dan tambahkan `TURNSTILE_SECRET_KEY` di Environment Variables.
