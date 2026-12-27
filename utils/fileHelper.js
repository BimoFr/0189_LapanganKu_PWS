const path = require('path');
const crypto = require('crypto');
const { supabase, SUPABASE_STORAGE_BUCKET } = require('../config/supabase');

async function uploadFileToStorage(file, subFolder, prefix) {
  if (!file || !file.buffer) {
    return null;
  }

  if (!supabase) {
    const err = new Error(
      'Konfigurasi Supabase Storage belum lengkap (periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY)'
    );
    err.statusCode = 500;
    throw err;
  }

  const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const storagePath = `${subFolder}/${prefix}-${uniqueSuffix}${ext}`;

  const { error } = await supabase.storage
    .from(SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    console.error('[STORAGE] Gagal mengunggah file ke Supabase:', error.message);
    const err = new Error(`Gagal mengunggah berkas ke cloud storage: ${error.message}`);
    err.statusCode = 500;
    throw err;
  }

  const { data } = supabase.storage.from(SUPABASE_STORAGE_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

async function deleteFileIfExists(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string' || !supabase) {
    return;
  }

  const publicMarker = `/storage/v1/object/public/${SUPABASE_STORAGE_BUCKET}/`;
  const markerIndex = fileUrl.indexOf(publicMarker);

  if (markerIndex === -1) {
    return;
  }

  const storagePath = decodeURIComponent(fileUrl.slice(markerIndex + publicMarker.length));
  if (!storagePath) {
    return;
  }

  try {
    const { error } = await supabase.storage
      .from(SUPABASE_STORAGE_BUCKET)
      .remove([storagePath]);

    if (error) {
      console.error(`[STORAGE] Gagal menghapus file ${storagePath}:`, error.message);
    }
  } catch (err) {
    console.error(`[STORAGE] Exception saat menghapus file ${storagePath}:`, err.message);
  }
}

module.exports = {
  uploadFileToStorage,
  deleteFileIfExists,
};