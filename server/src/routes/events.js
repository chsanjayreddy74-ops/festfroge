'use strict';

const express = require('express');
const { ROLES } = require('../constants');
const { parseId } = require('../lib/validate');
const { wrap } = require('../middleware/common');
const events = require('../services/events');
const registrations = require('../services/registrations');
const results = require('../services/results');
const analytics = require('../services/analytics');

module.exports = function eventRoutes({ db, auth }) {
  const router = express.Router();
  const { authenticate, optionalAuth, requireRole } = auth;
  const organiserOnly = [authenticate, requireRole(ROLES.ORGANISER)];
  const studentOnly = [authenticate, requireRole(ROLES.STUDENT)];

  // ---- Browse (public; adds "my registration" info when a student is signed in) -------------------------------
  router.get(
    '/',
    optionalAuth,
    wrap((req, res) => {
      const filters = events.parseListFilters(req.query);
      res.json({ events: events.listEvents(db, { ...filters, userId: req.user && req.user.id }) });
    }),
  );

  router.get(
    '/:id',
    optionalAuth,
    wrap((req, res) => {
      res.json({ event: events.getEvent(db, parseId(req.params.id), req.user && req.user.id) });
    }),
  );

  // ---- Organiser CRUD ------------------------------------------------------------------------------------------
  router.post(
    '/',
    ...organiserOnly,
    wrap((req, res) => {
      res.status(201).json({ event: events.createEvent(db, req.body, req.user.id) });
    }),
  );

  router.put(
    '/:id',
    ...organiserOnly,
    wrap((req, res) => {
      res.json({ event: events.updateEvent(db, parseId(req.params.id), req.body) });
    }),
  );

  router.delete(
    '/:id',
    ...organiserOnly,
    wrap((req, res) => {
      events.deleteEvent(db, parseId(req.params.id));
      res.status(204).end();
    }),
  );

  // ---- Student registration ------------------------------------------------------------------------------------
  router.post(
    '/:id/register',
    ...studentOnly,
    wrap((req, res) => {
      const out = registrations.registerForEvent(db, { eventId: parseId(req.params.id), user: req.user, body: req.body });
      res.status(201).json(out);
    }),
  );

  // ---- Organiser: participants, export, winners ----------------------------------------------------------------
  router.get(
    '/:id/registrations',
    ...organiserOnly,
    wrap((req, res) => {
      res.json({ registrations: registrations.listEventRegistrations(db, parseId(req.params.id)) });
    }),
  );

  router.get(
    '/:id/export.csv',
    ...organiserOnly,
    wrap((req, res) => {
      const { filename, csv } = analytics.exportParticipantsCsv(db, parseId(req.params.id));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(csv);
    }),
  );

  router.get(
    '/:id/winners',
    wrap((req, res) => {
      const id = parseId(req.params.id);
      events.getEvent(db, id); // 404 when the event does not exist
      res.json({ winners: results.getEventWinners(db, id) });
    }),
  );

  router.put(
    '/:id/winners',
    ...organiserOnly,
    wrap((req, res) => {
      res.json({ winners: results.publishWinners(db, parseId(req.params.id), req.body) });
    }),
  );

  router.delete(
    '/:id/winners',
    ...organiserOnly,
    wrap((req, res) => {
      results.clearWinners(db, parseId(req.params.id));
      res.status(204).end();
    }),
  );

  return router;
};
