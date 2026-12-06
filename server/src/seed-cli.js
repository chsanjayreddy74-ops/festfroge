'use strict';

// Usage:  npm run seed           (seeds only when the database is empty)
//         npm run seed:reset     (deletes the database file first, then re-seeds)
const fs = require('node:fs');
const config = require('./config');
const { openDatabase } = require('./db');
const { seedIfEmpty } = require('./seed');

if (process.argv.includes('--reset')) {
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(config.dbFile + suffix, { force: true });
  console.log('Removed existing database.');
}

const db = openDatabase(config.dbFile);
console.log(seedIfEmpty(db, config) ? 'Sample data inserted.' : 'Database already has data – nothing to do (use --reset).');
db.close();
