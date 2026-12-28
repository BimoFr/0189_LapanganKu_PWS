const { Op, where: seqWhere, cast, col } = require('sequelize');
const { Lapangan, SlotJadwal } = require('../models');
const { sendSuccess, sendError } = require('../utils/response');
const {
  getTodayWibString,
  getFutureWibDateString,
  isValidDateString,
  normalizeTimeString,
  parsePagination,
} = require('../utils/dateTime');

const VALID_SLOT_FILTER_STATUSES = ['tersedia', 'dipesan', 'ditutup'];
const VALID_ADMIN_SLOT_STATUSES = ['tersedia', 'ditutup'];
const MAX_SLOT_DAYS_AHEAD = 92;

function validateSlotPayload(body) {
  const tanggal = typeof body.tanggal === 'string' ? body.tanggal.trim() : '';
  const jam_mulai = normalizeTimeString(body.jam_mulai);
  const jam_selesai = normalizeTimeString(body.jam_selesai);
  const harga = Number(body.harga);
  const status =
    typeof body.status === 'string' && body.status.trim() !== ''
      ? body.status.trim().toLowerCase()
      : 'tersedia';

  const errors = {};
  const todayWib = getTodayWibString();
  const maxDateWib = getFutureWibDateString(MAX_SLOT_DAYS_AHEAD);

  if (!tanggal) {
    errors.tanggal = 'Tanggal jadwal wajib diisi (format YYYY-MM-DD)';
  } else if (!isValidDateString(tanggal)) {
    errors.tanggal = 'Format tanggal tidak valid (gunakan YYYY-MM-DD)';
  } else if (tanggal < todayWib) {
    errors.tanggal = 'Tanggal jadwal tidak boleh berada di masa lalu';
  } else if (tanggal > maxDateWib) {
    errors.tanggal = `Tanggal jadwal maksimal ${MAX_SLOT_DAYS_AHEAD} hari ke depan (maksimal ${maxDateWib})`;
  }

  if (!jam_mulai) {
    errors.jam_mulai = 'Jam mulai tidak valid (gunakan format HH:mm atau HH:mm:ss)';
  }

  if (!jam_selesai) {
    errors.jam_selesai = 'Jam selesai tidak valid (gunakan format HH:mm atau HH:mm:ss)';
  }

  if (jam_mulai && jam_selesai && jam_selesai <= jam_mulai) {
    errors.jam_selesai = 'Jam selesai harus lebih besar dari jam mulai';
  }

  if (body.harga === undefined || body.harga === null || String(body.harga).trim() === '') {
    errors.harga = 'Harga slot wajib diisi';
  } else if (!Number.isInteger(harga) || harga <= 0) {
    errors.harga = 'Harga slot harus berupa bilangan bulat lebih dari 0';
  }

  if (!VALID_ADMIN_SLOT_STATUSES.includes(status)) {
    errors.status = 'Status slot yang dapat diatur admin hanya tersedia atau ditutup';
  }

  return {
    errors,
    data: {
      tanggal,
      jam_mulai,
      jam_selesai,
      harga,
      status,
    },
  };
}

async function hasOverlappingSlot(lapanganId, tanggal, jamMulai, jamSelesai, excludeSlotId = null) {
  const where = {
    lapangan_id: lapanganId,
    tanggal,
    jam_mulai: { [Op.lt]: jamSelesai },
    jam_selesai: { [Op.gt]: jamMulai },
  };

  if (excludeSlotId) {
    where.id = { [Op.ne]: excludeSlotId };
  }

  const existing = await SlotJadwal.findOne({ where });
  return Boolean(existing);
}

// GET /api/lapangan/:id/slots?tanggal=&status=&q=&page=&limit=
async function getSlotsByLapangan(req, res, next) {
  try {
    const lapanganId = Number(req.params.id);
    if (!Number.isInteger(lapanganId) || lapanganId <= 0) {
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(lapanganId);
    if (!lapangan || (req.user.role !== 'admin' && lapangan.status !== 'aktif')) {
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    const tanggal = typeof req.query.tanggal === 'string' ? req.query.tanggal.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const { page, limit, offset } = parsePagination(req.query);

    const where = { lapangan_id: lapanganId };

    if (tanggal) {
      if (!isValidDateString(tanggal)) {
        return sendError(res, 400, 'Format filter tanggal tidak valid (gunakan YYYY-MM-DD)');
      }
      where.tanggal = tanggal;
    }

    if (status) {
      if (!VALID_SLOT_FILTER_STATUSES.includes(status)) {
        return sendError(res, 400, 'Filter status slot harus tersedia, dipesan, atau ditutup');
      }
      where.status = status;
    }

    if (q) {
      where[Op.or] = [
        seqWhere(cast(col('jam_mulai'), 'TEXT'), { [Op.iLike]: `%${q}%` }),
        seqWhere(cast(col('jam_selesai'), 'TEXT'), { [Op.iLike]: `%${q}%` }),
      ];
    }

    const { count, rows } = await SlotJadwal.findAndCountAll({
      where,
      order: [
        ['tanggal', 'ASC'],
        ['jam_mulai', 'ASC'],
      ],
      limit,
      offset,
    });

    return sendSuccess(res, 200, 'Daftar slot jadwal berhasil dimuat', rows, {
      page,
      limit,
      total_data: count,
      total_pages: Math.ceil(count / limit) || 1,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/lapangan/:id/slots (Admin)
async function createSlot(req, res, next) {
  try {
    const lapanganId = Number(req.params.id);
    if (!Number.isInteger(lapanganId) || lapanganId <= 0) {
      return sendError(res, 400, 'ID lapangan tidak valid');
    }

    const lapangan = await Lapangan.findByPk(lapanganId);
    if (!lapangan) {
      return sendError(res, 404, 'Lapangan tidak ditemukan');
    }

    const { errors, data } = validateSlotPayload(req.body);
    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data slot jadwal tidak valid', errors);
    }

    // REQ-15: Tolak jadwal tumpang tindih
    const isOverlapping = await hasOverlappingSlot(
      lapanganId,
      data.tanggal,
      data.jam_mulai,
      data.jam_selesai
    );
    if (isOverlapping) {
      return sendError(res, 409, 'Slot jadwal bentrok atau tumpang tindih dengan jadwal yang sudah ada');
    }

    const created = await SlotJadwal.create({
      lapangan_id: lapanganId,
      ...data,
    });

    return sendSuccess(res, 201, 'Slot jadwal berhasil ditambahkan', created);
  } catch (error) {
    return next(error);
  }
}

// PUT /api/slots/:id (Admin)
async function updateSlot(req, res, next) {
  try {
    const slotId = Number(req.params.id);
    if (!Number.isInteger(slotId) || slotId <= 0) {
      return sendError(res, 400, 'ID slot tidak valid');
    }

    const slot = await SlotJadwal.findByPk(slotId);
    if (!slot) {
      return sendError(res, 404, 'Slot jadwal tidak ditemukan');
    }

    // REQ-15: Slot berstatus dipesan tidak boleh diubah
    if (slot.status === 'dipesan') {
      return sendError(res, 409, 'Slot yang sudah dipesan tidak dapat diubah');
    }

    const payload = {
      tanggal: req.body.tanggal !== undefined ? req.body.tanggal : slot.tanggal,
      jam_mulai: req.body.jam_mulai !== undefined ? req.body.jam_mulai : slot.jam_mulai,
      jam_selesai: req.body.jam_selesai !== undefined ? req.body.jam_selesai : slot.jam_selesai,
      harga: req.body.harga !== undefined ? req.body.harga : slot.harga,
      status: req.body.status !== undefined ? req.body.status : slot.status,
    };

    const { errors, data } = validateSlotPayload(payload);
    if (Object.keys(errors).length > 0) {
      return sendError(res, 400, 'Data pembaruan slot tidak valid', errors);
    }

    const isOverlapping = await hasOverlappingSlot(
      slot.lapangan_id,
      data.tanggal,
      data.jam_mulai,
      data.jam_selesai,
      slot.id
    );
    if (isOverlapping) {
      return sendError(res, 409, 'Slot jadwal bentrok atau tumpang tindih dengan jadwal lain');
    }

    await slot.update(data);

    return sendSuccess(res, 200, 'Slot jadwal berhasil diperbarui', slot);
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/slots/:id (Admin)
async function deleteSlot(req, res, next) {
  try {
    const slotId = Number(req.params.id);
    if (!Number.isInteger(slotId) || slotId <= 0) {
      return sendError(res, 400, 'ID slot tidak valid');
    }

    const slot = await SlotJadwal.findByPk(slotId);
    if (!slot) {
      return sendError(res, 404, 'Slot jadwal tidak ditemukan');
    }

    // REQ-15: Slot berstatus dipesan tidak boleh dihapus
    if (slot.status === 'dipesan') {
      return sendError(res, 409, 'Slot yang sudah dipesan tidak dapat dihapus');
    }

    await slot.destroy();

    return sendSuccess(res, 200, 'Slot jadwal berhasil dihapus');
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getSlotsByLapangan,
  createSlot,
  updateSlot,
  deleteSlot,
};