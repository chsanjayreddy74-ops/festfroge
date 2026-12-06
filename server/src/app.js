'use strict';

const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { CATEGORIES, DEPARTMENTS, POINTS } = require('./constants');
const { createAuth } = require('./middleware/auth');
const { errorHandler, securityHeaders } = require('./middleware/common');
const authRoutes = require('./routes/auth');
const eventRoutes = require('./routes/events');
const miscRoutes = require('./routes/misc');

function createApp({ db, config }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.isProd) app.set('trust proxy', 1); // correct client IPs for the rate limiter behind a reverse proxy

  app.use(securityHeaders);
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));

  const auth = createAuth(db, config);
  const misc = miscRoutes({ db, auth });

  app.get('/api/health', (_req, res) => res.json({ ok: true, db: db.driver }));
  // Lets the client populate dropdowns without hard-coding them.
  app.get('/api/meta', (_req, res) =>
    res.json({
      categories: CATEGORIES,
      departments: DEPARTMENTS,
      points: POINTS,
      organiserSignup: Boolean(config.organiserCode),
      collegeEmailDomain: config.collegeEmailDomain || null,
    }),
  );

  app.use('/api/auth', authRoutes({ db, config, auth }));
  app.use('/api/events', eventRoutes({ db, auth }));
  app.use('/api/registrations', misc.regs);
  app.use('/api/schedule', misc.schedule);
  app.use('/api/results', misc.results);
  app.use('/api/analytics', misc.analytics);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));

  // In production the built React app is served by Express itself.
  if (fs.existsSync(path.join(config.clientDist, 'index.html'))) {
    app.use(express.static(config.clientDist));
    app.get('*', (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
