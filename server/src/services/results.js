'use strict';

const { POINTS, STATUS } = require('../constants');
const { badRequest, conflict, notFound } = require('../lib/errors');
const { transaction } = require('../db');
const { computeStatus, getEventRow } = require('./events');

/**
 * Publishes (replaces) the podium for a completed event.
 * body: { winners: [{ position: 1|2|3, registrationId }] }  – positions must be contiguous from 1st.
 */
function publishWinners(db, eventId, body) {
  const list = body && body.winners;
  if (!Array.isArray(list) || list.length < 1 || list.length > 3) {
    throw badRequest('Provide between one and three winners', { winners: 'Select at least the 1st place winner' });
  }
  const positions = [];
  const regIds = [];
  for (const w of list) {
    const position = Number(w && w.position);
    const registrationId = Number(w && w.registrationId);
    if (![1, 2, 3].includes(position)) throw badRequest('Winner position must be 1, 2 or 3');
    if (!Number.isInteger(registrationId) || registrationId <= 0) throw badRequest('Invalid registration selected');
    positions.push(position);
    regIds.push(registrationId);
  }
  if (new Set(positions).size !== positions.length) throw badRequest('Each position can only be awarded once');
  if (new Set(regIds).size !== regIds.length) throw badRequest('The same entry cannot win two positions');
  const sorted = [...positions].sort();
  if (sorted.some((p, i) => p !== i + 1)) throw badRequest('Positions must start at 1st place with no gaps');

  return transaction(db, () => {
    const ev = getEventRow(db, eventId);
    if (!ev) throw notFound('Event not found');
    if (computeStatus(ev, Number(ev.participants)) !== STATUS.COMPLETED) {
      throw conflict('Winners can only be published once the event is completed');
    }
    const check = db.prepare('SELECT 1 FROM registrations WHERE id = ? AND event_id = ?');
    for (const id of regIds) {
      if (!check.get(id, eventId)) throw badRequest('Selected entry is not registered for this event');
    }
    const publishedAt = new Date().toISOString();
    db.prepare('DELETE FROM winners WHERE event_id = ?').run(eventId);
    const insert = db.prepare(
      'INSERT INTO winners (event_id, position, registration_id, published_at) VALUES (?, ?, ?, ?)',
    );
    list.forEach((w) => insert.run(eventId, Number(w.position), Number(w.registrationId), publishedAt));
    return getEventWinners(db, eventId);
  });
}

function clearWinners(db, eventId) {
  if (!getEventRow(db, eventId)) throw notFound('Event not found');
  db.prepare('DELETE FROM winners WHERE event_id = ?').run(eventId);
}

const WINNER_SELECT = `
SELECT w.event_id, w.position, w.registration_id, w.published_at,
       r.reg_code, r.team_name, r.participant_count,
       u.name AS leader_name, u.department,
       e.title, e.category, e.venue, e.start_time, e.team_size
FROM winners w
JOIN registrations r ON r.id = w.registration_id
JOIN users u ON u.id = r.user_id
JOIN events e ON e.id = w.event_id`;

function toWinner(row, memberNames) {
  return {
    position: row.position,
    registrationId: row.registration_id,
    regCode: row.reg_code,
    // Team events are announced by team name, solo events by the student's name.
    label: row.team_size > 1 ? row.team_name || `${row.leader_name}'s team` : row.leader_name,
    leaderName: row.leader_name,
    department: row.department,
    members: [row.leader_name, ...(memberNames.get(row.registration_id) || [])],
    points: POINTS[row.position],
  };
}

function memberNameMap(db) {
  const map = new Map();
  for (const m of db.prepare('SELECT registration_id, name FROM team_members ORDER BY id').all()) {
    if (!map.has(m.registration_id)) map.set(m.registration_id, []);
    map.get(m.registration_id).push(m.name);
  }
  return map;
}

function getEventWinners(db, eventId) {
  const rows = db.prepare(`${WINNER_SELECT} WHERE w.event_id = ? ORDER BY w.position`).all(eventId);
  const names = memberNameMap(db);
  return rows.map((r) => toWinner(r, names));
}

/** Public "Leaderboard & Winners" payload. */
function getLeaderboard(db) {
  const rows = db.prepare(`${WINNER_SELECT} ORDER BY w.published_at DESC, w.event_id, w.position`).all();
  const names = memberNameMap(db);

  const podiums = new Map();
  const depts = new Map();
  for (const row of rows) {
    if (!podiums.has(row.event_id)) {
      podiums.set(row.event_id, {
        event: {
          id: row.event_id,
          title: row.title,
          category: row.category,
          venue: row.venue,
          startTime: row.start_time,
          isTeam: row.team_size > 1,
        },
        publishedAt: row.published_at,
        winners: [],
      });
    }
    const winner = toWinner(row, names);
    podiums.get(row.event_id).winners.push(winner);

    if (!depts.has(row.department)) {
      depts.set(row.department, { department: row.department, points: 0, gold: 0, silver: 0, bronze: 0 });
    }
    const d = depts.get(row.department);
    d.points += winner.points;
    if (row.position === 1) d.gold++;
    else if (row.position === 2) d.silver++;
    else d.bronze++;
  }

  const departments = [...depts.values()].sort(
    (a, b) => b.points - a.points || b.gold - a.gold || a.department.localeCompare(b.department),
  );
  return {
    podiums: [...podiums.values()], // most recently announced first
    departments,
    pointsScheme: POINTS,
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { publishWinners, clearWinners, getEventWinners, getLeaderboard };
