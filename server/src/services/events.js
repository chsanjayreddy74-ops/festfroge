'use strict';

const { CATEGORIES, FILLING_FAST_RATIO, STATUS } = require('../constants');
const { Validator } = require('../lib/validate');
const { badRequest, conflict, notFound } = require('../lib/errors');
const { endMs, startMs, toLocalIso } = require('../lib/time');
const { transaction } = require('../db');

/** Event row + live participant/entry counts + "has published results" flag. */
const EVENT_SELECT = `
SELECT e.*,
       COALESCE(r.participants, 0) AS participants,
       COALESCE(r.entries, 0)      AS entries,
       EXISTS (SELECT 1 FROM winners w WHERE w.event_id = e.id) AS has_results
FROM events e
LEFT JOIN (
  SELECT event_id, SUM(participant_count) AS participants, COUNT(*) AS entries
  FROM registrations GROUP BY event_id
) r ON r.event_id = e.id`;

/**
 * Automatic status badge:
 *  Completed    – the event has finished
 *  Closed       – it has started, or there is no room left for another entry
 *  Filling Fast – at least 70% of capacity is taken
 *  Open         – otherwise
 */
function computeStatus(ev, participants, nowMs = Date.now()) {
  if (nowMs >= endMs(ev)) return STATUS.COMPLETED;
  const minEntry = ev.team_size > 1 ? 2 : 1; // a team needs at least two people
  if (nowMs >= startMs(ev) || ev.capacity - participants < minEntry) return STATUS.CLOSED;
  if (participants / ev.capacity >= FILLING_FAST_RATIO) return STATUS.FILLING_FAST;
  return STATUS.OPEN;
}

function serializeEvent(row, { nowMs = Date.now(), myRegistrationId = null } = {}) {
  const participants = Number(row.participants) || 0;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    venue: row.venue,
    startTime: row.start_time,
    endTime: toLocalIso(new Date(endMs(row))),
    durationMin: row.duration_min,
    teamSize: row.team_size,
    isTeam: row.team_size > 1,
    fee: row.fee,
    isFree: row.fee === 0,
    capacity: row.capacity,
    registered: participants,
    registrationCount: Number(row.entries) || 0,
    spotsLeft: Math.max(0, row.capacity - participants),
    status: computeStatus(row, participants, nowMs),
    hasResults: Boolean(row.has_results),
    myRegistrationId,
  };
}

/** Map of eventId -> registrationId for a student. */
function registrationIdsByEvent(db, userId) {
  const map = new Map();
  if (!userId) return map;
  for (const r of db.prepare('SELECT id, event_id FROM registrations WHERE user_id = ?').all(userId)) {
    map.set(r.event_id, r.id);
  }
  return map;
}

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

function listEvents(db, { category, day, q, userId } = {}) {
  const where = [];
  const params = [];
  if (category) {
    where.push('e.category = ?');
    params.push(category);
  }
  if (day) {
    where.push('substr(e.start_time, 1, 10) = ?');
    params.push(day);
  }
  if (q) {
    const like = `%${escapeLike(q.toLowerCase())}%`;
    where.push(
      "(lower(e.title) LIKE ? ESCAPE '\\' OR lower(e.description) LIKE ? ESCAPE '\\' OR lower(e.venue) LIKE ? ESCAPE '\\' OR lower(e.category) LIKE ? ESCAPE '\\')",
    );
    params.push(like, like, like, like);
  }
  const sql = `${EVENT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY e.start_time, e.id`;
  const rows = db.prepare(sql).all(...params);
  const mine = registrationIdsByEvent(db, userId);
  const nowMs = Date.now();
  return rows.map((row) => serializeEvent(row, { nowMs, myRegistrationId: mine.get(row.id) ?? null }));
}

function getEventRow(db, id) {
  return db.prepare(`${EVENT_SELECT} WHERE e.id = ?`).get(id);
}

function getEvent(db, id, userId) {
  const row = getEventRow(db, id);
  if (!row) throw notFound('Event not found');
  const mine = registrationIdsByEvent(db, userId);
  return serializeEvent(row, { myRegistrationId: mine.get(id) ?? null });
}

function parseEventInput(body) {
  const v = new Validator(body);
  const input = {
    title: v.text('title', { label: 'Title', min: 3, max: 100 }),
    category: v.oneOf('category', CATEGORIES, { label: 'Category' }),
    description: v.text('description', { label: 'Description', min: 0, max: 1500, optional: true }),
    venue: v.text('venue', { label: 'Venue', min: 2, max: 100 }),
    startTime: v.datetime('startTime', { label: 'Date & time' }),
    durationMin: v.int('durationMin', { label: 'Duration (minutes)', min: 15, max: 720, fallback: 60 }),
    teamSize: v.int('teamSize', { label: 'Team size limit', min: 1, max: 10, fallback: 1 }),
    fee: v.int('fee', { label: 'Registration fee', min: 0, max: 100000, fallback: 0 }),
    capacity: v.int('capacity', { label: 'Capacity', min: 1, max: 5000 }),
  };
  if (input.teamSize && input.capacity && input.teamSize > input.capacity) {
    v.fail('capacity', 'Capacity must be at least the team size');
  }
  v.done();
  return input;
}

function createEvent(db, body, userId) {
  const e = parseEventInput(body);
  const info = db
    .prepare(
      `INSERT INTO events (title, category, description, venue, start_time, duration_min, team_size, fee, capacity, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(e.title, e.category, e.description, e.venue, e.startTime, e.durationMin, e.teamSize, e.fee, e.capacity, userId);
  return getEvent(db, Number(info.lastInsertRowid));
}

function updateEvent(db, id, body) {
  const e = parseEventInput(body);
  return transaction(db, () => {
    const current = getEventRow(db, id);
    if (!current) throw notFound('Event not found');

    // Don't let an edit invalidate entries that already exist.
    const biggestTeam =
      db.prepare('SELECT COALESCE(MAX(participant_count), 0) AS n FROM registrations WHERE event_id = ?').get(id).n || 0;
    const errors = {};
    if (e.capacity < current.participants) {
      errors.capacity = `Already ${current.participants} participants registered – capacity can't be lower`;
    }
    if (e.teamSize < biggestTeam) {
      errors.teamSize = `A registered team already has ${biggestTeam} members – limit can't be lower`;
    }
    if (current.team_size === 1 && e.teamSize > 1 && current.entries > 0) {
      errors.teamSize = 'Solo registrations already exist – this event can no longer become a team event';
    }
    if (Object.keys(errors).length) throw conflict('Edit conflicts with existing registrations', errors);

    db.prepare(
      `UPDATE events SET title = ?, category = ?, description = ?, venue = ?, start_time = ?, duration_min = ?,
         team_size = ?, fee = ?, capacity = ? WHERE id = ?`,
    ).run(e.title, e.category, e.description, e.venue, e.startTime, e.durationMin, e.teamSize, e.fee, e.capacity, id);
    return getEvent(db, id);
  });
}

function deleteEvent(db, id) {
  const info = db.prepare('DELETE FROM events WHERE id = ?').run(id); // registrations/winners cascade
  if (!info.changes) throw notFound('Event not found');
}

/** Validates the optional list filters from the query string. */
function parseListFilters(query) {
  const filters = {};
  if (query.category) {
    if (!CATEGORIES.includes(query.category)) throw badRequest(`category must be one of: ${CATEGORIES.join(', ')}`);
    filters.category = query.category;
  }
  if (query.day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(query.day)) throw badRequest('day must be formatted YYYY-MM-DD');
    filters.day = query.day;
  }
  if (query.q) {
    if (typeof query.q !== 'string') throw badRequest('q must be text');
    filters.q = query.q.trim().slice(0, 100);
  }
  return filters;
}

module.exports = {
  EVENT_SELECT,
  computeStatus,
  serializeEvent,
  registrationIdsByEvent,
  listEvents,
  getEvent,
  getEventRow,
  createEvent,
  updateEvent,
  deleteEvent,
  parseListFilters,
};
