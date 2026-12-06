'use strict';

const path = require('node:path');

// Load server/.env if present (Node >= 20.12 / 21.7). Silently ignored otherwise.
try {
  process.loadEnvFile(path.join(__dirname, '..', '.env'));
} catch {
  /* no .env file or unsupported Node – environment variables still work */
}

const isProd = process.env.NODE_ENV === 'production';
const jwtSecret = process.env.JWT_SECRET || (isProd ? '' : 'dev-only-secret-change-me');

if (!jwtSecret) {
  console.error('FATAL: JWT_SECRET must be set when NODE_ENV=production.');
  process.exit(1);
}

module.exports = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  dbFile: process.env.DB_FILE
    ? path.resolve(process.env.DB_FILE)
    : path.join(__dirname, '..', 'data', 'festforge.db'),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  clientDist: path.join(__dirname, '..', '..', 'client', 'dist'),
  // Empty string => organiser self-registration disabled.
  organiserCode:
    process.env.ORGANISER_CODE !== undefined
      ? process.env.ORGANISER_CODE
      : isProd
        ? ''
        : 'FESTFORGE-ORG',
  collegeEmailDomain: (process.env.COLLEGE_EMAIL_DOMAIN || '').trim().toLowerCase().replace(/^@/, ''),
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
  rateLimit: { windowMs: 15 * 60 * 1000, max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 30 },
  seedOnEmpty: process.env.SEED !== 'false',
};
