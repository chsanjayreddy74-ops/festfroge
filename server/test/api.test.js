'use strict';

// End-to-end API tests: real HTTP against an in-memory, freshly seeded database.
// Run with:  npm test
const test = require('node:test');
const assert = require('node:assert/strict');

const baseConfig = require('../src/config');
const { openDatabase } = require('../src/db');
const { seedIfEmpty } = require('../src/seed');
const { createApp } = require('../src/app');

const config = {
  ...baseConfig,
  bcryptRounds: 4,
  organiserCode: 'TEST-CODE',
  collegeEmailDomain: '',
  rateLimit: { windowMs: 60_000, max: 10_000 },
};

let server;
let url;
let db;

test.before(async () => {
  db = openDatabase(':memory:');
  seedIfEmpty(db, config);
  const app = createApp({ db, config });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  url = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  db.close();
});

async function call(method, path, { token, body, raw } = {}) {
  const res = await fetch(url + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  return { status: res.status, body: json };
}

const login = async (identifier, password) => (await call('POST', '/api/auth/login', { body: { identifier, password } })).body;
const organiserToken = async () => (await login('admin@festforge.edu', 'Admin@123')).token;
const demoStudent = async () => login('student@festforge.edu', 'Student@123');

const futureIso = (days, hour = 10) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
};

const eventPayload = (over = {}) => ({
  title: 'Test Quiz',
  category: 'Technical',
  description: 'A quiz',
  venue: 'Room 1',
  startTime: futureIso(5),
  durationMin: 60,
  teamSize: 1,
  fee: 0,
  capacity: 3,
  ...over,
});

async function newStudent(n) {
  const r = await call('POST', '/api/auth/register', {
    body: { name: `Test Student ${n}`, email: `t${n}@x.edu`, rollNo: `99TS${1000 + n}`, department: 'ECE', password: 'Passw0rdX' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}

// ------------------------------------------------------------------------------------------------ auth ----------
test('auth: register, duplicate detection, validation, login by e-mail and roll number', async () => {
  const ok = await call('POST', '/api/auth/register', {
    body: { name: 'Ravi Kumar', email: 'Ravi@Example.edu', rollNo: '24cs7777', department: 'CSE', password: 'Secret123' },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'student');
  assert.equal(ok.body.user.email, 'ravi@example.edu');
  assert.equal(ok.body.user.rollNo, '24CS7777');
  assert.ok(ok.body.token);
  assert.equal('password_hash' in ok.body.user, false);

  const dupEmail = await call('POST', '/api/auth/register', {
    body: { name: 'Other', email: 'ravi@example.edu', rollNo: '24CS8888', department: 'CSE', password: 'Secret123' },
  });
  assert.equal(dupEmail.status, 409);
  const dupRoll = await call('POST', '/api/auth/register', {
    body: { name: 'Other', email: 'other@example.edu', rollNo: '24CS7777', department: 'CSE', password: 'Secret123' },
  });
  assert.equal(dupRoll.status, 409);

  const bad = await call('POST', '/api/auth/register', {
    body: { name: 'x', email: 'not-an-email', rollNo: '!', department: 'XYZ', password: 'short' },
  });
  assert.equal(bad.status, 400);
  for (const f of ['name', 'email', 'rollNo', 'department', 'password']) assert.ok(bad.body.details[f], `missing error for ${f}`);

  assert.equal((await login('ravi@example.edu', 'Secret123')).user.rollNo, '24CS7777');
  assert.equal((await login('24cs7777', 'Secret123')).user.email, 'ravi@example.edu');

  const wrong = await call('POST', '/api/auth/login', { body: { identifier: 'ravi@example.edu', password: 'nope1234' } });
  assert.equal(wrong.status, 401);
  const nobody = await call('POST', '/api/auth/login', { body: { identifier: 'ghost@example.edu', password: 'nope1234' } });
  assert.equal(nobody.status, 401);
  assert.equal(nobody.body.error, wrong.body.error, 'same message for unknown user and wrong password');
});

test('auth: passwords are stored hashed, never in plain text', () => {
  const row = db.prepare("SELECT password_hash FROM users WHERE email = 'admin@festforge.edu'").get();
  assert.notEqual(row.password_hash, 'Admin@123');
  assert.ok(row.password_hash.length > 20);
});

test('auth: organiser sign-up needs the access code', async () => {
  const body = { name: 'Org Person', email: 'org@x.edu', rollNo: 'ORG900', department: 'CSE', password: 'Passw0rd1', role: 'organiser' };
  assert.equal((await call('POST', '/api/auth/register', { body })).status, 403);
  assert.equal((await call('POST', '/api/auth/register', { body: { ...body, organiserCode: 'wrong' } })).status, 403);
  const ok = await call('POST', '/api/auth/register', { body: { ...body, organiserCode: 'TEST-CODE' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.user.role, 'organiser');
});

test('auth: /me needs a valid token; garbage tokens are rejected', async () => {
  assert.equal((await call('GET', '/api/auth/me')).status, 401);
  assert.equal((await call('GET', '/api/auth/me', { token: 'abc.def.ghi' })).status, 401);
  const { token } = await demoStudent();
  const me = await call('GET', '/api/auth/me', { token });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.role, 'student');
});

test('rbac: students cannot use organiser endpoints, organisers cannot register for events', async () => {
  const stu = await demoStudent();
  const org = await organiserToken();
  assert.equal((await call('POST', '/api/events', { body: eventPayload() })).status, 401);
  assert.equal((await call('POST', '/api/events', { token: stu.token, body: eventPayload() })).status, 403);
  assert.equal((await call('GET', '/api/analytics', { token: stu.token })).status, 403);
  assert.equal((await call('GET', '/api/events/1/export.csv', { token: stu.token })).status, 403);
  assert.equal((await call('PUT', '/api/events/1/winners', { token: stu.token, body: {} })).status, 403);
  assert.equal((await call('GET', '/api/registrations/mine', { token: org })).status, 403);
  assert.equal((await call('POST', '/api/events/1/register', { token: org, body: {} })).status, 403);
});

// ------------------------------------------------------------------------------------------------ events --------
test('events: seeded data, filters and statuses', async () => {
  const all = (await call('GET', '/api/events')).body.events;
  assert.ok(all.length >= 14);
  const statuses = new Set(all.map((e) => e.status));
  for (const s of ['Open', 'Filling Fast', 'Closed', 'Completed']) assert.ok(statuses.has(s), `no ${s} event in seed`);

  const gaming = (await call('GET', '/api/events?category=Gaming')).body.events;
  assert.ok(gaming.length > 0 && gaming.every((e) => e.category === 'Gaming'));

  const q = (await call('GET', '/api/events?q=robo')).body.events;
  assert.ok(q.some((e) => e.title === 'RoboWars'));

  const day = all[all.length - 1].startTime.slice(0, 10);
  const byDay = (await call('GET', `/api/events?day=${day}`)).body.events;
  assert.ok(byDay.length > 0 && byDay.every((e) => e.startTime.startsWith(day)));

  assert.equal((await call('GET', '/api/events?category=Nope')).status, 400);
  assert.equal((await call('GET', '/api/events?day=tomorrow')).status, 400);
  assert.equal((await call('GET', '/api/events/abc')).status, 400);
  assert.equal((await call('GET', '/api/events/99999')).status, 404);
  // LIKE wildcards in search are treated literally
  assert.equal((await call('GET', '/api/events?q=%25')).body.events.length, 0);
});

test('events: organiser create / validate / edit / delete', async () => {
  const token = await organiserToken();

  const bad = await call('POST', '/api/events', { token, body: { title: 'x', category: 'Art', venue: '', startTime: 'soon', capacity: 0, teamSize: 99 } });
  assert.equal(bad.status, 400);
  for (const f of ['title', 'category', 'venue', 'startTime', 'capacity', 'teamSize']) assert.ok(bad.body.details[f], `missing error for ${f}`);

  const created = await call('POST', '/api/events', { token, body: eventPayload() });
  assert.equal(created.status, 201);
  const ev = created.body.event;
  assert.equal(ev.status, 'Open');
  assert.equal(ev.isFree, true);
  assert.equal(ev.spotsLeft, 3);

  const edited = await call('PUT', `/api/events/${ev.id}`, { token, body: eventPayload({ title: 'Test Quiz v2', fee: 50, capacity: 10 }) });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.event.title, 'Test Quiz v2');
  assert.equal(edited.body.event.fee, 50);

  assert.equal((await call('PUT', '/api/events/99999', { token, body: eventPayload() })).status, 404);
  assert.equal((await call('DELETE', `/api/events/${ev.id}`, { token })).status, 204);
  assert.equal((await call('GET', `/api/events/${ev.id}`)).status, 404);
  assert.equal((await call('DELETE', `/api/events/${ev.id}`, { token })).status, 404);
});

test('events: status badge thresholds (Open -> Filling Fast -> Closed) follow registrations', async () => {
  const token = await organiserToken();
  const { event } = (await call('POST', '/api/events', { token, body: eventPayload({ title: 'Status Probe', capacity: 4 }) })).body;
  const s1 = await newStudent(101);
  const s2 = await newStudent(102);
  const s3 = await newStudent(103);
  const s4 = await newStudent(104);
  const status = async () => (await call('GET', `/api/events/${event.id}`)).body.event.status;

  assert.equal(await status(), 'Open');
  await call('POST', `/api/events/${event.id}/register`, { token: s1.token, body: {} });
  await call('POST', `/api/events/${event.id}/register`, { token: s2.token, body: {} });
  assert.equal(await status(), 'Open'); // 2/4 = 50%
  await call('POST', `/api/events/${event.id}/register`, { token: s3.token, body: {} });
  assert.equal(await status(), 'Filling Fast'); // 3/4 = 75%
  const last = await call('POST', `/api/events/${event.id}/register`, { token: s4.token, body: {} });
  assert.equal(last.status, 201);
  assert.equal(await status(), 'Closed'); // full
});

// ------------------------------------------------------------------------------------------ registrations -------
test('registration: solo flow, unique code, duplicate + capacity rules', async () => {
  const org = await organiserToken();
  const { event } = (await call('POST', '/api/events', { token: org, body: eventPayload({ title: 'Tiny Event', capacity: 1, fee: 75 }) })).body;
  const a = await newStudent(201);
  const b = await newStudent(202);

  const reg = await call('POST', `/api/events/${event.id}/register`, { token: a.token, body: {} });
  assert.equal(reg.status, 201);
  assert.match(reg.body.registration.regCode, /^FF26-[A-Z2-9]{6}$/);
  assert.equal(reg.body.registration.amountPaid, 75);
  assert.equal(reg.body.registration.paymentStatus, 'paid');

  const dup = await call('POST', `/api/events/${event.id}/register`, { token: a.token, body: {} });
  assert.equal(dup.status, 409);
  assert.match(dup.body.error, /already registered/i);

  const full = await call('POST', `/api/events/${event.id}/register`, { token: b.token, body: {} });
  assert.equal(full.status, 409);
  assert.match(full.body.error, /full/i);

  assert.equal((await call('POST', `/api/events/${event.id}/register`, { body: {} })).status, 401);
  assert.equal((await call('POST', '/api/events/99999/register', { token: b.token, body: {} })).status, 404);

  // solo events reject teammates
  const { event: solo } = (await call('POST', '/api/events', { token: org, body: eventPayload({ title: 'Solo Only', capacity: 5 }) })).body;
  const withMate = await call('POST', `/api/events/${solo.id}/register`, { token: b.token, body: { teammates: [{ name: 'Mate One', rollNo: '99XX0001' }] } });
  assert.equal(withMate.status, 400);
});

test('registration: team rules (size, duplicates, capacity, team members count towards capacity)', async () => {
  const org = await organiserToken();
  const { event } = (await call('POST', '/api/events', { token: org, body: eventPayload({ title: 'Team Probe', teamSize: 3, capacity: 5 }) })).body;
  const lead1 = await newStudent(301);
  const lead2 = await newStudent(302);
  const reg = (token, body) => call('POST', `/api/events/${event.id}/register`, { token, body });

  assert.equal((await reg(lead1.token, {})).status, 400, 'team needs teammates');
  assert.equal((await reg(lead1.token, { teammates: [] })).status, 400);
  const tooMany = await reg(lead1.token, { teammates: [1, 2, 3].map((n) => ({ name: `Mate ${n}`, rollNo: `88AA000${n}` })) });
  assert.equal(tooMany.status, 400);
  const selfDup = await reg(lead1.token, { teammates: [{ name: 'Me Again', rollNo: lead1.user.rollNo }] });
  assert.equal(selfDup.status, 400);
  const innerDup = await reg(lead1.token, { teammates: [{ name: 'A One', rollNo: '88AA0001' }, { name: 'B Two', rollNo: '88aa0001' }] });
  assert.equal(innerDup.status, 400);
  const badMate = await reg(lead1.token, { teammates: [{ name: '', rollNo: '' }] });
  assert.equal(badMate.status, 400);
  assert.ok(badMate.body.details['teammates.0.name']);

  const ok = await reg(lead1.token, { teamName: 'Alpha Squad', teammates: [{ name: 'Mate One', rollNo: '88aa0001' }, { name: 'Mate Two', rollNo: '88AA0002' }] });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal(ok.body.registration.participantCount, 3);
  assert.equal(ok.body.registration.teamName, 'Alpha Squad');
  assert.deepEqual(ok.body.registration.members.map((m) => m.rollNo), ['88AA0001', '88AA0002']);

  // a teammate of an existing team can't be added to another team
  const stolen = await reg(lead2.token, { teammates: [{ name: 'Mate One', rollNo: '88AA0001' }] });
  assert.equal(stolen.status, 409);
  // a registered team leader can't be another team's teammate
  const leaderAsMate = await reg(lead2.token, { teammates: [{ name: 'Lead One', rollNo: lead1.user.rollNo }] });
  assert.equal(leaderAsMate.status, 409);

  // 3 of 5 used – a team of 3 no longer fits, a team of 2 does
  const noFit = await reg(lead2.token, { teammates: [{ name: 'X One', rollNo: '77BB0001' }, { name: 'X Two', rollNo: '77BB0002' }] });
  assert.equal(noFit.status, 409);
  assert.match(noFit.body.error, /spot/i);
  const fits = await reg(lead2.token, { teamName: 'Beta', teammates: [{ name: 'X One', rollNo: '77BB0001' }] });
  assert.equal(fits.status, 201);

  // lowering capacity under current participants is refused
  const shrink = await call('PUT', `/api/events/${event.id}`, { token: org, body: eventPayload({ title: 'Team Probe', teamSize: 3, capacity: 4 }) });
  assert.equal(shrink.status, 409);
});

test('registration: cannot register for finished events; my registrations lists entries; cancel works', async () => {
  const stu = await newStudent(401);
  const all = (await call('GET', '/api/events')).body.events;
  const done = all.find((e) => e.status === 'Completed');
  const r = await call('POST', `/api/events/${done.id}/register`, { token: stu.token, body: {} });
  assert.equal(r.status, 409);

  const open = all.find((e) => e.status === 'Open' && !e.isTeam && e.fee === 0);
  const ok = await call('POST', `/api/events/${open.id}/register`, { token: stu.token, body: {} });
  assert.equal(ok.status, 201);

  const mine = await call('GET', '/api/registrations/mine', { token: stu.token });
  assert.equal(mine.status, 200);
  assert.equal(mine.body.registrations.length, 1);
  assert.equal(mine.body.registrations[0].event.id, open.id);
  assert.equal(mine.body.registrations[0].event.myRegistrationId, ok.body.registration.id);

  const other = await newStudent(402);
  assert.equal((await call('DELETE', `/api/registrations/${ok.body.registration.id}`, { token: other.token })).status, 403);
  assert.equal((await call('DELETE', `/api/registrations/${ok.body.registration.id}`, { token: stu.token })).status, 204);
  assert.equal((await call('GET', '/api/registrations/mine', { token: stu.token })).body.registrations.length, 0);
  assert.equal((await call('DELETE', '/api/registrations/999999', { token: stu.token })).status, 404);
});

// ------------------------------------------------------------------------------------------------ schedule ------
test('schedule: day-wise slots with conflict indicators for overlapping registrations', async () => {
  const anon = await call('GET', '/api/schedule');
  assert.equal(anon.status, 200);
  assert.ok(anon.body.days.length >= 3);
  assert.equal(anon.body.conflictCount, 0);
  assert.equal(anon.body.days[0].dayNumber, 1);
  const flat = anon.body.days.flatMap((d) => d.slots.flatMap((s) => s.events));
  assert.ok(flat.every((e) => e.registered === false && e.conflict === false));
  // slots are chronological
  for (const d of anon.body.days) {
    const times = d.slots.map((s) => s.time);
    assert.deepEqual(times, [...times].sort());
  }

  const { token } = await demoStudent();
  const mine = await call('GET', '/api/schedule', { token });
  assert.ok(mine.body.conflictCount >= 2, 'demo student has RoboWars + Paper Presentation overlapping');
  const clashing = mine.body.days.flatMap((d) => d.slots.flatMap((s) => s.events)).filter((e) => e.conflict);
  assert.deepEqual(clashing.map((e) => e.title).sort(), ['Paper Presentation', 'RoboWars']);
  assert.ok(clashing.every((e) => e.registered && e.conflictsWith.length === 1));

  const regs = (await call('GET', '/api/registrations/mine', { token })).body.registrations;
  assert.equal(regs.filter((r) => r.conflict).length, 2);

  // registering for an overlapping event returns a warning list
  const chess = (await call('GET', '/api/events?q=chess')).body.events[0];
  const reg = await call('POST', `/api/events/${chess.id}/register`, { token, body: {} });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.conflicts.length >= 1);
});

// ------------------------------------------------------------------------------------------------ results -------
test('results: only completed events, validation, publish, public leaderboard, unpublish', async () => {
  const org = await organiserToken();
  const stu = await demoStudent();
  const board0 = (await call('GET', '/api/results')).body;
  assert.ok(board0.podiums.length >= 3, 'seed has published podiums');
  assert.ok(board0.departments.length > 0);
  assert.equal(board0.pointsScheme['1'], 10);
  // anyone can read it
  assert.equal((await call('GET', '/api/results')).status, 200);

  const all = (await call('GET', '/api/events')).body.events;
  const upcoming = all.find((e) => e.status === 'Open');
  const notDone = await call('PUT', `/api/events/${upcoming.id}/winners`, { token: org, body: { winners: [{ position: 1, registrationId: 1 }] } });
  assert.equal(notDone.status, 409);

  const pending = all.find((e) => e.status === 'Completed' && !e.hasResults && e.registrationCount >= 3);
  assert.ok(pending, 'seed has a completed event waiting for results');
  const regs = (await call('GET', `/api/events/${pending.id}/registrations`, { token: org })).body.registrations;
  assert.ok(regs.length >= 3);
  const put = (winners) => call('PUT', `/api/events/${pending.id}/winners`, { token: org, body: { winners } });

  assert.equal((await put([])).status, 400);
  assert.equal((await put([{ position: 2, registrationId: regs[0].id }])).status, 400, 'no gaps allowed');
  assert.equal((await put([{ position: 1, registrationId: regs[0].id }, { position: 1, registrationId: regs[1].id }])).status, 400);
  assert.equal((await put([{ position: 1, registrationId: regs[0].id }, { position: 2, registrationId: regs[0].id }])).status, 400);
  assert.equal((await put([{ position: 4, registrationId: regs[0].id }])).status, 400);
  const foreign = (await call('GET', '/api/registrations/mine', { token: stu.token })).body.registrations.find((r) => r.eventId !== pending.id);
  assert.equal((await put([{ position: 1, registrationId: foreign.id }])).status, 400, 'entry from another event');

  const before = board0.departments.reduce((n, d) => n + d.points, 0);
  const ok = await put([
    { position: 1, registrationId: regs[0].id },
    { position: 2, registrationId: regs[1].id },
    { position: 3, registrationId: regs[2].id },
  ]);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body.winners.map((w) => w.position), [1, 2, 3]);

  const board1 = (await call('GET', '/api/results')).body;
  assert.equal(board1.podiums[0].event.id, pending.id, 'newest announcement first');
  assert.equal(board1.departments.reduce((n, d) => n + d.points, 0), before + 10 + 6 + 3);
  assert.equal((await call('GET', `/api/events/${pending.id}`)).body.event.hasResults, true);

  // republishing replaces rather than duplicates
  const again = await put([{ position: 1, registrationId: regs[1].id }]);
  assert.equal(again.status, 200);
  assert.equal(again.body.winners.length, 1);

  assert.equal((await call('DELETE', `/api/events/${pending.id}/winners`, { token: org })).status, 204);
  assert.equal((await call('GET', `/api/events/${pending.id}`)).body.event.hasResults, false);
});

// ---------------------------------------------------------------------------------------------- analytics -------
test('analytics: KPI numbers match the database', async () => {
  const org = await organiserToken();
  const a = (await call('GET', '/api/analytics', { token: org })).body;

  const events = db.prepare('SELECT COUNT(*) n FROM events').get().n;
  const regs = db.prepare('SELECT COUNT(*) n, COALESCE(SUM(amount_paid),0) rev FROM registrations').get();
  assert.equal(a.totalEvents, events);
  assert.equal(a.totalRegistrations, regs.n);
  assert.equal(a.revenue, regs.rev);
  assert.ok(a.revenue > 0);
  assert.ok(a.topDepartment && a.topDepartment.name && a.topDepartment.registrations > 0);
  assert.equal(a.byCategory.length, 4);
  assert.equal(a.byCategory.reduce((n, c) => n + c.registrations, 0), regs.n);
  assert.equal(a.events.reduce((n, e) => n + e.revenue, 0), regs.rev);
});

test('export: CSV of participants per event, one row per person, formula-safe', async () => {
  const org = await organiserToken();
  const { event } = (await call('POST', '/api/events', { token: org, body: eventPayload({ title: 'CSV Probe', teamSize: 2, capacity: 10, fee: 20 }) })).body;
  const lead = await call('POST', '/api/auth/register', {
    body: { name: '=HYPERLINK("http://evil")', email: 'csv@x.edu', rollNo: '55CS0001', department: 'IT', password: 'Passw0rd1' },
  });
  await call('POST', `/api/events/${event.id}/register`, {
    token: lead.body.token,
    body: { teamName: 'Comma, "Quote" Team', teammates: [{ name: 'Second Person', rollNo: '55cs0002' }] },
  });

  const res = await call('GET', `/api/events/${event.id}/export.csv`, { token: org, raw: true });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  assert.match(res.headers.get('content-disposition'), /attachment; filename="csv-probe-participants\.csv"/);
  const text = await res.text();
  const lines = text.replace(/^﻿/, '').trim().split('\r\n');
  assert.equal(lines.length, 3); // header + leader + member
  assert.match(lines[0], /^Registration ID,Event,Team Name,Role,Name,Roll No,Email,Department/);
  assert.match(lines[1], /Leader/);
  assert.ok(lines[1].includes(`"'=HYPERLINK(""http://evil"")"`), 'formula neutralised: ' + lines[1]);
  assert.ok(lines[1].includes('"Comma, ""Quote"" Team"'));
  assert.match(lines[2], /Member,Second Person,55CS0002/);
  assert.equal((await call('GET', '/api/events/99999/export.csv', { token: org })).status, 404);
});

// ---------------------------------------------------------------------------------------------- misc -----------
test('misc: meta, unknown routes and malformed JSON', async () => {
  const meta = (await call('GET', '/api/meta')).body;
  assert.deepEqual(meta.categories, ['Technical', 'Cultural', 'Sports', 'Gaming']);
  assert.ok(meta.departments.includes('CSE'));

  assert.equal((await call('GET', '/api/nope')).status, 404);

  const res = await fetch(`${url}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
});

test('db: foreign keys cascade when an event is deleted', async () => {
  const org = await organiserToken();
  const { event } = (await call('POST', '/api/events', { token: org, body: eventPayload({ title: 'Cascade', teamSize: 2, capacity: 8 }) })).body;
  const s = await newStudent(501);
  await call('POST', `/api/events/${event.id}/register`, { token: s.token, body: { teammates: [{ name: 'Cas Cade', rollNo: '66CC0001' }] } });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM registrations WHERE event_id = ?').get(event.id).n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM team_members WHERE event_id = ?').get(event.id).n, 1);
  await call('DELETE', `/api/events/${event.id}`, { token: org });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM registrations WHERE event_id = ?').get(event.id).n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM team_members WHERE event_id = ?').get(event.id).n, 0);
});
