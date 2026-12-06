'use strict';

const crypto = require('node:crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { ROLES, DEPARTMENTS } = require('../constants');
const { Validator } = require('../lib/validate');
const { forbidden, unauthorized } = require('../lib/errors');
const { rateLimit, wrap } = require('../middleware/common');

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));

// Used to burn the same CPU time when the account does not exist (avoids user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-1', 4);

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  rollNo: u.roll_no,
  department: u.department,
  role: u.role,
});

module.exports = function authRoutes({ db, config, auth }) {
  const router = express.Router();
  const limiter = rateLimit(config.rateLimit);

  router.post(
    '/register',
    limiter,
    wrap(async (req, res) => {
      const v = new Validator(req.body);
      const name = v.text('name', { label: 'Full name', min: 2, max: 80 });
      const email = v.email('email', { label: 'College e-mail', domain: config.collegeEmailDomain });
      const rollNo = v.rollNo('rollNo');
      const department = v.oneOf('department', DEPARTMENTS, { label: 'Department' });
      const password = v.password('password');
      v.done();

      let role = ROLES.STUDENT;
      if (req.body.role === ROLES.ORGANISER) {
        if (!config.organiserCode) throw forbidden('Organiser sign-up is disabled – ask an existing organiser for an account');
        if (typeof req.body.organiserCode !== 'string' || !safeEqual(req.body.organiserCode, config.organiserCode)) {
          throw forbidden('Invalid organiser access code');
        }
        role = ROLES.ORGANISER;
      }

      const taken = db.prepare('SELECT email, roll_no FROM users WHERE email = ? OR roll_no = ?').get(email, rollNo);
      if (taken) {
        const field = taken.email.toLowerCase() === email ? 'email' : 'rollNo';
        const msg = field === 'email' ? 'An account with this e-mail already exists' : 'An account with this roll number already exists';
        return res.status(409).json({ error: msg, details: { [field]: msg } });
      }

      const hash = await bcrypt.hash(password, config.bcryptRounds);
      const info = db
        .prepare('INSERT INTO users (name, email, roll_no, department, password_hash, role) VALUES (?, ?, ?, ?, ?, ?)')
        .run(name, email, rollNo, department, hash, role);
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
      res.status(201).json({ token: auth.signToken(user), user: publicUser(user) });
    }),
  );

  router.post(
    '/login',
    limiter,
    wrap(async (req, res) => {
      const identifier = typeof req.body.identifier === 'string' ? req.body.identifier.trim() : '';
      const password = typeof req.body.password === 'string' ? req.body.password : '';
      if (!identifier || !password) {
        return res.status(400).json({
          error: 'Enter your e-mail or roll number and your password',
          details: {
            ...(identifier ? {} : { identifier: 'E-mail or roll number is required' }),
            ...(password ? {} : { password: 'Password is required' }),
          },
        });
      }
      const user = db.prepare('SELECT * FROM users WHERE email = ? OR roll_no = ?').get(identifier, identifier);
      const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
      if (!user || !ok) throw unauthorized('Incorrect e-mail / roll number or password');
      res.json({ token: auth.signToken(user), user: publicUser(user) });
    }),
  );

  router.get('/me', auth.authenticate, (req, res) => {
    res.json({ user: publicUser(req.user) });
  });

  return router;
};
