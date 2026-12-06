// Event times are local wall-clock strings: "YYYY-MM-DDTHH:MM" (also the <input type="datetime-local"> format).

export function parseLocal(iso) {
  const [d, t = '00:00'] = iso.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [h, mi] = t.split(':').map(Number);
  return new Date(y, m - 1, day, h, mi);
}

export const fmtDate = (iso) =>
  parseLocal(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export const fmtLongDate = (iso) =>
  parseLocal(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export const fmtTime = (iso) =>
  parseLocal(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();

export const fmtRange = (startIso, endIso) => `${fmtTime(startIso)} – ${fmtTime(endIso)}`;

export const fmtDateTime = (iso) => `${fmtDate(iso)}, ${fmtTime(iso)}`;

export const fmtMoney = (n) => (n === 0 ? 'Free' : `₹${Number(n).toLocaleString('en-IN')}`);

export const fmtStamp = (isoUtc) =>
  new Date(isoUtc).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** "2d 3h", "5h 12m", "12m" – time until a future instant. */
export function fmtCountdown(ms) {
  if (ms <= 0) return 'now';
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(m, 1)}m`;
}

/** Distinct dates ("YYYY-MM-DD") of a list of events, ascending. */
export const distinctDays = (events) => [...new Set(events.map((e) => e.startTime.slice(0, 10)))].sort();

export const teamLabel = (event) => (event.isTeam ? `Team of 2–${event.teamSize}` : 'Solo');

export const ordinal = (n) => ({ 1: '1st', 2: '2nd', 3: '3rd' })[n] || `${n}th`;
export const medal = (n) => ({ 1: '🥇', 2: '🥈', 3: '🥉' })[n] || '🏅';
