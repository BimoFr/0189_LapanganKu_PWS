const crypto = require('crypto');
const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Lapangan,
  SlotJadwal,
  Booking,
  Pembayaran,
  Ulasan,
} = require('../models');
const { sendSuccess, sendError } = require('../utils/response');
const { getTodayWibString, parsePagination } = require('../utils/dateTime');
const { deleteFileIfExists } = require('../utils/fileHelper');

const VALID_BOOKING_STATUSES = [
  'menunggu_pembayaran',
  'menunggu_verifikasi',
  'dikonfirmasi',
  'selesai',
  'dibatalkan',
];
const VALID_ADMIN_TARGET_STATUSES = ['dikonfirmasi', 'selesai', 'dibatalkan'];

function generateKodeBooking() {
  const datePart = getTodayWibString().replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `BK-${datePart}-${randomPart}`;
}

function getBookingDetailIncludes() {
  return [
    {
      model: User,
      as: 'user',
      attributes: ['id', 'nama', 'email', 'no_hp'],
    },
    {
      model: SlotJadwal,
      as: 'slot',
      include: [
        {
          model: Lapangan,
          as: 'lapangan',
          attributes: ['id', 'nama', 'jenis', 'lokasi', 'foto', 'harga_per_jam', 'status'],
        },
      ],
    },
    {
      model: Pembayaran,
      as: 'pembayaran',
    },
    {
      model: Ulasan,
      as: 'ulasan',
    },
  ];
}

// POST /api/bookings (Pelanggan)
async function createBooking(req, res, next) {
  try {
    const slotId = Number(req.body.slot_id);
    const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim() : null;

    const errors = {};
    if (!Number.isInteger(slotId) || slotId <= 0) {
      errors.slot_id = 'ID slot jadwal wajib valid';
    }
    if (catatan && catatan.length > 255) {
      errors.catatan = 'Catatan maksimal 255 karakter';
    }
    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data booking tidak valid', errors);
    }

    const createdBookingId = await sequelize.transaction(async (t) => {
      // REQ-17: Kunci baris slot dengan SELECT ... FOR UPDATE untuk mencegah double booking
      const slot = await SlotJadwal.findByPk(slotId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!slot) {
        const err = new Error('Slot jadwal tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      const lapangan = await Lapangan.findByPk(slot.lapangan_id, { transaction: t });
      if (!lapangan || lapangan.status !== 'aktif') {
        const err = new Error('Lapangan sedang tidak aktif atau tidak ditemukan');
        err.statusCode = 409;
        throw err;
      }

      if (slot.tanggal < getTodayWibString()) {
        const err = new Error('Slot jadwal sudah melewati tanggal berlaku');
        err.statusCode = 400;
        throw err;
      }

      if (slot.status === 'dipesan') {
        const err = new Error('Slot sudah dipesan');
        err.statusCode = 409;
        throw err;
      }

      if (slot.status !== 'tersedia') {
        const err = new Error('Slot jadwal sedang ditutup dan tidak dapat dipesan');
        err.statusCode = 409;
        throw err;
      }

      // REQ-18: Generate kode booking unik dan hitung total harga di server
      const kode_booking = generateKodeBooking();

      await slot.update({ status: 'dipesan' }, { transaction: t });

      const booking = await Booking.create(
        {
          kode_booking,
          user_id: req.user.id,
          slot_id: slot.id,
          catatan: catatan || null,
          total_harga: slot.harga,
          status: 'menunggu_pembayaran',
        },
        { transaction: t }
      );

      return booking.id;
    });

    const fullBooking = await Booking.findByPk(createdBookingId, {
      include: getBookingDetailIncludes(),
    });

    return sendSuccess(res, 201, 'Booking berhasil dibuat', fullBooking);
  } catch (error) {
    return next(error);
  }
}

// GET /api/bookings?status=&q=&page=&limit= (Pelanggan: milik sendiri; Admin: semua)
async function getBookings(req, res, next) {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { page, limit, offset } = parsePagination(req.query);

    const where = {};

    if (req.user.role !== 'admin') {
      where.user_id = req.user.id;
    }

    if (status) {
      if (!VALID_BOOKING_STATUSES.includes(status)) {
        return sendError(res, 400, 'Filter status booking tidak valid');
      }
      where.status = status;
    }

    if (q) {
      if (req.user.role === 'admin') {
        // REQ-20: Admin cari berdasarkan kode booking atau nama pelanggan
        where[Op.or] = [
          { kode_booking: { [Op.iLike]: `%${q}%` } },
          { '$user.nama$': { [Op.iLike]: `%${q}%` } },
        ];
      } else {
        // REQ-19: Pelanggan cari berdasarkan kode booking
        where.kode_booking = { [Op.iLike]: `%${q}%` };
      }
    }

    const { count, rows } = await Booking.findAndCountAll({
      where,
      include: getBookingDetailIncludes(),
      order: [['created_at', 'DESC']],
      limit,
      offset,
      subQuery: false,
      distinct: true,
    });

    return sendSuccess(res, 200, 'Daftar booking berhasil dimuat', rows, {
      page,
      limit,
      total_data: count,
      total_pages: Math.ceil(count / limit) || 1,
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/bookings/:id (Pelanggan: ubah catatan booking miliknya)
async function updateBookingCatatan(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return sendError(res, 400, 'ID booking tidak valid');
    }

    const catatan = typeof req.body.catatan === 'string' ? req.body.catatan.trim() : '';
    if (catatan.length > 255) {
      return sendError(res, 400, 'Catatan maksimal 255 karakter', {
        catatan: 'Catatan maksimal 255 karakter',
      });
    }

    const booking = await Booking.findByPk(bookingId);
    if (!booking) {
      return sendError(res, 404, 'Data booking tidak ditemukan');
    }

    if (booking.user_id !== req.user.id) {
      return sendError(res, 403, 'Anda tidak memiliki hak akses untuk mengubah booking ini');
    }

    await booking.update({ catatan: catatan || null });

    const updated = await Booking.findByPk(booking.id, {
      include: getBookingDetailIncludes(),
    });

    return sendSuccess(res, 200, 'Catatan booking berhasil diperbarui', updated);
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/bookings/:id
// - Pelanggan: membatalkan booking menunggu_pembayaran & mengembalikan slot menjadi tersedia
// - Admin: menghapus booking berstatus dibatalkan atau selesai
async function deleteOrCancelBooking(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return sendError(res, 400, 'ID booking tidak valid');
    }

    // Alur Admin: hapus permanen booking dibatalkan atau selesai (REQ-20)
    if (req.user.role === 'admin') {
      const booking = await Booking.findByPk(bookingId, {
        include: [{ model: Pembayaran, as: 'pembayaran' }],
      });

      if (!booking) {
        return sendError(res, 404, 'Data booking tidak ditemukan');
      }

      if (!['dibatalkan', 'selesai'].includes(booking.status)) {
        return sendError(
          res,
          409,
          'Admin hanya dapat menghapus booking yang berstatus dibatalkan atau selesai'
        );
      }

      const buktiPath = booking.pembayaran ? booking.pembayaran.bukti_transfer : null;
      await booking.destroy();
      await deleteFileIfExists(buktiPath);

      return sendSuccess(res, 200, 'Data booking berhasil dihapus');
    }

    // Alur Pelanggan: batalkan booking menunggu_pembayaran secara atomik (REQ-19)
    const cancelledId = await sequelize.transaction(async (t) => {
      const booking = await Booking.findByPk(bookingId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!booking) {
        const err = new Error('Data booking tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      if (booking.user_id !== req.user.id) {
        const err = new Error('Anda tidak memiliki hak akses untuk membatalkan booking ini');
        err.statusCode = 403;
        throw err;
      }

      if (booking.status !== 'menunggu_pembayaran') {
        const err = new Error(
          'Hanya booking berstatus menunggu_pembayaran yang dapat dibatalkan oleh pelanggan'
        );
        err.statusCode = 409;
        throw err;
      }

      await booking.update({ status: 'dibatalkan' }, { transaction: t });

      const slot = await SlotJadwal.findByPk(booking.slot_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (slot) {
        await slot.update({ status: 'tersedia' }, { transaction: t });
      }

      return booking.id;
    });

    const updated = await Booking.findByPk(cancelledId, {
      include: getBookingDetailIncludes(),
    });

    return sendSuccess(res, 200, 'Booking berhasil dibatalkan dan slot kembali tersedia', updated);
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/bookings/:id/status (Admin: dikonfirmasi, selesai, dibatalkan)
async function updateBookingStatus(req, res, next) {
  try {
    const bookingId = Number(req.params.id);
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      return sendError(res, 400, 'ID booking tidak valid');
    }

    const targetStatus =
      typeof req.body.status === 'string' ? req.body.status.trim().toLowerCase() : '';

    if (!VALID_ADMIN_TARGET_STATUSES.includes(targetStatus)) {
      return sendError(res, 400, 'Status target harus dikonfirmasi, selesai, atau dibatalkan', {
        status: 'Status harus dikonfirmasi, selesai, atau dibatalkan',
      });
    }

    const updatedId = await sequelize.transaction(async (t) => {
      const booking = await Booking.findByPk(bookingId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!booking) {
        const err = new Error('Data booking tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      if (booking.status === 'dibatalkan' || booking.status === 'selesai') {
        const err = new Error(`Booking yang sudah ${booking.status} tidak dapat diubah statusnya`);
        err.statusCode = 409;
        throw err;
      }

      if (targetStatus === 'selesai' && booking.status !== 'dikonfirmasi') {
        const err = new Error('Booking hanya dapat diselesaikan apabila sudah dikonfirmasi');
        err.statusCode = 409;
        throw err;
      }

      await booking.update({ status: targetStatus }, { transaction: t });

      // REQ-21: Jika Admin membatalkan booking, pulihkan slot_jadwal menjadi tersedia secara atomik
      if (targetStatus === 'dibatalkan') {
        const slot = await SlotJadwal.findByPk(booking.slot_id, {
          transaction: t,
          lock: t.LOCK.UPDATE,
        });
        if (slot) {
          await slot.update({ status: 'tersedia' }, { transaction: t });
        }
      }

      return booking.id;
    });

    const updated = await Booking.findByPk(updatedId, {
      include: getBookingDetailIncludes(),
    });

    return sendSuccess(res, 200, 'Status booking berhasil diperbarui', updated);
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createBooking,
  getBookings,
  updateBookingCatatan,
  deleteOrCancelBooking,
  updateBookingStatus,
};