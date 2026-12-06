'use strict';

const crypto = require('node:crypto');
const { STATUS } = require('../constants');
const { Validator, normaliseRoll, ROLL_RE } = require('../lib/validate');
const { badRequest, conflict, forbidden, notFound } = require('../lib/errors');
const { overlaps, startMs } = require('../lib/time');
const { transaction } = require('../db');
const { EVENT_SELECT, computeStatus, getEventRow, serializeEvent } = require('./events');

// No 0/O/1/I so codes are easy to read out at a check-in desk. All characters are valid Code-39 symbols.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRegCode(db) {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = 'FF26-';
    for (let i = 0; i < 6; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
    if (!db.prepare('SELECT 1 FROM registrations WHERE reg_code = ?').get(code)) return code;
  }
  throw new Error('Could not allocate a unique registration code');
}

const REG_SELECT = `
SELECT r.id, r.reg_code, r.event_id, r.team_name, r.participant_count, r.amount_paid, r.payment_status, r.created_at,
       u.id AS user_id, u.name AS leader_name, u.roll_no AS leader_roll, u.email AS leader_email,
       u.department AS leader_dept, w.position AS placement
FROM registrations r
JOIN users u ON u.id = r.user_id
LEFT JOIN winners w ON w.registration_id = r.id`;

function serializeRegistration(row, members, extra = {}) {
  return {
    id: row.id,
    regCode: row.reg_code,
    eventId: row.event_id,
    teamName: row.team_name,
    participantCount: row.participant_count,
    amountPaid: row.amount_paid,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    placement: row.placement ?? null,
    leader: {
      id: row.user_id,
      name: row.leader_name,
      rollNo: row.leader_roll,
      email: row.leader_email,
      department: row.leader_dept,
    },
    members: (members || []).map((m) => ({ name: m.name, rollNo: m.roll_no })),
    ...extra,
  };
}

function groupMembers(rows) {
  const map = new Map();
  for (const m of rows) {
    if (!map.has(m.registration_id)) map.set(m.registration_id, []);
    map.get(m.registration_id).push(m);
  }
  return map;
}

/** Events (rows) the user is registered for that overlap `ev`, excluding `ev` itself. */
function findConflicts(db, userId, ev) {
  const rows = db
    .prepare(
      `SELECT e.* FROM events e JOIN registrations r ON r.event_id = e.id
       WHERE r.user_id = ? AND e.id != ?`,
    )
    .all(userId, ev.id);
  return rows.filter((other) => overlaps(ev, other)).map((o) => ({ id: o.id, title: o.title }));
}

/** Validates the teammates array for a team entry. Returns normalised [{name, rollNo}]. */
function parseTeammates(raw, ev, user) {
  if (ev.team_size === 1) {
    if (Array.isArray(raw) && raw.length) throw badRequest('This is a solo event – teammates are not allowed');
    return [];
  }
  if (!Array.isArray(raw)) throw badRequest('Teammates are required for team events', { teammates: 'Add your teammates' });
  const max = ev.team_size - 1;
  if (raw.length < 1 || raw.length > max) {
    throw badRequest(`A team needs 2 to ${ev.team_size} members including you`, {
      teammates: `Add between 1 and ${max} teammate${max > 1 ? 's' : ''}`,
    });
  }
  const errors = {};
  const seen = new Set([normaliseRoll(user.roll_no ?? user.rollNo)]);
  const out = [];
  raw.forEach((t, i) => {
    const v = new Validator(t);
    const name = v.text('name', { label: 'Name', min: 2, max: 60 });
    let rollNo = v.text('rollNo', { label: 'Roll number', max: 20 });
    if (rollNo !== undefined) {
      if (!ROLL_RE.test(rollNo)) v.fail('rollNo', 'Roll number must be 4–20 letters/digits');
      else rollNo = normaliseRoll(rollNo);
    }
    if (rollNo && !v.errors.rollNo) {
      if (seen.has(rollNo)) v.fail('rollNo', `${rollNo} appears more than once in this team`);
      seen.add(rollNo);
    }
    for (const [k, msg] of Object.entries(v.errors)) errors[`teammates.${i}.${k}`] = msg;
    out.push({ name, rollNo });
  });
  if (Object.keys(errors).length) throw badRequest('Please check the teammate details', errors);
  return out;
}

function registerForEvent(db, { eventId, user, body }) {
  const v = new Validator(body);
  const teamNameRaw = v.text('teamName', { label: 'Team name', min: 2, max: 40, optional: true });
  v.done();

  return transaction(db, () => {
    const ev = getEventRow(db, eventId);
    if (!ev) throw notFound('Event not found');

    const status = computeStatus(ev, Number(ev.participants));
    if (status === STATUS.COMPLETED) throw conflict('This event has already finished');
    if (Date.now() >= startMs(ev)) throw conflict('Registration is closed – the event has already started');

    if (db.prepare('SELECT 1 FROM registrations WHERE event_id = ? AND user_id = ?').get(eventId, user.id)) {
      throw conflict('You are already registered for this event');
    }
    // The student may already be listed as someone else's teammate.
    if (db.prepare('SELECT 1 FROM team_members WHERE event_id = ? AND roll_no = ?').get(eventId, user.roll_no)) {
      throw conflict('You are already part of another team for this event');
    }

    const teammates = parseTeammates(body && body.teammates, ev, user);

    // Teammates must not already be registered (as leader or as member) for this event.
    const dupes = [];
    teammates.forEach((t, i) => {
      const asLeader = db
        .prepare(
          `SELECT 1 FROM registrations r JOIN users u ON u.id = r.user_id WHERE r.event_id = ? AND u.roll_no = ?`,
        )
        .get(eventId, t.rollNo);
      const asMember = db.prepare('SELECT 1 FROM team_members WHERE event_id = ? AND roll_no = ?').get(eventId, t.rollNo);
      if (asLeader || asMember) dupes.push([i, t.rollNo]);
    });
    if (dupes.length) {
      const details = {};
      for (const [i, roll] of dupes) details[`teammates.${i}.rollNo`] = `${roll} is already registered for this event`;
      throw conflict(`${dupes.map((d) => d[1]).join(', ')} already registered for this event`, details);
    }

    const count = 1 + teammates.length;
    const taken = Number(ev.participants);
    const left = ev.capacity - taken;
    if (left <= 0) throw conflict('This event is full');
    if (count > left) throw conflict(`Only ${left} spot${left === 1 ? '' : 's'} left – your team of ${count} doesn't fit`);

    const code = generateRegCode(db);
    const teamName = ev.team_size > 1 ? teamNameRaw || `${user.name.split(' ')[0]}'s Team` : null;
    const amount = ev.fee; // fee is charged once per registration (demo payment – no gateway involved)
    const info = db
      .prepare(
        `INSERT INTO registrations (reg_code, event_id, user_id, team_name, participant_count, amount_paid, payment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(code, eventId, user.id, teamName, count, amount, amount > 0 ? 'paid' : 'free');
    const regId = Number(info.lastInsertRowid);
    const insertMember = db.prepare('INSERT INTO team_members (registration_id, event_id, name, roll_no) VALUES (?, ?, ?, ?)');
    for (const t of teammates) insertMember.run(regId, eventId, t.name, t.rollNo);

    const conflicts = findConflicts(db, user.id, ev);
    return { registration: getMyRegistration(db, regId), conflicts };
  });
}

function getMyRegistration(db, regId) {
  const row = db.prepare(`${REG_SELECT} WHERE r.id = ?`).get(regId);
  const members = db.prepare('SELECT * FROM team_members WHERE registration_id = ?').all(regId);
  const ev = getEventRow(db, row.event_id);
  return serializeRegistration(row, members, { event: serializeEvent(ev, { myRegistrationId: regId }) });
}

/** A student's registrations with event details and clash information. */
function listMyRegistrations(db, userId) {
  const rows = db.prepare(`${REG_SELECT} WHERE r.user_id = ? ORDER BY r.created_at DESC`).all(userId);
  const members = groupMembers(
    db
      .prepare(
        `SELECT tm.* FROM team_members tm JOIN registrations r ON r.id = tm.registration_id WHERE r.user_id = ?`,
      )
      .all(userId),
  );
  const events = new Map(
    db
      .prepare(`${EVENT_SELECT} WHERE e.id IN (SELECT event_id FROM registrations WHERE user_id = ?)`)
      .all(userId)
      .map((e) => [e.id, e]),
  );
  const nowMs = Date.now();
  return rows
    .map((row) => {
      const evRow = events.get(row.event_id);
      const clashes = [...events.values()]
        .filter((o) => o.id !== evRow.id && overlaps(evRow, o))
        .map((o) => ({ id: o.id, title: o.title }));
      return serializeRegistration(row, members.get(row.id), {
        event: serializeEvent(evRow, { nowMs, myRegistrationId: row.id }),
        conflict: clashes.length > 0,
        conflictsWith: clashes,
      });
    })
    .sort((a, b) => (a.event.startTime < b.event.startTime ? -1 : a.event.startTime > b.event.startTime ? 1 : 0));
}

/** Organiser view: every entry for one event. */
function listEventRegistrations(db, eventId) {
  if (!getEventRow(db, eventId)) throw notFound('Event not found');
  const rows = db.prepare(`${REG_SELECT} WHERE r.event_id = ? ORDER BY r.created_at, r.id`).all(eventId);
  const members = groupMembers(db.prepare('SELECT * FROM team_members WHERE event_id = ?').all(eventId));
  return rows.map((row) => serializeRegistration(row, members.get(row.id)));
}

function cancelRegistration(db, user, regId) {
  const reg = db.prepare('SELECT * FROM registrations WHERE id = ?').get(regId);
  if (!reg) throw notFound('Registration not found');
  if (reg.user_id !== user.id) throw forbidden('You can only cancel your own registration');
  const ev = getEventRow(db, reg.event_id);
  if (Date.now() >= startMs(ev)) throw conflict('You can no longer cancel – the event has started');
  db.prepare('DELETE FROM registrations WHERE id = ?').run(regId); // team members cascade
}

module.exports = {
  registerForEvent,
  listMyRegistrations,
  listEventRegistrations,
  cancelRegistration,
  findConflicts,
};
