'use strict';

const { CATEGORIES } = require('../constants');
const { notFound } = require('../lib/errors');
const { toCsv } = require('../lib/csv');
const { EVENT_SELECT, getEventRow, serializeEvent } = require('./events');
const { listEventRegistrations } = require('./registrations');

/** KPI cards + breakdowns for the organiser dashboard. */
function getAnalytics(db) {
  const totals = db
    .prepare(
      `SELECT COUNT(*) AS registrations,
              COALESCE(SUM(participant_count), 0) AS participants,
              COALESCE(SUM(amount_paid), 0) AS revenue
       FROM registrations`,
    )
    .get();
  const totalEvents = db.prepare('SELECT COUNT(*) AS n FROM events').get().n;

  // "Top department" = department whose students made the most registrations.
  const top = db
    .prepare(
      `SELECT u.department AS name, COUNT(*) AS registrations
       FROM registrations r JOIN users u ON u.id = r.user_id
       GROUP BY u.department ORDER BY registrations DESC, name ASC LIMIT 1`,
    )
    .get();

  const byCategoryRows = db
    .prepare(
      `SELECT e.category, COUNT(r.id) AS registrations, COALESCE(SUM(r.amount_paid), 0) AS revenue
       FROM events e LEFT JOIN registrations r ON r.event_id = e.id GROUP BY e.category`,
    )
    .all();
  const byCategory = CATEGORIES.map((category) => {
    const row = byCategoryRows.find((r) => r.category === category);
    return { category, registrations: row ? row.registrations : 0, revenue: row ? row.revenue : 0 };
  });

  const revenueByEvent = new Map(
    db
      .prepare('SELECT event_id, COALESCE(SUM(amount_paid), 0) AS revenue FROM registrations GROUP BY event_id')
      .all()
      .map((r) => [r.event_id, r.revenue]),
  );
  const nowMs = Date.now();
  const events = db
    .prepare(`${EVENT_SELECT} ORDER BY e.start_time, e.id`)
    .all()
    .map((row) => {
      const e = serializeEvent(row, { nowMs });
      return {
        id: e.id,
        title: e.title,
        category: e.category,
        startTime: e.startTime,
        status: e.status,
        capacity: e.capacity,
        registered: e.registered,
        registrationCount: e.registrationCount,
        revenue: revenueByEvent.get(e.id) || 0,
      };
    });

  return {
    totalEvents,
    totalRegistrations: totals.registrations,
    totalParticipants: totals.participants,
    revenue: totals.revenue,
    topDepartment: top ? { name: top.name, registrations: top.registrations } : null,
    byCategory,
    events,
  };
}

const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'event';

/** CSV with one row per participant (team leader + each teammate). */
function exportParticipantsCsv(db, eventId) {
  const row = getEventRow(db, eventId);
  if (!row) throw notFound('Event not found');
  const regs = listEventRegistrations(db, eventId);

  const headers = [
    'Registration ID',
    'Event',
    'Team Name',
    'Role',
    'Name',
    'Roll No',
    'Email',
    'Department',
    'Fee Paid (INR)',
    'Payment Status',
    'Registered At',
  ];
  const rows = [];
  for (const r of regs) {
    const common = [r.regCode, row.title, r.teamName || ''];
    const tail = [r.amountPaid, r.paymentStatus, r.createdAt];
    rows.push([...common, 'Leader', r.leader.name, r.leader.rollNo, r.leader.email, r.leader.department, ...tail]);
    for (const m of r.members) rows.push([...common, 'Member', m.name, m.rollNo, '', '', '', '', '']);
  }
  return { filename: `${slug(row.title)}-participants.csv`, csv: toCsv(headers, rows) };
}

module.exports = { getAnalytics, exportParticipantsCsv };
