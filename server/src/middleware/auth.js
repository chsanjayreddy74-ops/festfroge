'use strict';

const jwt = require('jsonwebtoken');
const { forbidden, unauthorized } = require('../lib/errors');

function bearerToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme && scheme.toLowerCase() === 'bearer' && token ? token : null;
}

/**
 * Builds the auth middleware. The user is re-read from the database on every request so that a deleted
 * account or changed role takes effect immediately, instead of trusting whatever the token says.
 */
function createAuth(db, config) {
  const findUser = db.prepare('SELECT id, name, email, roll_no, department, role FROM users WHERE id = ?');

  function resolve(req) {
    const token = bearerToken(req);
    if (!token) return null;
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    } catch {
      throw unauthorized('Your session has expired – please log in again');
    }
    const user = findUser.get(Number(payload.sub));
    if (!user) throw unauthorized('Account no longer exists');
    return user;
  }

  /** Requires a valid token. */
  function authenticate(req, _res, next) {
    try {
      const user = resolve(req);
      if (!user) throw unauthorized();
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  }

  /** Attaches req.user when a valid token is sent, but lets anonymous visitors through. */
  function optionalAuth(req, _res, next) {
    try {
      req.user = resolve(req) || null;
      next();
    } catch (err) {
      next(err);
    }
  }

  /** Must run after authenticate. */
  const requireRole = (...roles) => (req, _res, next) =>
    roles.includes(req.user.role) ? next() : next(forbidden(`This action is for ${roles.join(' / ')} accounts only`));

  function signToken(user) {
    return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: config.jwtExpiresIn,
    });
  }

  return { authenticate, optionalAuth, requireRole, signToken };
}

module.exports = { createAuth };
