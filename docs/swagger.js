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
  tags: [
    { name: 'Health', description: 'Pemeriksaan status server API' },
    { name: 'Auth', description: 'Registrasi, login, refresh token, dan logout (JWT)' },
    { name: 'Lapangan', description: 'CRUDS manajemen data lapangan olahraga' },
    { name: 'Slot Jadwal', description: 'CRUDS manajemen jadwal operasional lapangan' },
    { name: 'Booking', description: 'CRUDS pemesanan slot dengan proteksi anti-double booking' },
    { name: 'Pembayaran', description: 'CRUDS pengajuan pembayaran dan verifikasi oleh admin' },
    { name: 'Ulasan', description: 'CRUDS ulasan, rating lapangan, dan moderasi admin' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Masukkan JWT Access Token hasil login (tanpa awalan Bearer)',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Data tidak valid' },
          errors: {
            type: 'object',
            nullable: true,
            additionalProperties: { type: 'string' },
            example: { email: 'Format alamat email tidak valid' },
          },
        },
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total_data: { type: 'integer', example: 2 },
          total_pages: { type: 'integer', example: 1 },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 2 },
          nama: { type: 'string', example: 'Budi Santoso' },
          email: { type: 'string', format: 'email', example: 'pelanggan@lapanganku.id' },
          no_hp: { type: 'string', example: '081298765432' },
          role: { type: 'string', enum: ['admin', 'pelanggan'], example: 'pelanggan' },
        },
      },
      Lapangan: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          nama: { type: 'string', example: 'Arena Futsal Garuda' },
          jenis: { type: 'string', enum: ['futsal', 'badminton'], example: 'futsal' },
          lokasi: { type: 'string', example: 'Jl. Ringroad Barat No. 12, Kasihan, Bantul' },
          deskripsi: { type: 'string', nullable: true, example: 'Lapangan rumput sintetis standar FIFA.' },
          fasilitas: { type: 'string', nullable: true, example: 'Parkir Luas, Mushola, Wi-Fi' },
          harga_per_jam: { type: 'integer', example: 120000 },
          foto: {
            type: 'string',
            nullable: true,
            example: 'https://project.supabase.co/storage/v1/object/public/lapanganku-uploads/lapangan/sample.jpg',
          },
          status: { type: 'string', enum: ['aktif', 'nonaktif'], example: 'aktif' },
          rata_rata_rating: { type: 'number', example: 4.5 },
          total_ulasan: { type: 'integer', example: 2 },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      SlotJadwal: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          lapangan_id: { type: 'integer', example: 1 },
          tanggal: { type: 'string', format: 'date', example: '2026-12-30' },
          jam_mulai: { type: 'string', example: '08:00:00' },
          jam_selesai: { type: 'string', example: '09:00:00' },
          harga: { type: 'integer', example: 120000 },
          status: { type: 'string', enum: ['tersedia', 'dipesan', 'ditutup'], example: 'tersedia' },
        },
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          kode_booking: { type: 'string', example: 'BK-20261228-A1B2C3' },
          user_id: { type: 'integer', example: 2 },
          slot_id: { type: 'integer', example: 1 },
          catatan: { type: 'string', nullable: true, example: 'Bawa bola sendiri' },
          total_harga: { type: 'integer', example: 120000 },
          status: {
            type: 'string',
            enum: ['menunggu_pembayaran', 'menunggu_verifikasi', 'dikonfirmasi', 'selesai', 'dibatalkan'],
            example: 'menunggu_pembayaran',
          },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      Pembayaran: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          booking_id: { type: 'integer', example: 1 },
          metode: { type: 'string', enum: ['transfer', 'tunai'], example: 'transfer' },
          jumlah: { type: 'integer', example: 120000 },
          bukti_transfer: {
            type: 'string',
            nullable: true,
            example: 'https://project.supabase.co/storage/v1/object/public/lapanganku-uploads/bukti/sample.jpg',
          },
          status: { type: 'string', enum: ['menunggu', 'terverifikasi', 'ditolak'], example: 'menunggu' },
          catatan_admin: { type: 'string', nullable: true, example: null },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      Ulasan: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          user_id: { type: 'integer', example: 2 },
          lapangan_id: { type: 'integer', example: 1 },
          booking_id: { type: 'integer', example: 1 },
          rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
          komentar: { type: 'string', nullable: true, example: 'Lapangan bersih dan pencahayaan terang.' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
    },
    responses: {
      BadRequest: {
        description: 'Input tidak valid (400)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Unauthorized: {
        description: 'Token tidak ada, tidak valid, atau kedaluwarsa (401)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Forbidden: {
        description: 'Hak akses ditolak untuk role ini (403)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      NotFound: {
        description: 'Data tidak ditemukan (404)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
      Conflict: {
        description: 'Konflik aturan bisnis atau data duplikat (409)',
        content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } },
      },
    },
  },
};
