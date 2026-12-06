'use strict';

const express = require('express');
const { ROLES } = require('../constants');
const { parseId } = require('../lib/validate');
const { wrap } = require('../middleware/common');
const registrations = require('../services/registrations');
const { buildSchedule } = require('../services/schedule');
const { getLeaderboard } = require('../services/results');
const { getAnalytics } = require('../services/analytics');

/** /api/registrations, /api/schedule, /api/results, /api/analytics */
module.exports = function miscRoutes({ db, auth }) {
  const { authenticate, optionalAuth, requireRole } = auth;

  const regs = express.Router();
  regs.get(
    '/mine',
    authenticate,
    requireRole(ROLES.STUDENT),
    wrap((req, res) => {
      res.json({ registrations: registrations.listMyRegistrations(db, req.user.id) });
    }),
  );
  regs.delete(
    '/:id',
    authenticate,
    requireRole(ROLES.STUDENT),
    wrap((req, res) => {
      registrations.cancelRegistration(db, req.user, parseId(req.params.id));
      res.status(204).end();
    }),
  );

  const schedule = express.Router();
  schedule.get(
    '/',
    optionalAuth,
    wrap((req, res) => {
      res.json(buildSchedule(db, req.user && req.user.role === ROLES.STUDENT ? req.user.id : null));
    }),
  );

  const resultsRouter = express.Router();
  resultsRouter.get(
    '/',
    wrap((_req, res) => {
      res.set('Cache-Control', 'no-store');
      res.json(getLeaderboard(db));
    }),
  );

  const analyticsRouter = express.Router();
  analyticsRouter.get(
    '/',
    authenticate,
    requireRole(ROLES.ORGANISER),
    wrap((_req, res) => {
      res.json(getAnalytics(db));
    }),
  );

  return { regs, schedule, results: resultsRouter, analytics: analyticsRouter };
};
