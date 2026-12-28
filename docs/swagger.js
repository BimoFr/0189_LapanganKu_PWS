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
          tanggal: {
            type: 'string',
            format: 'date',
            example: '2026-12-30',
            description: 'Tanggal jadwal (YYYY-MM-DD; saat buat/ubah wajib hari ini s.d. maks. 92 hari ke depan, zona WIB)',
          },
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
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Cek status server API',
        responses: {
          200: {
            description: 'Server berjalan normal',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Server LapanganKu API berjalan normal' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Registrasi akun pelanggan baru',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nama', 'email', 'no_hp', 'password'],
                properties: {
                  nama: { type: 'string', maxLength: 100, example: 'Andi Wijaya' },
                  email: { type: 'string', format: 'email', example: 'andi@example.com' },
                  no_hp: { type: 'string', example: '081234567899' },
                  password: { type: 'string', minLength: 8, example: 'Password123!' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Registrasi berhasil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Registrasi akun berhasil' },
                    data: {
                      type: 'object',
                      properties: { user: { $ref: '#/components/schemas/User' } },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login pengguna untuk mendapatkan JWT Access & Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'pelanggan@lapanganku.id' },
                  password: { type: 'string', example: 'Pelanggan123!' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Login berhasil',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Login berhasil' },
                    data: {
                      type: 'object',
                      properties: {
                        access_token: { type: 'string' },
                        refresh_token: { type: 'string' },
                        token_type: { type: 'string', example: 'Bearer' },
                        expires_in: { type: 'integer', example: 900 },
                        user: { $ref: '#/components/schemas/User' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Memperbarui Access Token menggunakan Refresh Token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refresh_token'],
                properties: {
                  refresh_token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Access token baru berhasil diterbitkan' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout pengguna dan mencabut (revoke) Refresh Token',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  refresh_token: {
                    type: 'string',
                    description: 'Opsional. Jika kosong, semua refresh token milik user akan dicabut.',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Logout berhasil' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/lapangan': {
      get: {
        tags: ['Lapangan'],
        summary: 'Daftar, cari, dan filter lapangan (Pelanggan: aktif; Admin: semua)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan nama atau lokasi lapangan' },
          { name: 'jenis', in: 'query', schema: { type: 'string', enum: ['futsal', 'badminton'] }, description: 'Filter jenis olahraga' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 20 } },
        ],
        responses: {
          200: {
            description: 'Daftar lapangan berhasil dimuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Lapangan' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
      post: {
        tags: ['Lapangan'],
        summary: 'Tambah lapangan baru beserta upload foto (Khusus Admin)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['nama', 'jenis', 'lokasi', 'harga_per_jam'],
                properties: {
                  nama: { type: 'string', example: 'Arena Futsal Nusantara' },
                  jenis: { type: 'string', enum: ['futsal', 'badminton'], example: 'futsal' },
                  lokasi: { type: 'string', example: 'Jl. Kaliurang KM 7, Sleman' },
                  harga_per_jam: { type: 'integer', example: 130000 },
                  deskripsi: { type: 'string', example: 'Rumput sintetis baru dengan lampu LED.' },
                  fasilitas: { type: 'string', example: 'Parkir, Mushola, Kantin' },
                  status: { type: 'string', enum: ['aktif', 'nonaktif'], default: 'aktif' },
                  foto: { type: 'string', format: 'binary', description: 'Foto JPG/PNG maks. 2 MB (opsional)' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Lapangan berhasil ditambahkan' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
        },
      },
    },
    '/api/lapangan/{id}': {
      get: {
        tags: ['Lapangan'],
        summary: 'Ambil detail lapangan berdasarkan ID',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        responses: {
          200: { description: 'Detail lapangan berhasil dimuat' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      put: {
        tags: ['Lapangan'],
        summary: 'Perbarui data lapangan beserta foto (Khusus Admin)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['nama', 'jenis', 'lokasi', 'harga_per_jam'],
                properties: {
                  nama: { type: 'string', example: 'Arena Futsal Garuda Updated' },
                  jenis: { type: 'string', enum: ['futsal', 'badminton'], example: 'futsal' },
                  lokasi: { type: 'string', example: 'Jl. Ringroad Barat No. 12, Kasihan, Bantul' },
                  harga_per_jam: { type: 'integer', example: 125000 },
                  deskripsi: { type: 'string' },
                  fasilitas: { type: 'string' },
                  status: { type: 'string', enum: ['aktif', 'nonaktif'] },
                  foto: { type: 'string', format: 'binary', description: 'Foto baru JPG/PNG maks. 2 MB (opsional)' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Data lapangan berhasil diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Lapangan'],
        summary: 'Hapus lapangan (Khusus Admin; ditolak jika masih ada booking aktif)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 3 },
        ],
        responses: {
          200: { description: 'Lapangan berhasil dihapus' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/lapangan/{id}/slots': {
      get: {
        tags: ['Slot Jadwal'],
        summary: 'Daftar, cari, dan filter slot jadwal berdasarkan ID lapangan',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
          { name: 'tanggal', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Filter tanggal (YYYY-MM-DD)' },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['tersedia', 'dipesan', 'ditutup'] } },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan jam mulai / jam selesai (contoh: 08)' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 20 } },
        ],
        responses: {
          200: {
            description: 'Daftar slot jadwal berhasil dimuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/SlotJadwal' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      post: {
        tags: ['Slot Jadwal'],
        summary: 'Tambah slot jadwal baru (Khusus Admin; hari ini s.d. 92 hari ke depan, anti-overlap)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tanggal', 'jam_mulai', 'jam_selesai', 'harga'],
                properties: {
                  tanggal: {
                    type: 'string',
                    format: 'date',
                    example: '2026-12-30',
                    description: 'Tanggal jadwal (hari ini s.d. maksimal 92 hari ke depan, format YYYY-MM-DD zona WIB)',
                  },
                  jam_mulai: {
                    type: 'string',
                    example: '15:00',
                    description: 'Format HH:mm atau HH:mm:ss',
                  },
                  jam_selesai: {
                    type: 'string',
                    example: '16:00',
                    description: 'Format HH:mm atau HH:mm:ss (harus lebih besar dari jam_mulai)',
                  },
                  harga: {
                    type: 'integer',
                    minimum: 1,
                    example: 120000,
                  },
                  status: { type: 'string', enum: ['tersedia', 'ditutup'], default: 'tersedia' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Slot jadwal berhasil ditambahkan' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/slots/{id}': {
      put: {
        tags: ['Slot Jadwal'],
        summary: 'Ubah data slot jadwal (Khusus Admin; hari ini s.d. 92 hari ke depan, ditolak jika dipesan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  tanggal: {
                    type: 'string',
                    format: 'date',
                    example: '2026-12-30',
                    description: 'Tanggal jadwal (hari ini s.d. maksimal 92 hari ke depan, format YYYY-MM-DD zona WIB)',
                  },
                  jam_mulai: {
                    type: 'string',
                    example: '16:00',
                    description: 'Format HH:mm atau HH:mm:ss',
                  },
                  jam_selesai: {
                    type: 'string',
                    example: '17:00',
                    description: 'Format HH:mm atau HH:mm:ss (harus lebih besar dari jam_mulai)',
                  },
                  harga: {
                    type: 'integer',
                    minimum: 1,
                    example: 130000,
                  },
                  status: { type: 'string', enum: ['tersedia', 'ditutup'], example: 'tersedia' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Slot jadwal berhasil diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      delete: {
        tags: ['Slot Jadwal'],
        summary: 'Hapus slot jadwal (Khusus Admin; ditolak jika sudah dipesan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        responses: {
          200: { description: 'Slot jadwal berhasil dihapus' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Booking'],
        summary: 'Buat booking baru (Khusus Pelanggan; transaksi atomik SELECT ... FOR UPDATE)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['slot_id'],
                properties: {
                  slot_id: { type: 'integer', example: 1 },
                  catatan: { type: 'string', maxLength: 255, example: 'Pinjam rompi tim 1 set' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Booking berhasil dibuat dan slot dikunci menjadi dipesan' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      get: {
        tags: ['Booking'],
        summary: 'Daftar, cari, dan filter booking (Pelanggan: milik sendiri; Admin: semua)',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            schema: {
              type: 'string',
              enum: ['menunggu_pembayaran', 'menunggu_verifikasi', 'dikonfirmasi', 'selesai', 'dibatalkan'],
            },
          },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari kode booking (Admin juga bisa cari nama pelanggan)' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 20 } },
        ],
        responses: {
          200: {
            description: 'Daftar booking berhasil dimuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Booking' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/bookings/{id}': {
      patch: {
        tags: ['Booking'],
        summary: 'Ubah catatan booking (Khusus Pelanggan pemilik booking)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  catatan: { type: 'string', maxLength: 255, example: 'Datang 15 menit lebih awal' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Catatan booking berhasil diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Booking'],
        summary: 'Batalkan booking (Pelanggan: status menunggu_pembayaran) atau hapus permanen (Admin: dibatalkan/selesai)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        responses: {
          200: { description: 'Booking berhasil dibatalkan atau dihapus' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/bookings/{id}/status': {
      patch: {
        tags: ['Booking'],
        summary: 'Perbarui status booking (Khusus Admin: dikonfirmasi, selesai, dibatalkan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['dikonfirmasi', 'selesai', 'dibatalkan'], example: 'selesai' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status booking berhasil diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/pembayaran': {
      post: {
        tags: ['Pembayaran'],
        summary: 'Ajukan pembayaran baru atau unggah ulang bukti jika sebelumnya ditolak (Khusus Pelanggan)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['booking_id', 'metode'],
                properties: {
                  booking_id: { type: 'integer', example: 1 },
                  metode: { type: 'string', enum: ['transfer', 'tunai'], example: 'transfer' },
                  bukti_transfer: {
                    type: 'string',
                    format: 'binary',
                    description: 'Wajib JPG/PNG maks. 2 MB jika metode=transfer; kosongkan jika metode=tunai',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Pembayaran berhasil dikirim dan menunggu verifikasi' },
          200: { description: 'Bukti pembayaran berhasil diunggah ulang' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
      get: {
        tags: ['Pembayaran'],
        summary: 'Daftar, cari, dan filter pembayaran (Pelanggan: milik sendiri; Admin: semua)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['menunggu', 'terverifikasi', 'ditolak'] } },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari kode booking (Admin juga bisa cari nama pelanggan)' },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 20 } },
        ],
        responses: {
          200: {
            description: 'Daftar pembayaran berhasil dimuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: { type: 'array', items: { $ref: '#/components/schemas/Pembayaran' } },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
        },
      },
    },
    '/api/pembayaran/{id}/verify': {
      patch: {
        tags: ['Pembayaran'],
        summary: 'Verifikasi atau tolak pembayaran (Khusus Admin; wajib catatan_admin saat menolak)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['status'],
                properties: {
                  status: { type: 'string', enum: ['terverifikasi', 'ditolak'], example: 'terverifikasi' },
                  catatan_admin: {
                    type: 'string',
                    maxLength: 255,
                    example: 'Dana sudah masuk ke rekening',
                    description: 'Wajib diisi jika status=ditolak',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Status pembayaran dan booking berhasil disinkronkan' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/pembayaran/{id}': {
      delete: {
        tags: ['Pembayaran'],
        summary: 'Hapus pembayaran berstatus menunggu & kembalikan status booking (Khusus Pelanggan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        responses: {
          200: { description: 'Pembayaran berhasil dihapus' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/lapangan/{id}/ulasan': {
      get: {
        tags: ['Ulasan'],
        summary: 'Daftar, cari, dan filter ulasan serta ringkasan rating lapangan',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Cari berdasarkan komentar atau nama pengulas' },
          { name: 'rating', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5 } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 20 } },
        ],
        responses: {
          200: {
            description: 'Daftar ulasan berhasil dimuat',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string' },
                    data: {
                      type: 'object',
                      properties: {
                        lapangan_id: { type: 'integer', example: 1 },
                        rata_rata_rating: { type: 'number', example: 4.5 },
                        total_ulasan: { type: 'integer', example: 2 },
                        ulasan: { type: 'array', items: { $ref: '#/components/schemas/Ulasan' } },
                      },
                    },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/ulasan': {
      post: {
        tags: ['Ulasan'],
        summary: 'Tambah ulasan & rating untuk booking berstatus selesai (Khusus Pelanggan)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['booking_id', 'rating'],
                properties: {
                  booking_id: { type: 'integer', example: 1 },
                  rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                  komentar: { type: 'string', maxLength: 500, example: 'Lapangan sangat nyaman dan bersih.' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Ulasan berhasil ditambahkan dan rata-rata rating diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/ulasan/{id}': {
      put: {
        tags: ['Ulasan'],
        summary: 'Ubah ulasan & rating (Khusus Pelanggan pemilik ulasan)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating'],
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5, example: 4 },
                  komentar: { type: 'string', maxLength: 500, example: 'Rumput bagus, parkir agak penuh di malam hari.' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Ulasan berhasil diperbarui' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Ulasan'],
        summary: 'Hapus ulasan (Pelanggan pemilik ulasan atau Admin untuk moderasi)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' }, example: 1 },
        ],
        responses: {
          200: { description: 'Ulasan berhasil dihapus dan rata-rata rating dihitung ulang' },
          400: { $ref: '#/components/responses/BadRequest' },
          401: { $ref: '#/components/responses/Unauthorized' },
          403: { $ref: '#/components/responses/Forbidden' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;