const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

function getTodayWibString() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function getFutureWibDateString(daysAhead) {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  wib.setUTCDate(wib.getUTCDate() + daysAhead);
  return wib.toISOString().slice(0, 10);
}

function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;

  const [year, month, day] = dateStr.split('-').map(Number);
  const dateObj = new Date(Date.UTC(year, month - 1, day));

  return (
    dateObj.getUTCFullYear() === year &&
    dateObj.getUTCMonth() === month - 1 &&
    dateObj.getUTCDate() === day
  );
}

function normalizeTimeString(timeStr) {
  if (typeof timeStr !== 'string') return null;
  const trimmed = timeStr.trim();
  const match = TIME_REGEX.exec(trimmed);
  if (!match) return null;

  const hours = match[1];
  const minutes = match[2];
  const seconds = match[3] || '00';
  return `${hours}:${minutes}:${seconds}`;
}

function parsePagination(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  // NFR 5.1: pemuatan daftar bertahap maksimal 20 data per halaman
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 20);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

module.exports = {
  getTodayWibString,
  getFutureWibDateString,
  isValidDateString,
  normalizeTimeString,
  parsePagination,
};