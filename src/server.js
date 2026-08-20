'use strict';

const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const passport = require('passport');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config');
const db = require('./db');
const { configurePassport, requireAuth, authRouter } = require('./auth');
const { apiRouter } = require('./routes/api');
const { publicUser } = require('./lib/dates');

function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
          'img-src': ["'self'", 'data:', 'https:'],
          'connect-src': ["'self'"],
          'upgrade-insecure-requests': null,
        },
      },
    })
  );
  if (config.nodeEnv !== 'test') {
    app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
  }
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false }));

  const pool = db.getPool();
  const sessionStore = new MySQLStore(
    { createDatabaseTable: true, schema: { tableName: 'sessions' } },
    pool.pool || pool
  );
  app.set('sessionStore', sessionStore);
  app.use(
    session({
      secret: config.sessionSecret,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: config.nodeEnv === 'production' && config.appUrl.startsWith('https'),
        maxAge: 14 * 24 * 60 * 60 * 1000,
      },
    })
  );

  configurePassport();
  app.use(passport.initialize());
  app.use(passport.session());

  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  app.get('/health', async (req, res) => {
    try {
      await db.query('SELECT 1 AS ok');
      res.json({ ok: true, db: true });
    } catch (err) {
      res.status(503).json({ ok: false, db: false, error: err.message });
    }
  });

  app.get('/api/config', (req, res) => {
    res.json({
      googleEnabled: config.google.enabled,
      demoEnabled: config.allowDemoLogin,
      user: req.user ? publicUser(req.user) : null,
    });
  });

  app.use('/auth', authRouter(express));
  app.use('/api', requireAuth, apiRouter());

  app.get('/app', requireAuth, (req, res) => {
    res.sendFile(path.join(publicDir, 'app.html'));
  });

  app.get('/', (req, res) => {
    if (req.isAuthenticated && req.isAuthenticated()) {
      return res.redirect('/app');
    }
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Không tìm thấy' });
    }
    res.status(404).send('Không tìm thấy trang');
  });

  app.use((err, req, res, next) => {
    console.error(err);
    const status = err.status || 500;
    if ((req.originalUrl || '').startsWith('/api/') || (req.originalUrl || '').startsWith('/auth/')) {
      return res.status(status).json({ error: err.message || 'Lỗi máy chủ' });
    }
    res.status(status).send('Lỗi máy chủ');
  });

  return app;
}

async function start() {
  await db.waitForDb();
  const app = createApp();
  const server = app.listen(config.port, '0.0.0.0', () => {
    console.log(`Chồi Xanh đang chạy tại ${config.appUrl} (port ${config.port})`);
    console.log(`Google OAuth: ${config.google.enabled ? 'bật' : 'tắt'} · Demo login: ${config.allowDemoLogin ? 'bật' : 'tắt'}`);
  });
  return server;
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Không khởi động được server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, start };
