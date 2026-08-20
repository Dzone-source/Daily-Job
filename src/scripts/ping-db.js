'use strict';

require('dotenv').config();
const db = require('../db');

db.waitForDb(5, 500)
  .then(async () => {
    const rows = await db.query('SELECT 1 AS ok');
    console.log('MariaDB OK', rows[0]);
    await db.closePool();
  })
  .catch(async (err) => {
    console.error('MariaDB ping failed:', err.message);
    await db.closePool().catch(() => {});
    process.exit(1);
  });
