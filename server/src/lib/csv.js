'use strict';

/**
 * Escapes one CSV cell. Cells that start with = + - @ (or tab/CR) are prefixed with an apostrophe so that
 * Excel / Sheets never evaluate attacker-controlled text as a formula (CSV injection).
 */
function cell(value) {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toCsv(headers, rows) {
  const lines = [headers.map(cell).join(',')];
  for (const row of rows) lines.push(row.map(cell).join(','));
  // BOM so Excel opens UTF-8 correctly.
  return '﻿' + lines.join('\r\n') + '\r\n';
}

module.exports = { toCsv, cell };
