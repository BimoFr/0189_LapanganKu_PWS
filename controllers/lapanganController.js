const { Op, fn, col } = require('sequelize');
const { Lapangan, SlotJadwal, Booking, Ulasan } = require('../models');
const { sendSuccess, sendError } = require('../utils/response');
const { deleteFileIfExists } = require('../utils/fileHelper');
const { parsePagination } = require('../utils/dateTime');

const VALID_JENIS = ['futsal', 'badminton'];
const VALID_STATUS = ['aktif', 'nonaktif'];
const ACTIVE_BOOKING_STATUSES = ['menunggu_pembayaran', 'menunggu_verifikasi', 'dikonfirmasi'];

async function getRatingStatsMap(lapanganIds) {
  const statsMap = new Map();
  if (!lapanganIds.length) return statsMap;

  const rows = await Ulasan.findAll({
    attributes: [
      'lapangan_id',
      [fn('AVG', col('rating')), 'avg_rating'],
      [fn('COUNT', col('id')), 'total_ulasan'],
    ],
    where: {
      lapangan_id: { [Op.in]: lapanganIds },
    },
    group: ['lapangan_id'],
    raw: true,
  });

  for (const row of rows) {
    statsMap.set(Number(row.lapangan_id), {
      rata_rata_rating: Number(Number(row.avg_rating || 0).toFixed(1)),
      total_ulasan: Number(row.total_ulasan || 0),
    });
  }

  return statsMap;
}

function validateLapanganPayload(body, isUpdate = false) {
  const nama = typeof body.nama === 'string' ? body.nama.trim() : '';
  const jenis = typeof body.jenis === 'string' ? body.jenis.trim().toLowerCase() : '';
  const lokasi = typeof body.lokasi === 'string' ? body.lokasi.trim() : '';
  const deskripsi = typeof body.deskripsi === 'string' ? body.deskripsi.trim() : null;
  const fasilitas = typeof body.fasilitas === 'string' ? body.fasilitas.trim() : null;
  const rawHarga = body.harga_per_jam;
  const status =
    typeof body.status === 'string' && body.status.trim() !== ''
      ? body.status.trim().toLowerCase()
      : isUpdate
        ? null
        : 'aktif';

  const errors = {};

  if (!nama) {
    errors.nama = 'Nama lapangan wajib diisi';
  } else if (nama.length > 100) {
    errors.nama = 'Nama lapangan maksimal 100 karakter';
  }

  if (!jenis) {
    errors.jenis = 'Jenis lapangan wajib diisi';
  } else if (!VALID_JENIS.includes(jenis)) {
    errors.jenis = 'Jenis lapangan harus futsal atau badminton';
  }

  if (!lokasi) {
    errors.lokasi = 'Lokasi lapangan wajib diisi';
  } else if (lokasi.length > 200) {
    errors.lokasi = 'Lokasi lapangan maksimal 200 karakter';
  }

  if (fasilitas && fasilitas.length > 255) {
    errors.fasilitas = 'Fasilitas maksimal 255 karakter';
  }

  const harga_per_jam = Number(rawHarga);
  if (rawHarga === undefined || rawHarga === null || String(rawHarga).trim() === '') {
    errors.harga_per_jam = 'Harga per jam wajib diisi';
  } else if (!Number.isInteger(harga_per_jam) || harga_per_jam <= 0) {
    errors.harga_per_jam = 'Harga per jam harus berupa bilangan bulat lebih dari 0';
  }

  if (status !== null && !VALID_STATUS.includes(status)) {
    errors.status = 'Status lapangan harus aktif atau nonaktif';
  }

  return {
    errors,
    data: {
      nama,
      jenis,
      lokasi,
      deskripsi: deskripsi || null,
      fasilitas: fasilitas || null,
      harga_per_jam,
      status,
    },
  };
}

// GET /api/lapangan?q=&jenis=&page=&limit=
async function getAllLapangan(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const jenis = typeof req.query.jenis === 'string' ? req.query.jenis.trim().toLowerCase() : '';
    const { page, limit, offset } = parsePagination(req.query);

    const where = {};

    // Pelanggan hanya melihat lapangan aktif; Admin melihat semua
    if (req.user.role !== 'admin') {
      where.status = 'aktif';
    }

    if (jenis) {
      if (!VALID_JENIS.includes(jenis)) {
        return sendError(res, 400, 'Filter jenis lapangan harus futsal atau badminton');
      }
      where.jenis = jenis;
    }

    if (q) {
      where[Op.or] = [
        { nama: { [Op.iLike]: `%${q}%` } },
        { lokasi: { [Op.iLike]: `%${q}%` } },
      ];
    }

    const { count, rows } = await Lapangan.findAndCountAll({
      where,
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    const statsMap = await getRatingStatsMap(rows.map((item) => item.id));

    const data = rows.map((item) => {
      const stats = statsMap.get(item.id) || { rata_rata_rating: 0.0, total_ulasan: 0 };
      return {
        ...item.toJSON(),
        rata_rata_rating: stats.rata_rata_rating,
        total_ulasan: stats.total_ulasan,
      };
    });

    return sendSuccess(res, 200, 'Daftar lapangan berhasil dimuat', data, {
      page,
      limit,
      total_data: count,
      total_pages: Math.ceil(count / limit) || 1,
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/lapangan/:id
async function getLapanganById(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(id);
    if (!lapangan || (req.user.role !== 'admin' && lapangan.status !== 'aktif')) {
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    const statsMap = await getRatingStatsMap([lapangan.id]);
    const stats = statsMap.get(lapangan.id) || { rata_rata_rating: 0.0, total_ulasan: 0 };

    return sendSuccess(res, 200, 'Detail lapangan berhasil dimuat', {
      ...lapangan.toJSON(),
      rata_rata_rating: stats.rata_rata_rating,
      total_ulasan: stats.total_ulasan,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/lapangan (Admin, multipart/form-data)
async function createLapangan(req, res, next) {
  const uploadedFotoPath = req.file ? `/uploads/lapangan/${req.file.filename}` : null;

  try {
    const { errors, data } = validateLapanganPayload(req.body, false);
    if (Object.keys(errors).length > 0) {
      deleteFileIfExists(uploadedFotoPath);
      return sendError(res, 400, 'Data lapangan tidak valid', errors);
    }

    const created = await Lapangan.create({
      ...data,
      foto: uploadedFotoPath,
    });

    return sendSuccess(res, 201, 'Lapangan berhasil ditambahkan', {
      ...created.toJSON(),
      rata_rata_rating: 0.0,
      total_ulasan: 0,
    });
  } catch (error) {
    deleteFileIfExists(uploadedFotoPath);
    return next(error);
  }
}

// PUT /api/lapangan/:id (Admin, multipart/form-data)
async function updateLapangan(req, res, next) {
  const uploadedFotoPath = req.file ? `/uploads/lapangan/${req.file.filename}` : null;

  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      deleteFileIfExists(uploadedFotoPath);
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(id);
    if (!lapangan) {
      deleteFileIfExists(uploadedFotoPath);
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    const { errors, data } = validateLapanganPayload(req.body, true);
    if (Object.keys(errors).length > 0) {
      deleteFileIfExists(uploadedFotoPath);
      return sendError(res, 400, 'Data pembaruan lapangan tidak valid', errors);
    }

    const oldFotoPath = lapangan.foto;

    await lapangan.update({
      nama: data.nama,
      jenis: data.jenis,
      lokasi: data.lokasi,
      deskripsi: data.deskripsi,
      fasilitas: data.fasilitas,
      harga_per_jam: data.harga_per_jam,
      status: data.status || lapangan.status,
      foto: uploadedFotoPath || lapangan.foto,
    });

    if (uploadedFotoPath && oldFotoPath) {
      deleteFileIfExists(oldFotoPath);
    }

    const statsMap = await getRatingStatsMap([lapangan.id]);
    const stats = statsMap.get(lapangan.id) || { rata_rata_rating: 0.0, total_ulasan: 0 };

    return sendSuccess(res, 200, 'Data lapangan berhasil diperbarui', {
      ...lapangan.toJSON(),
      rata_rata_rating: stats.rata_rata_rating,
      total_ulasan: stats.total_ulasan,
    });
  } catch (error) {
    deleteFileIfExists(uploadedFotoPath);
    return next(error);
  }
}

// DELETE /api/lapangan/:id (Admin)
async function deleteLapangan(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(id);
    if (!lapangan) {
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    // REQ-11: Tolak penghapusan jika masih memiliki booking aktif
    const activeBookingCount = await Booking.count({
      where: {
        status: { [Op.in]: ACTIVE_BOOKING_STATUSES },
      },
      include: [
        {
          model: SlotJadwal,
          as: 'slot',
          where: { lapangan_id: lapangan.id },
          required: true,
        },
      ],
    });

    if (activeBookingCount > 0) {
      return sendError(
        res,
        409,
        'Lapangan tidak dapat dihapus karena masih memiliki booking aktif'
      );
    }

    const oldFotoPath = lapangan.foto;
    await lapangan.destroy();
    deleteFileIfExists(oldFotoPath);

    return sendSuccess(res, 200, 'Lapangan berhasil dihapus');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAllLapangan,
  getLapanganById,
  createLapangan,
  updateLapangan,
  deleteLapangan,
};