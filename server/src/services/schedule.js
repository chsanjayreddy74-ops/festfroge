'use strict';

const { overlaps } = require('../lib/time');
const { EVENT_SELECT, registrationIdsByEvent, serializeEvent } = require('./events');

/**
 * Day-wise timeline: days -> time slots (events starting at the same time) -> events sorted by venue.
 * For a signed-in student, events they registered for are flagged, and registered events that overlap
 * each other are marked with `conflict` / `conflictsWith`.
 */
function buildSchedule(db, userId) {
  const rows = db.prepare(`${EVENT_SELECT} ORDER BY e.start_time, e.venue, e.id`).all();
  const mine = registrationIdsByEvent(db, userId);
  const nowMs = Date.now();

  const registeredRows = rows.filter((r) => mine.has(r.id));
  const clashes = new Map(); // eventId -> [{id,title}]
  for (const a of registeredRows) {
    for (const b of registeredRows) {
      if (a.id !== b.id && overlaps(a, b)) {
        if (!clashes.has(a.id)) clashes.set(a.id, []);
        clashes.get(a.id).push({ id: b.id, title: b.title });
      }
    }
  }

  const days = new Map(); // date -> Map(time -> events[])
  for (const row of rows) {
    const [date, time] = row.start_time.split('T');
    if (!days.has(date)) days.set(date, new Map());
    const slots = days.get(date);
    if (!slots.has(time)) slots.set(time, []);
    slots.get(time).push({
      ...serializeEvent(row, { nowMs, myRegistrationId: mine.get(row.id) ?? null }),
      registered: mine.has(row.id),
      conflict: clashes.has(row.id),
      conflictsWith: clashes.get(row.id) || [],
    });
  }

  const result = [...days.entries()].map(([date, slots], i) => ({
    date,
    dayNumber: i + 1,
    slots: [...slots.entries()].map(([time, events]) => ({ time, events })),
  }));
  return { days: result, conflictCount: clashes.size };
}

module.exports = { buildSchedule };
