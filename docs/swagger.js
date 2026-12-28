const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'LapanganKu REST API (PWS 2026)',
    version: '1.0.0',
    description:
      'Dokumentasi interaktif Backend REST API **LapanganKu** (Sistem Pemesanan Lapangan Futsal & Badminton) berbasis Node.js, Express.js, Sequelize ORM, PostgreSQL (Supabase), Supabase Storage, dan JWT Authentication.\n\n' +
      '**Cara Pengujian Endpoint Terproteksi:**\n' +
      '1. Jalankan endpoint `POST /api/auth/login` (gunakan akun Admin atau Pelanggan).\n' +
      '2. Salin nilai `data.access_token` dari response.\n' +
      '3. Klik tombol **Authorize** di kanan atas, tempel token tersebut (tanpa kata `Bearer `), lalu klik **Authorize**.',
  },
  servers: [
    {
      url: '/',
      description: 'Server Aktif (Lokal / Production Vercel)',
    },
  ],
};
