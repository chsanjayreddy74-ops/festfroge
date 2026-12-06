'use strict';

const bcrypt = require('bcryptjs');
const { transaction } = require('./db');
const { toLocalIso } = require('./lib/time');

const ORGANISER_PASSWORD = 'Admin@123';
const STUDENT_PASSWORD = 'Student@123';

const DEPT_CODES = { CSE: 'CS', IT: 'IT', ECE: 'EC', EEE: 'EE', ME: 'ME', CE: 'CE' };
const SEED_DEPTS = Object.keys(DEPT_CODES);

const FIRST = ['Aarav', 'Diya', 'Rohan', 'Ananya', 'Vihaan', 'Isha', 'Kabir', 'Meera', 'Arjun', 'Saanvi', 'Aditya', 'Riya', 'Karan', 'Priya', 'Nikhil', 'Sneha', 'Rahul', 'Tanvi', 'Yash', 'Pooja', 'Dev', 'Kavya', 'Manav', 'Nisha', 'Siddharth'];
const LAST = ['Sharma', 'Verma', 'Reddy', 'Iyer', 'Nair', 'Patel', 'Gupta', 'Singh', 'Das', 'Menon', 'Joshi', 'Kulkarni', 'Mehta', 'Bose', 'Rao', 'Chopra'];

/**
 * Sample fest. Dates are relative to the day of seeding so the demo is always interesting:
 *  Day 1 = two days ago (finished – some with published results, some waiting for the organiser),
 *  Day 2 = tomorrow, Day 3 = the day after.
 */
const EVENTS = [
  // ---- Day 1 (completed) ------------------------------------------------------------------------------------------
  { day: -2, time: '09:30', title: 'CodeStorm Hackathon', category: 'Technical', venue: 'Innovation Lab', dur: 240, team: 4, fee: 200, cap: 48, regs: 7, results: true, demo: true,
    desc: 'A 4-hour sprint to build a working prototype around the theme "Campus 2030". Judged on idea, execution and demo.' },
  { day: -2, time: '10:00', title: 'Beat the Bug', category: 'Technical', venue: 'CS Seminar Hall', dur: 90, team: 1, fee: 0, cap: 30, regs: 14, results: true,
    desc: 'Debugging showdown – find and fix as many bugs as you can in 90 minutes. Solo event.' },
  { day: -2, time: '14:00', title: 'Classical Fusion Night', category: 'Cultural', venue: 'Main Auditorium', dur: 120, team: 6, fee: 0, cap: 60, regs: 6,
    desc: 'Fuse classical forms with contemporary sound. Bands and ensembles of up to six.' },
  { day: -2, time: '08:00', title: 'Inter-Department Relay 4x100', category: 'Sports', venue: 'Athletics Track', dur: 120, team: 4, fee: 0, cap: 32, regs: 6, results: true,
    desc: 'Four runners, one baton, bragging rights for the whole department.' },
  { day: -2, time: '13:00', title: 'Valorant Showdown', category: 'Gaming', venue: 'Gaming Arena', dur: 180, team: 5, fee: 100, cap: 40, regs: 5,
    desc: '5v5 tactical shooter bracket. Bring your own peripherals; PCs are provided.' },
  // ---- Day 2 -------------------------------------------------------------------------------------------------------
  { day: 1, time: '10:00', title: 'RoboWars', category: 'Technical', venue: 'Mechanical Workshop', dur: 180, team: 4, fee: 300, cap: 24, regs: 5, fixedTeam: 4, demo: true,
    desc: 'Build a combat robot (max 8 kg) and fight it out in the arena. Safety gear mandatory.' },
  { day: 1, time: '10:00', title: 'Paper Presentation', category: 'Technical', venue: 'Seminar Hall A', dur: 120, team: 2, fee: 0, cap: 30, regs: 8, fixedTeam: 2, demo: true,
    desc: 'Present your research in 8 minutes followed by Q&A. Teams of up to two.' },
  { day: 1, time: '17:00', title: 'Battle of Bands', category: 'Cultural', venue: 'Open Air Theatre', dur: 150, team: 5, fee: 150, cap: 50, regs: 6,
    desc: 'Original or cover – 15 minutes on stage. Backline provided.' },
  { day: 1, time: '15:00', title: 'Street Dance Face-off', category: 'Cultural', venue: 'Main Auditorium', dur: 90, team: 8, fee: 100, cap: 48, regs: 4,
    desc: 'Crews of up to eight battle across two rounds: choreography and freestyle.' },
  { day: 1, time: '11:00', title: 'Chess Blitz', category: 'Sports', venue: 'Common Room', dur: 120, team: 1, fee: 0, cap: 32, regs: 18,
    desc: 'Swiss-system blitz, 5+3 time control. Bring a pen for score sheets.' },
  { day: 1, time: '14:00', title: 'FIFA 26 Cup', category: 'Gaming', venue: 'Gaming Arena', dur: 120, team: 1, fee: 50, cap: 16, regs: 16,
    desc: 'Single-elimination 1v1 console tournament.' },
  // ---- Day 3 -------------------------------------------------------------------------------------------------------
  { day: 2, time: '10:00', title: 'Capture the Flag (CTF)', category: 'Technical', venue: 'Computer Lab 2', dur: 240, team: 3, fee: 100, cap: 30, regs: 6,
    desc: 'Jeopardy-style CTF: web, crypto, forensics and reversing challenges.' },
  { day: 2, time: '11:00', title: 'Campus Treasure Hunt', category: 'Cultural', venue: 'Campus Wide', dur: 180, team: 4, fee: 0, cap: 60, regs: 8,
    desc: 'Cryptic clues, hidden checkpoints and one very smug winning team.' },
  { day: 2, time: '09:00', title: 'Badminton Singles', category: 'Sports', venue: 'Indoor Stadium', dur: 240, team: 1, fee: 0, cap: 32, regs: 12,
    desc: 'Knockout singles. Rackets provided if you do not have your own.' },
  { day: 2, time: '15:00', title: 'BGMI Squad Clash', category: 'Gaming', venue: 'Gaming Arena', dur: 180, team: 4, fee: 200, cap: 40, regs: 5,
    desc: 'Squads of four drop into a custom lobby. Placement + kills decide the winners.' },
];

/** Deterministic PRNG so every fresh database looks the same. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedDatabase(db, { bcryptRounds = 10 } = {}) {
  const rand = mulberry32(2026);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const adminHash = bcrypt.hashSync(ORGANISER_PASSWORD, bcryptRounds);
  const studentHash = bcrypt.hashSync(STUDENT_PASSWORD, bcryptRounds); // one shared hash keeps seeding fast

  transaction(db, () => {
    const insertUser = db.prepare(
      'INSERT INTO users (name, email, roll_no, department, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)',
    );

    // Organisers
    const organiserId = Number(insertUser.run('Fest Admin', 'admin@festforge.edu', 'ORG001', 'CSE', adminHash, 'organiser').lastInsertRowid);
    insertUser.run('Neha Kapoor', 'neha.kapoor@festforge.edu', 'ORG002', 'MBA', adminHash, 'organiser');

    // Students – the first one is the demo student used in the README.
    const students = [];
    for (let i = 0; i < 40; i++) {
      const dept = SEED_DEPTS[i % SEED_DEPTS.length];
      const name = `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + 3) % LAST.length]}`;
      const roll = `24${DEPT_CODES[dept]}${1001 + i}`;
      const email = i === 0 ? 'student@festforge.edu' : `${roll.toLowerCase()}@festforge.edu`;
      const id = Number(insertUser.run(name, email, roll, dept, studentHash, 'student').lastInsertRowid);
      students.push({ id, name, roll, dept });
    }
    const demo = students[0];

    // Events
    const insertEvent = db.prepare(
      `INSERT INTO events (title, category, description, venue, start_time, duration_min, team_size, fee, capacity, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const base = new Date();
    base.setHours(0, 0, 0, 0);

    const insertReg = db.prepare(
      `INSERT INTO registrations (reg_code, event_id, user_id, team_name, participant_count, amount_paid, payment_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    const insertMember = db.prepare('INSERT INTO team_members (registration_id, event_id, name, roll_no) VALUES (?, ?, ?, ?)');
    const insertWinner = db.prepare(
      'INSERT INTO winners (event_id, position, registration_id, published_at) VALUES (?, ?, ?, ?)',
    );

    const TEAM_WORDS = ['Byte', 'Pixel', 'Quantum', 'Vortex', 'Nebula', 'Phoenix', 'Cipher', 'Orbit', 'Titan', 'Zenith', 'Falcon', 'Matrix'];
    const TEAM_NOUNS = ['Rangers', 'Syndicate', 'Squad', 'Collective', 'Crew', 'Wolves', 'Legion', 'Union'];
    let rollCounter = 2001; // roll numbers for teammates who have not created an account
    const usedCodes = new Set();
    const regCode = () => {
      const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      for (;;) {
        let s = 'FF26-';
        for (let i = 0; i < 6; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
        if (!usedCodes.has(s)) {
          usedCodes.add(s);
          return s;
        }
      }
    };

    const eventIds = [];
    for (const e of EVENTS) {
      const d = new Date(base);
      d.setDate(d.getDate() + e.day);
      const [hh, mm] = e.time.split(':').map(Number);
      d.setHours(hh, mm);
      const id = Number(insertEvent.run(e.title, e.category, e.desc, e.venue, toLocalIso(d), e.dur, e.team, e.fee, e.cap, organiserId).lastInsertRowid);
      eventIds.push(id);

      // Leaders: the demo student first (when flagged), then random distinct students.
      const pool = shuffle(students.filter((s) => s !== demo));
      const leaders = e.demo ? [demo, ...pool] : pool;
      const regIds = [];
      let used = 0;
      for (let i = 0; i < e.regs && i < leaders.length; i++) {
        const leader = leaders[i];
        const size = e.team === 1 ? 1 : e.fixedTeam || 2 + Math.floor(rand() * (e.team - 1));
        if (used + size > e.cap) break;
        used += size;
        const teamName = e.team > 1 ? `${pick(TEAM_WORDS)} ${pick(TEAM_NOUNS)}` : null;
        const createdAt = new Date(Date.now() - Math.floor(rand() * 6 * 86400000) - 3600000).toISOString();
        const regId = Number(
          insertReg.run(regCode(), id, leader.id, teamName, size, e.fee, e.fee > 0 ? 'paid' : 'free', createdAt).lastInsertRowid,
        );
        regIds.push(regId);
        for (let m = 1; m < size; m++) {
          const roll = `25${DEPT_CODES[pick(SEED_DEPTS)]}${rollCounter++}`;
          insertMember.run(regId, id, `${pick(FIRST)} ${pick(LAST)}`, roll);
        }
      }

      if (e.results && regIds.length >= 3) {
        // Demo student (registered first) takes gold at the hackathon; everything else is arbitrary.
        const publishedAt = new Date(Date.now() - (7 - eventIds.length) * 900_000).toISOString();
        [1, 2, 3].forEach((position, idx) => insertWinner.run(id, position, regIds[idx], publishedAt));
      }
    }
  });
}

/** Seeds when there are no users yet. Returns true when data was inserted. */
function seedIfEmpty(db, config = {}) {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (n > 0) return false;
  seedDatabase(db, { bcryptRounds: config.bcryptRounds || 10 });
  return true;
}

module.exports = { seedIfEmpty, seedDatabase, ORGANISER_PASSWORD, STUDENT_PASSWORD };
