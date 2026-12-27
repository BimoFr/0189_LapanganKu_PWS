const path = require('path');
const multer = require('multer');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2 MB

function createMemoryUploader() {
  const storage = multer.memoryStorage();

  const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype) || !ALLOWED_EXTENSIONS.includes(ext)) {
      const err = new Error('Format berkas harus berupa gambar JPG atau PNG');
      err.statusCode = 400;
      return cb(err, false);
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: MAX_FILE_SIZE,
    },
  });
}

const uploadLapanganFoto = createMemoryUploader().single('foto');
const uploadBuktiTransfer = createMemoryUploader().single('bukti_transfer');

module.exports = {
  uploadLapanganFoto,
  uploadBuktiTransfer,
};