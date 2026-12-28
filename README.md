# LapanganKu — Backend REST API (`0189_LapanganKu_PWS`)

Backend REST API untuk sistem pemesanan lapangan olahraga (**LapanganKu** — Futsal & Badminton) yang dikembangkan untuk Proyek Akhir mata kuliah **Pengembangan Web Service (PWS) 2026**, Program Studi Teknologi Informasi, Universitas Muhammadiyah Yogyakarta.

* **Pengembang:** Bimo Fadhlurrahman (NIM: `20240140189`)
* **Repository GitHub:** https://github.com/BimoFr/0189_LapanganKu_PWS
* **Live API (Vercel):** https://0189-lapangan-ku-pws.vercel.app
* **Dokumentasi Swagger UI:** https://0189-lapangan-ku-pws.vercel.app/api-docs
* **OpenAPI Spec (JSON):** https://0189-lapangan-ku-pws.vercel.app/api-docs.json
* **Use Case Diagram & ERD (Google Docs):** [https://docs.google.com/document/d/1oUcmqKels6NcN1Qyodkx1lQuosDB2hBz/edit](https://docs.google.com/document/d/1oUcmqKels6NcN1Qyodkx1lQuosDB2hBz/edit#heading=h.ql27u1s3cjv2)
* **Acuan Spesifikasi:** Final SRS LapanganKu v0.1 (`REQ-1` s.d. `REQ-30`)

---

## 1. Teknologi & Arsitektur Backend

Backend dibangun menggunakan pola arsitektur modular berlapis (**Routes → Middleware → Controller → Model/ORM → Cloud Database & Storage**):

* **Runtime & Framework:** Node.js, Express.js v5
* **Database & ORM:** **PostgreSQL Cloud (Supabase)** + **Sequelize ORM** (`pg`, `pg-hstore`) dengan **7 entitas utama berelasi** (`users`, `refresh_tokens`, `lapangan`, `slot_jadwal`, `booking`, `pembayaran`, `ulasan`)
* **Autentikasi & Keamanan:**
  * Password hashing menggunakan `bcrypt`
  * JWT **Access Token** (15 menit) & **Refresh Token** (7 hari, disimpan dalam bentuk hash SHA-256 pada tabel `refresh_tokens` dan mendukung *revocation* saat logout)
  * Otorisasi berbasis peran (*Role-Based Access Control*): `admin` dan `pelanggan` melalui `authMiddleware` dan `roleMiddleware`
  * Validasi input, HTTP status code terstandar (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`), global `errorHandler`, dan `dotenv`
* **File Management (Cloud Storage):** `multer` (`memoryStorage`, validasi JPG/PNG maks. 2 MB) terintegrasi dengan **Supabase Storage** untuk penyimpanan permanen foto lapangan dan bukti transfer
* **Integritas Transaksi:** Transaksi basis data atomik (`BEGIN – COMMIT / ROLLBACK`) dan penguncian baris (`SELECT ... FOR UPDATE`) untuk mencegah *double booking*
* **Dokumentasi & Deployment:** **Swagger / OpenAPI 3.0.3** (`/api-docs`) dan **Vercel** (*serverless deployment*)

---

## 2. Struktur Proyek

```text
0189_LapanganKu_PWS/
├── api/
│   └── index.js                # Serverless entry point untuk Vercel
├── config/
│   ├── db.js                   # Konfigurasi Sequelize ORM + PostgreSQL Supabase (SSL)
│   └── supabase.js             # Klien Supabase Storage (upload & hapus file cloud)
├── controllers/
│   ├── authController.js       # Register, login, refresh token, logout
│   ├── lapanganController.js   # CRUDS lapangan + statistik rating + foto cloud
│   ├── slotController.js       # CRUDS slot jadwal + anti-overlap + cast TIME
│   ├── bookingController.js    # CRUDS booking + transaksi SELECT ... FOR UPDATE
│   ├── pembayaranController.js # CRUDS pembayaran + verifikasi admin + bukti cloud
│   └── ulasanController.js     # CRUDS ulasan + moderasi admin + hitung ulang AVG(rating)
├── docs/
│   └── swagger.js              # Spesifikasi OpenAPI 3.0.3 seluruh endpoint & skema
├── middlewares/
│   ├── authMiddleware.js       # Verifikasi JWT Bearer Token
│   ├── roleMiddleware.js       # Otorisasi berbasis role (admin / pelanggan)
│   ├── uploadMiddleware.js     # Multer memoryStorage + validasi JPG/PNG maks. 2 MB
│   └── errorHandler.js         # Penanganan error global & response JSON konsisten
├── models/
│   ├── index.js                # Definisi relasi antar 7 tabel (1:N, 1:1, 1:0..1)
│   ├── User.js
│   ├── RefreshToken.js
│   ├── Lapangan.js
│   ├── SlotJadwal.js
│   ├── Booking.js
│   ├── Pembayaran.js
│   └── Ulasan.js
├── routes/
│   ├── docsRoutes.js           # Penyajian /api-docs dan /api-docs.json
│   ├── authRoutes.js
│   ├── lapanganRoutes.js
│   ├── slotRoutes.js
│   ├── bookingRoutes.js
│   ├── pembayaranRoutes.js
│   └── ulasanRoutes.js
├── seeders/
│   └── seed.js                 # Sinkronisasi 7 tabel & seed data awal
├── utils/
│   ├── dateTime.js             # Utilitas tanggal/jam WIB & paginasi
│   ├── fileHelper.js           # Upload & hapus file ke Supabase Storage
│   ├── jwt.js                  # Pembuatan, verifikasi, dan hash SHA-256 JWT
│   └── response.js             # Helper standar sendSuccess & sendError
├── .env.example
├── package.json
├── server.js                   # Konfigurasi Express app & rute utama
├── vercel.json                 # Konfigurasi rewrites serverless Vercel
└── README.md
```

---

## 3. Daftar Fitur & Endpoint API (27 Endpoint API + Dokumentasi)

Seluruh 5 fitur utama mendukung operasi **CRUDS** (*Create, Read, Update, Delete, Search*) dengan paginasi:

| Modul | Method & Endpoint | Hak Akses | Deskripsi |
| :--- | :--- | :--- | :--- |
| **System** | `GET /`, `GET /api/health`, `GET /api-docs`, `GET /api-docs.json` | Publik | Info API, *health check*, Swagger UI, dan spesifikasi OpenAPI |
| **Auth** | `POST /api/auth/register` | Publik | Registrasi akun pelanggan baru (validasi email unik & no HP) |
| **Auth** | `POST /api/auth/login` | Publik | Login dan penerbitan JWT Access Token (15m) & Refresh Token (7d) |
| **Auth** | `POST /api/auth/refresh` | Refresh Token | Memperbarui Access Token menggunakan Refresh Token aktif |
| **Auth** | `POST /api/auth/logout` | Bearer Token | Mencabut Refresh Token aktif (`revoked = 1`) |
| **Lapangan (CRUDS)** | `GET /api/lapangan?q=&jenis=&page=&limit=` | Bearer Token | Daftar, cari nama/lokasi (`Op.iLike`), & filter jenis lapangan |
| **Lapangan (CRUDS)** | `GET /api/lapangan/:id` | Bearer Token | Detail lapangan beserta rata-rata rating & total ulasan |
| **Lapangan (CRUDS)** | `POST /api/lapangan` | Admin | Tambah lapangan baru + upload foto ke Supabase Storage |
| **Lapangan (CRUDS)** | `PUT /api/lapangan/:id` | Admin | Perbarui data/foto lapangan (hapus foto lama di cloud) |
| **Lapangan (CRUDS)** | `DELETE /api/lapangan/:id` | Admin | Hapus lapangan (ditolak `409` jika ada booking aktif) |
| **Slot Jadwal (CRUDS)** | `GET /api/lapangan/:id/slots?tanggal=&status=&q=` | Bearer Token | Daftar, filter tanggal/status, & cari jam slot |
| **Slot Jadwal (CRUDS)** | `POST /api/lapangan/:id/slots` | Admin | Tambah slot baru (anti-tanggal lampau & anti-overlap `409`) |
| **Slot Jadwal (CRUDS)** | `PUT /api/slots/:id` | Admin | Ubah slot jadwal (ditolak `409` jika berstatus `dipesan`) |
| **Slot Jadwal (CRUDS)** | `DELETE /api/slots/:id` | Admin | Hapus slot jadwal (ditolak `409` jika berstatus `dipesan`) |
| **Booking (CRUDS)** | `POST /api/bookings` | Pelanggan | Buat booking atomik (`SELECT ... FOR UPDATE`, anti-*double booking*) |
| **Booking (CRUDS)** | `GET /api/bookings?status=&q=` | Bearer Token | Daftar & cari riwayat booking (Pelanggan: miliknya; Admin: semua) |
| **Booking (CRUDS)** | `PATCH /api/bookings/:id` | Pelanggan | Ubah catatan booking milik pelanggan |
| **Booking (CRUDS)** | `DELETE /api/bookings/:id` | Pelanggan / Admin | Batal booking `menunggu_pembayaran` (pulihkan slot) / hapus permanen (Admin) |
| **Booking (CRUDS)** | `PATCH /api/bookings/:id/status` | Admin | Ubah status booking (`dikonfirmasi`, `selesai`, `dibatalkan`) |
| **Pembayaran (CRUDS)** | `POST /api/pembayaran` | Pelanggan | Kirim pembayaran (`transfer` + bukti cloud / `tunai`) atau unggah ulang jika ditolak |
| **Pembayaran (CRUDS)** | `GET /api/pembayaran?status=&q=` | Bearer Token | Daftar, filter status, & cari data pembayaran |
| **Pembayaran (CRUDS)** | `PATCH /api/pembayaran/:id/verify` | Admin | Verifikasi (`terverifikasi`) atau tolak (`ditolak`, wajib `catatan_admin`) |
| **Pembayaran (CRUDS)** | `DELETE /api/pembayaran/:id` | Pelanggan | Hapus pembayaran `menunggu` & kembalikan status booking secara atomik |
| **Ulasan (CRUDS)** | `GET /api/lapangan/:id/ulasan?q=&rating=` | Bearer Token | Daftar, cari, & filter ulasan beserta ringkasan `AVG(rating)` |
| **Ulasan (CRUDS)** | `POST /api/ulasan` | Pelanggan | Tambah ulasan & rating (1–5) khusus booking `selesai` (1 per booking) |
| **Ulasan (CRUDS)** | `PUT /api/ulasan/:id` | Pelanggan | Ubah rating & komentar ulasan milik sendiri |
| **Ulasan (CRUDS)** | `DELETE /api/ulasan/:id` | Pelanggan / Admin | Hapus ulasan milik sendiri / moderasi Admin + hitung ulang rating |

---

## 4. Cara Penggunaan API (Online via Swagger UI)

1. Buka dokumentasi interaktif online: **https://0189-lapangan-ku-pws.vercel.app/api-docs**
2. Buka grup **Auth** → jalankan **`POST /api/auth/login`** (**Try it out** → **Execute**) menggunakan akun uji:
   * **Pelanggan:** `pelanggan@lapanganku.id` / `Pelanggan123!`
   * **Admin:** menggunakan kredensial Admin yang dikonfigurasi pada seeder
3. Salin nilai `data.access_token` dari respons JSON.
4. Klik tombol **Authorize** di pojok kanan atas Swagger UI, tempelkan token (tanpa awalan `Bearer `), lalu klik **Authorize** → **Close**.
5. Uji seluruh endpoint terproteksi langsung dari browser melalui tombol **Try it out** → **Execute**.

---

## 5. Cara Menjalankan di Lokal

### Prasyarat
* Node.js 20+
* Project **Supabase** (PostgreSQL + Storage bucket publik `lapanganku-uploads`)

### Langkah Instalasi
1. **Clone repository dan pasang dependensi:**
   ```bash
   git clone [https://github.com/BimoFr/0189_LapanganKu_PWS.git](https://github.com/BimoFr/0189_LapanganKu_PWS.git)
   cd 0189_LapanganKu_PWS
   npm install
   ```
2. **Konfigurasi environment variable:**
   Salin `.env.example` menjadi `.env`, lalu sesuaikan kredensial PostgreSQL Supabase, secret key JWT, dan Supabase Storage:
   ```env
   PORT=3000
   NODE_ENV=development
   DATABASE_URL=postgresql://postgres.PROJECT_REF:YOUR_PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   DB_SSL=true
   JWT_ACCESS_SECRET=isi_secret_access_minimal_32_karakter
   JWT_REFRESH_SECRET=isi_secret_refresh_minimal_32_karakter
   JWT_ACCESS_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   SUPABASE_URL=https://PROJECT_REF.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=isi_service_role_key_jwt_supabase
   SUPABASE_STORAGE_BUCKET=lapanganku-uploads
   ```
3. **Sinkronisasi 7 tabel & jalankan seed data awal:**
   ```bash
   npm run seed
   ```
4. **Jalankan server pengembangan:**
   ```bash
   npm run dev
   ```
   * Server lokal: `http://localhost:3000` (uji cepat: `GET http://localhost:3000/api/health`)
   * Swagger UI lokal: `http://localhost:3000/api-docs`

---

## 6. Progress Pengembangan (Git Commit History)

* **Fase 1 — Fondasi Backend & 5 Modul CRUDS (15 Desember 2026 — Adaptasi Proyek PAM LapanganKu):**
  * Inisialisasi proyek Express.js, arsitektur modular (`config/`, `models/`, `controllers/`, `routes/`, `middlewares/`, `utils/`), pemodelan 7 entitas ERD beserta relasinya, dan script seeder.
  * Implementasi autentikasi JWT (Access + Refresh Token ber-hash SHA-256), hashing `bcrypt`, `authMiddleware`, `roleMiddleware`, serta global `errorHandler`.
  * Implementasi 5 modul CRUDS lengkap (Lapangan, Slot Jadwal, Booking dengan `SELECT ... FOR UPDATE`, Pembayaran, dan Ulasan/Rating) yang telah diuji di Postman.
* **Fase 2 — Migrasi Database ke PostgreSQL Cloud Supabase (27 Desember 2026):**
  * Mengganti driver `mysql2` ke `pg` & `pg-hstore` dan mengonfigurasi koneksi PostgreSQL SSL + `dialectModule` pada `config/db.js`.
  * Memperbaiki tipe data `TINYINT` → `SMALLINT` pada `models/RefreshToken.js` dan `models/Ulasan.js`, lalu menjalankan `npm run seed` ke Supabase.
  * Menyesuaikan query pencarian di 5 controller menggunakan `Op.iLike` (*case-insensitive*) dan *type casting* `TIME` ke `TEXT` pada pencarian jam slot di `controllers/slotController.js`.
* **Fase 3 — Migrasi Upload File ke Cloud Storage Supabase (27 Desember 2026):**
  * Mengubah `multer.diskStorage` ke `multer.memoryStorage()` di `middlewares/uploadMiddleware.js` agar kompatibel dengan sistem *serverless*.
  * Menambahkan integrasi `@supabase/supabase-js` pada `config/supabase.js` dan `utils/fileHelper.js` untuk upload & hapus otomatis foto lapangan dan bukti transfer pada bucket `lapanganku-uploads`.
* **Fase 4 — Dokumentasi Interaktif Swagger / OpenAPI 3.0 (28 Desember 2026):**
  * Membuat spesifikasi OpenAPI 3.0.3 lengkap untuk seluruh endpoint, skema request/response, dan `bearerAuth` di `docs/swagger.js`.
  * Menyajikan Swagger UI interaktif (`/api-docs`) dan spesifikasi JSON (`/api-docs.json`) di `routes/docsRoutes.js` dengan dukungan *Authorize* dan *filter tag*.
* **Fase 5 — Adaptasi Serverless, Deployment Vercel & Finalisasi (28 Desember 2026):**
  * Menambahkan `api/index.js`, konfigurasi `vercel.json` (`rewrites`), dan ekspor `module.exports = app` di `server.js`.
  * Deploy backend ke Vercel (`https://0189-lapangan-ku-pws.vercel.app`), konfigurasi Environment Variables, dan verifikasi pengujian seluruh fitur langsung pada Swagger UI publik.
