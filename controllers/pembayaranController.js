const { Op } = require('sequelize');
const {
  sequelize,
  User,
  Lapangan,
  SlotJadwal,
  Booking,
  Pembayaran,
} = require('../models');
const { sendSuccess, sendError } = require('../utils/response');
const { deleteFileIfExists } = require('../utils/fileHelper');
const { parsePagination } = require('../utils/dateTime');

const VALID_METODE = ['transfer', 'tunai'];
const VALID_PEMBAYARAN_STATUSES = ['menunggu', 'terverifikasi', 'ditolak'];
const VALID_VERIFY_STATUSES = ['terverifikasi', 'ditolak'];

function getPembayaranIncludes() {
  return [
    {
      model: Booking,
      as: 'booking',
      include: [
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
              attributes: ['id', 'nama', 'jenis', 'lokasi'],
            },
          ],
        },
      ],
    },
  ];
}

// POST /api/pembayaran (Pelanggan, multipart/form-data)
async function createOrResubmitPembayaran(req, res, next) {
  const uploadedBuktiPath = req.file ? `/uploads/bukti/${req.file.filename}` : null;

  try {
    const bookingId = Number(req.body.booking_id);
    const metode = typeof req.body.metode === 'string' ? req.body.metode.trim().toLowerCase() : '';

    const errors = {};
    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      errors.booking_id = 'ID booking wajib valid';
    }
    if (!VALID_METODE.includes(metode)) {
      errors.metode = 'Metode pembayaran harus transfer atau tunai';
    }
    if (metode === 'transfer' && !uploadedBuktiPath) {
      errors.bukti_transfer = 'Bukti transfer (JPG/PNG maks. 2 MB) wajib diunggah untuk metode transfer';
    }

    if (Object.keys(errors).length > 0) {
      deleteFileIfExists(uploadedBuktiPath);
      return sendError(res, 400, 'Data pembayaran tidak valid', errors);
    }

    // REQ-25: Metode tunai tidak menggunakan bukti transfer (kolom bernilai NULL)
    if (metode === 'tunai' && uploadedBuktiPath) {
      deleteFileIfExists(uploadedBuktiPath);
    }
    const finalBuktiPath = metode === 'transfer' ? uploadedBuktiPath : null;

    let oldBuktiToCleanup = null;
    let isResubmission = false;

    const pembayaranId = await sequelize.transaction(async (t) => {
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
        const err = new Error('Anda tidak berhak membayar booking milik pengguna lain');
        err.statusCode = 403;
        throw err;
      }

      if (booking.status !== 'menunggu_pembayaran') {
        const err = new Error('Pembayaran hanya dapat diajukan untuk booking berstatus menunggu_pembayaran');
        err.statusCode = 409;
        throw err;
      }

      const existingPembayaran = await Pembayaran.findOne({
        where: { booking_id: booking.id },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      let pembayaranRecord;

      if (existingPembayaran) {
        // REQ-24: Izinkan unggah ulang jika pembayaran sebelumnya berstatus ditolak
        if (existingPembayaran.status !== 'ditolak') {
          const err = new Error('Pembayaran untuk booking ini sudah diajukan');
          err.statusCode = 409;
          throw err;
        }

        oldBuktiToCleanup = existingPembayaran.bukti_transfer;
        isResubmission = true;

        pembayaranRecord = await existingPembayaran.update(
          {
            metode,
            jumlah: booking.total_harga,
            bukti_transfer: finalBuktiPath,
            status: 'menunggu',
            catatan_admin: null,
          },
          { transaction: t }
        );
      } else {
        pembayaranRecord = await Pembayaran.create(
          {
            booking_id: booking.id,
            metode,
            jumlah: booking.total_harga,
            bukti_transfer: finalBuktiPath,
            status: 'menunggu',
            catatan_admin: null,
          },
          { transaction: t }
        );
      }

      await booking.update({ status: 'menunggu_verifikasi' }, { transaction: t });

      return pembayaranRecord.id;
    });

    if (oldBuktiToCleanup) {
      deleteFileIfExists(oldBuktiToCleanup);
    }

    const fullData = await Pembayaran.findByPk(pembayaranId, {
      include: getPembayaranIncludes(),
    });

    return sendSuccess(
      res,
      isResubmission ? 200 : 201,
      isResubmission
        ? 'Bukti pembayaran berhasil diunggah ulang dan menunggu verifikasi'
        : 'Pembayaran berhasil dikirim dan menunggu verifikasi admin',
      fullData
    );
  } catch (error) {
    if (req.body.metode !== 'tunai') {
      deleteFileIfExists(uploadedBuktiPath);
    }
    return next(error);
  }
}

// GET /api/pembayaran?status=&q=&page=&limit=
async function getPembayaran(req, res, next) {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { page, limit, offset } = parsePagination(req.query);

    const where = {};

    if (status) {
      if (!VALID_PEMBAYARAN_STATUSES.includes(status)) {
        return sendError(res, 400, 'Filter status pembayaran harus menunggu, terverifikasi, atau ditolak');
      }
      where.status = status;
    }

    if (req.user.role !== 'admin') {
      where['$booking.user_id$'] = req.user.id;
    }

    if (q) {
      if (req.user.role === 'admin') {
        // REQ-23: Cari berdasarkan kode booking atau nama pelanggan
        where[Op.or] = [
          { '$booking.kode_booking$': { [Op.iLike]: `%${q}%` } },
          { '$booking.user.nama$': { [Op.iLike]: `%${q}%` } },
        ];
      } else {
        where['$booking.kode_booking$'] = { [Op.iLike]: `%${q}%` };
      }
    }

    const { count, rows } = await Pembayaran.findAndCountAll({
      where,
      include: getPembayaranIncludes(),
      order: [['updated_at', 'DESC']],
      limit,
      offset,
      subQuery: false,
      distinct: true,
    });

    return sendSuccess(res, 200, 'Daftar pembayaran berhasil dimuat', rows, {
      page,
      limit,
      total_data: count,
      total_pages: Math.ceil(count / limit) || 1,
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/pembayaran/:id/verify (Admin)
async function verifyPembayaran(req, res, next) {
  try {
    const pembayaranId = Number(req.params.id);
    if (!Number.isInteger(pembayaranId) || pembayaranId <= 0) {
      return sendError(res, 400, 'ID pembayaran tidak valid');
    }

    const targetStatus =
      typeof req.body.status === 'string' ? req.body.status.trim().toLowerCase() : '';
    const catatan_admin =
      typeof req.body.catatan_admin === 'string' ? req.body.catatan_admin.trim() : '';

    const errors = {};
    if (!VALID_VERIFY_STATUSES.includes(targetStatus)) {
      errors.status = 'Status verifikasi harus terverifikasi atau ditolak';
    }
    // REQ-23: Alasan wajib saat menolak
    if (targetStatus === 'ditolak' && !catatan_admin) {
      errors.catatan_admin = 'Alasan penolakan wajib diisi saat menolak pembayaran';
    }
    if (catatan_admin.length > 255) {
      errors.catatan_admin = 'Catatan admin maksimal 255 karakter';
    }

    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data verifikasi pembayaran tidak valid', errors);
    }

    const verifiedId = await sequelize.transaction(async (t) => {
      const pembayaran = await Pembayaran.findByPk(pembayaranId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!pembayaran) {
        const err = new Error('Data pembayaran tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      if (pembayaran.status !== 'menunggu') {
        const err = new Error(`Pembayaran sudah berstatus ${pembayaran.status} dan tidak dapat diverifikasi ulang`);
        err.statusCode = 409;
        throw err;
      }

      const booking = await Booking.findByPk(pembayaran.booking_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!booking) {
        const err = new Error('Data booking terkait tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      await pembayaran.update(
        {
          status: targetStatus,
          catatan_admin: catatan_admin || null,
        },
        { transaction: t }
      );

      // REQ-24 & Gambar 7: Sinkronkan status booking secara atomik
      const nextBookingStatus =
        targetStatus === 'terverifikasi' ? 'dikonfirmasi' : 'menunggu_pembayaran';
      await booking.update({ status: nextBookingStatus }, { transaction: t });

      return pembayaran.id;
    });

    const fullData = await Pembayaran.findByPk(verifiedId, {
      include: getPembayaranIncludes(),
    });

    const message =
      targetStatus === 'terverifikasi'
        ? 'Pembayaran diterima dan booking telah dikonfirmasi'
        : 'Pembayaran ditolak; pelanggan dapat mengunggah ulang bukti pembayaran';

    return sendSuccess(res, 200, message, fullData);
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/pembayaran/:id (Pelanggan: hapus pembayaran menunggu & pulihkan status booking)
async function deletePembayaran(req, res, next) {
  try {
    const pembayaranId = Number(req.params.id);
    if (!Number.isInteger(pembayaranId) || pembayaranId <= 0) {
      return sendError(res, 400, 'ID pembayaran tidak valid');
    }

    let buktiToDelete = null;

    await sequelize.transaction(async (t) => {
      const pembayaran = await Pembayaran.findByPk(pembayaranId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!pembayaran) {
        const err = new Error('Data pembayaran tidak ditemukan');
        err.statusCode = 404;
        throw err;
      }

      const booking = await Booking.findByPk(pembayaran.booking_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!booking || booking.user_id !== req.user.id) {
        const err = new Error('Anda tidak memiliki hak akses untuk menghapus pembayaran ini');
        err.statusCode = 403;
        throw err;
      }

      if (pembayaran.status !== 'menunggu') {
        const err = new Error('Hanya pembayaran yang masih berstatus menunggu yang dapat dihapus');
        err.statusCode = 409;
        throw err;
      }

      buktiToDelete = pembayaran.bukti_transfer;

      await pembayaran.destroy({ transaction: t });

      // REQ-26: Kembalikan status booking dari menunggu_verifikasi ke menunggu_pembayaran secara atomik
      if (booking.status === 'menunggu_verifikasi') {
        await booking.update({ status: 'menunggu_pembayaran' }, { transaction: t });
      }
    });

    deleteFileIfExists(buktiToDelete);

    return sendSuccess(
      res,
      200,
      'Pembayaran berhasil dihapus dan status booking dikembalikan ke menunggu_pembayaran'
    );
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createOrResubmitPembayaran,
  getPembayaran,
  verifyPembayaran,
  deletePembayaran,
};