'use strict';

const { badRequest } = require('./errors');
const { isValidLocalIso } = require('./time');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLL_RE = /^[A-Za-z0-9][A-Za-z0-9/-]{3,19}$/;
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,72}$/; // bcrypt only uses the first 72 bytes

/** Normalises a roll number for storage/comparison. */
const normaliseRoll = (s) => String(s).trim().toUpperCase();

/**
 * Small accumulating validator: call the field methods, then done() throws a 400 carrying
 * { field: message } details when anything failed.
 */
class Validator {
  constructor(source) {
    this.src = source && typeof source === 'object' && !Array.isArray(source) ? source : {};
    this.errors = {};
  }

  fail(key, message) {
    if (!this.errors[key]) this.errors[key] = message;
    return undefined;
  }

  text(key, { label = key, min = 1, max = 255, optional = false } = {}) {
    const raw = this.src[key];
    if (raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')) {
      if (optional || min === 0) return '';
      return this.fail(key, `${label} is required`);
    }
    if (typeof raw !== 'string') return this.fail(key, `${label} must be text`);
    const value = raw.trim();
    if (value.length < min) return this.fail(key, `${label} must be at least ${min} characters`);
    if (value.length > max) return this.fail(key, `${label} must be at most ${max} characters`);
    return value;
  }

  int(key, { label = key, min = -Infinity, max = Infinity, fallback } = {}) {
    let raw = this.src[key];
    if (raw === undefined || raw === null || raw === '') {
      if (fallback !== undefined) return fallback;
      return this.fail(key, `${label} is required`);
    }
    if (typeof raw === 'string' && raw.trim() !== '') raw = Number(raw);
    if (typeof raw !== 'number' || !Number.isInteger(raw)) return this.fail(key, `${label} must be a whole number`);
    if (raw < min || raw > max) return this.fail(key, `${label} must be between ${min} and ${max}`);
    return raw;
  }

  oneOf(key, allowed, { label = key } = {}) {
    const raw = this.src[key];
    if (typeof raw !== 'string' || !allowed.includes(raw)) {
      return this.fail(key, `${label} must be one of: ${allowed.join(', ')}`);
    }
    return raw;
  }

  datetime(key, { label = key } = {}) {
    const raw = this.src[key];
    if (!isValidLocalIso(raw)) return this.fail(key, `${label} must be a valid date and time`);
    return raw;
  }

  email(key, { label = 'Email', domain = '' } = {}) {
    const value = this.text(key, { label, max: 120 });
    if (value === undefined) return undefined;
    if (!EMAIL_RE.test(value)) return this.fail(key, `${label} is not a valid e-mail address`);
    const lower = value.toLowerCase();
    if (domain && !lower.endsWith(`@${domain}`)) return this.fail(key, `Please use your college e-mail (@${domain})`);
    return lower;
  }

  rollNo(key, { label = 'Roll number' } = {}) {
    const value = this.text(key, { label, max: 20 });
    if (value === undefined) return undefined;
    if (!ROLL_RE.test(value)) {
      return this.fail(key, `${label} must be 4–20 letters/digits (e.g. 24CS1045)`);
    }
    return normaliseRoll(value);
  }

  password(key, { label = 'Password' } = {}) {
    const raw = this.src[key];
    if (typeof raw !== 'string' || raw === '') return this.fail(key, `${label} is required`);
    if (!PASSWORD_RE.test(raw)) return this.fail(key, `${label} must be 8–72 characters with at least one letter and one digit`);
    return raw;
  }

  done() {
    if (Object.keys(this.errors).length) throw badRequest('Please fix the highlighted fields', this.errors);
  }
}

/** Parses a positive-integer route param or throws 400. */
function parseId(value, label = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`Invalid ${label}`);
  return n;
}

module.exports = { Validator, parseId, normaliseRoll, EMAIL_RE, ROLL_RE, PASSWORD_RE };
