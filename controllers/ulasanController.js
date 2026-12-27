const { Op, fn, col } = require('sequelize');
const { User, Lapangan, SlotJadwal, Booking, Ulasan } = require('../models');
const { sendSuccess, sendError } = require('../utils/response');
const { parsePagination } = require('../utils/dateTime');

async function calculateLapanganRating(lapanganId) {
  const result = await Ulasan.findOne({
    attributes: [
      [fn('AVG', col('rating')), 'avg_rating'],
      [fn('COUNT', col('id')), 'total_ulasan'],
    ],
    where: { lapangan_id: lapanganId },
    raw: true,
  });

  const total_ulasan = Number(result?.total_ulasan || 0);
  const rata_rata_rating =
    total_ulasan > 0 ? Number(Number(result.avg_rating).toFixed(1)) : 0.0;

  return { rata_rata_rating, total_ulasan };
}

function validateUlasanInput(body) {
  const rating = Number(body.rating);
  const komentar = typeof body.komentar === 'string' ? body.komentar.trim() : '';

  const errors = {};
  if (body.rating === undefined || body.rating === null || String(body.rating).trim() === '') {
    errors.rating = 'Rating wajib diisi';
  } else if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Rating harus berupa angka bulat antara 1 sampai 5';
  }

  if (komentar.length > 500) {
    errors.komentar = 'Komentar maksimal 500 karakter';
  }

  return {
    errors,
    data: {
      rating,
      komentar: komentar || null,
    },
  };
}

// GET /api/lapangan/:id/ulasan?q=&rating=&page=&limit=
async function getUlasanByLapangan(req, res, next) {
  try {
    const lapanganId = Number(req.params.id);
    if (!Number.isInteger(lapanganId) || lapanganId <= 0) {
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(lapanganId);
    if (!lapangan || (req.user.role !== 'admin' && lapangan.status !== 'aktif')) {
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const rawRating = req.query.rating;
    const { page, limit, offset } = parsePagination(req.query);

    const where = { lapangan_id: lapanganId };

    if (rawRating !== undefined && String(rawRating).trim() !== '') {
      const ratingFilter = Number(rawRating);
      if (!Number.isInteger(ratingFilter) || ratingFilter < 1 || ratingFilter > 5) {
        return sendError(res, 400, 'Filter rating harus berupa angka 1 sampai 5');
      }
      where.rating = ratingFilter;
    }

    if (q) {
      where[Op.or] = [
        { komentar: { [Op.iLike]: `%${q}%` } },
        { '$user.nama$': { [Op.iLike]: `%${q}%` } },
      ];
    }

    const [{ count, rows }, ratingSummary] = await Promise.all([
      Ulasan.findAndCountAll({
        where,
        include: [
          {
            model: User,
            as: 'user',
            attributes: ['id', 'nama'],
          },
        ],
        order: [['created_at', 'DESC']],
        limit,
        offset,
        subQuery: false,
        distinct: true,
      }),
      calculateLapanganRating(lapanganId),
    ]);

    return sendSuccess(
      res,
      200,
      'Daftar ulasan berhasil dimuat',
      {
        lapangan_id: lapanganId,
        rata_rata_rating: ratingSummary.rata_rata_rating,
        total_ulasan: ratingSummary.total_ulasan,
        ulasan: rows,
      },
      {
        page,
        limit,
        total_data: count,
        total_pages: Math.ceil(count / limit) || 1,
      }
    );
  } catch (error) {
    return next(error);
  }
}

// POST /api/ulasan (Pelanggan)
async function createUlasan(req, res, next) {
  try {
    const bookingId = Number(req.body.booking_id);
    const { errors, data } = validateUlasanInput(req.body);

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      errors.booking_id = 'ID booking wajib valid';
    }

    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data ulasan tidak valid', errors);
    }

    const booking = await Booking.findByPk(bookingId, {
      include: [{ model: SlotJadwal, as: 'slot' }],
    });

    if (!booking || !booking.slot) {
      return sendError(res, 404, 'Data booking tidak ditemukan');
    }

    if (booking.user_id !== req.user.id) {
      return sendError(res, 403, 'Anda hanya dapat mengulas booking milik Anda sendiri');
    }

    // REQ-27: Hanya booking berstatus selesai
    if (booking.status !== 'selesai') {
      return sendError(res, 409, 'Ulasan hanya dapat ditulis untuk booking yang berstatus selesai');
    }

    // REQ-27: Satu ulasan per booking
    const existing = await Ulasan.findOne({ where: { booking_id: booking.id } });
    if (existing) {
      return sendError(res, 409, 'Booking ini sudah memiliki ulasan');
    }

    const lapanganId = booking.slot.lapangan_id;

    const created = await Ulasan.create({
      user_id: req.user.id,
      lapangan_id: lapanganId,
      booking_id: booking.id,
      rating: data.rating,
      komentar: data.komentar,
    });

    const [fullUlasan, ratingSummary] = await Promise.all([
      Ulasan.findByPk(created.id, {
        include: [{ model: User, as: 'user', attributes: ['id', 'nama'] }],
      }),
      calculateLapanganRating(lapanganId),
    ]);

    return sendSuccess(res, 201, 'Ulasan berhasil ditambahkan', {
      ulasan: fullUlasan,
      rata_rata_rating: ratingSummary.rata_rata_rating,
      total_ulasan: ratingSummary.total_ulasan,
    });
  } catch (error) {
    return next(error);
  }
}

// PUT /api/ulasan/:id (Pelanggan pemilik ulasan)
async function updateUlasan(req, res, next) {
  try {
    const ulasanId = Number(req.params.id);
    if (!Number.isInteger(ulasanId) || ulasanId <= 0) {
      return sendError(res, 400, 'ID ulasan tidak valid');
    }

    const { errors, data } = validateUlasanInput(req.body);
    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data pembaruan ulasan tidak valid', errors);
    }

    const ulasan = await Ulasan.findByPk(ulasanId);
    if (!ulasan) {
      return sendError(res, 404, 'Ulasan tidak ditemukan');
    }

    if (ulasan.user_id !== req.user.id) {
      return sendError(res, 403, 'Anda hanya dapat mengubah ulasan milik Anda sendiri');
    }

    await ulasan.update(data);

    const [fullUlasan, ratingSummary] = await Promise.all([
      Ulasan.findByPk(ulasan.id, {
        include: [{ model: User, as: 'user', attributes: ['id', 'nama'] }],
      }),
      calculateLapanganRating(ulasan.lapangan_id),
    ]);

    return sendSuccess(res, 200, 'Ulasan berhasil diperbarui', {
      ulasan: fullUlasan,
      rata_rata_rating: ratingSummary.rata_rata_rating,
      total_ulasan: ratingSummary.total_ulasan,
    });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/ulasan/:id (Pelanggan pemilik ulasan / Admin moderasi)
async function deleteUlasan(req, res, next) {
  try {
    const ulasanId = Number(req.params.id);
    if (!Number.isInteger(ulasanId) || ulasanId <= 0) {
      return sendError(res, 400, 'ID ulasan tidak valid');
    }

    const ulasan = await Ulasan.findByPk(ulasanId);
    if (!ulasan) {
      return sendError(res, 404, 'Ulasan tidak ditemukan');
    }

    if (req.user.role !== 'admin' && ulasan.user_id !== req.user.id) {
      return sendError(res, 403, 'Anda tidak memiliki hak akses untuk menghapus ulasan ini');
    }

    const lapanganId = ulasan.lapangan_id;
    await ulasan.destroy();

    const ratingSummary = await calculateLapanganRating(lapanganId);

    return sendSuccess(res, 200, 'Ulasan berhasil dihapus', {
      lapangan_id: lapanganId,
      rata_rata_rating: ratingSummary.rata_rata_rating,
      total_ulasan: ratingSummary.total_ulasan,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getUlasanByLapangan,
  createUlasan,
  updateUlasan,
  deleteUlasan,
};