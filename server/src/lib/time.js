'use strict';

// Event times are stored as local wall-clock strings: "YYYY-MM-DDTHH:MM".
const LOCAL_ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const pad = (n) => String(n).padStart(2, '0');

function isValidLocalIso(s) {
  if (typeof s !== 'string') return false;
  const m = LOCAL_ISO.exec(s);
  if (!m) return false;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  // Reject rollovers such as 2026-02-31.
  return (
    date.getFullYear() === y &&
    date.getMonth() === mo - 1 &&
    date.getDate() === d &&
    date.getHours() === h &&
    date.getMinutes() === mi
  );
}

function parseLocalIso(s) {
  const [y, mo, d, h, mi] = LOCAL_ISO.exec(s).slice(1).map(Number);
  return new Date(y, mo - 1, d, h, mi);
}

function toLocalIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const startMs = (ev) => parseLocalIso(ev.start_time).getTime();
const endMs = (ev) => startMs(ev) + ev.duration_min * 60_000;

/** True when two events (DB rows) share any moment of time. Back-to-back events do not overlap. */
function overlaps(a, b) {
  return startMs(a) < endMs(b) && startMs(b) < endMs(a);
}

module.exports = { isValidLocalIso, parseLocalIso, toLocalIso, startMs, endMs, overlaps };
