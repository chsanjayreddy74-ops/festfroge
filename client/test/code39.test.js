import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, code39Bars } from '../src/lib/code39.js';
import { fmtCountdown, fmtMoney, parseLocal, fmtTime } from '../src/lib/format.js';

test('Code 39: every symbol has 2 wide bars + 1 wide space and all patterns are unique', () => {
  for (const [ch, p] of Object.entries(PATTERNS)) {
    assert.equal(p.length, 9, `${ch} length`);
    const wideBars = [0, 2, 4, 6, 8].filter((i) => p[i] === '1').length;
    const wideSpaces = [1, 3, 5, 7].filter((i) => p[i] === '1').length;
    assert.equal(wideBars, 2, `${ch}: wide bars`);
    assert.equal(wideSpaces, 1, `${ch}: wide spaces`);
  }
  assert.equal(new Set(Object.values(PATTERNS)).size, Object.keys(PATTERNS).length);
  assert.equal(Object.keys(PATTERNS).length, 40);
});

test('Code 39: a registration id encodes with start/stop and the right width', () => {
  const { width, bars } = code39Bars('FF26-ABC234');
  const symbols = '*FF26-ABC234*'.length;
  assert.equal(bars.length, symbols * 5);
  // each symbol: 3 wide (3 units) + 6 narrow (1 unit) = 15 units, plus a 1-unit gap between symbols
  assert.equal(width, symbols * 15 + (symbols - 1));
  assert.throws(() => code39Bars('bad_value!'));
});

test('format helpers', () => {
  assert.equal(fmtMoney(0), 'Free');
  assert.equal(fmtMoney(1500), '₹1,500');
  assert.equal(fmtCountdown(0), 'now');
  assert.equal(fmtCountdown(90 * 60000), '1h 30m');
  assert.equal(fmtCountdown(26 * 3600000), '1d 2h');
  const d = parseLocal('2026-12-07T14:05');
  assert.equal([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()].join(','), '2026,11,7,14,5');
  assert.match(fmtTime('2026-12-07T14:05'), /2:05\s?PM/);
});
