'use strict';

const config = require('./config');
const { openDatabase } = require('./db');
const { seedIfEmpty } = require('./seed');
const { createApp } = require('./app');

const db = openDatabase(config.dbFile);

if (config.seedOnEmpty && seedIfEmpty(db, config)) {
  console.log('Seeded sample fest data. Demo logins are listed in the README.');
}

const app = createApp({ db, config });
const server = app.listen(config.port, () => {
  console.log(`FestForge API listening on http://localhost:${config.port}  (db: ${db.driver})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
