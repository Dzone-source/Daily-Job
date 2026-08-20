'use strict';

const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const config = require('./config');
const db = require('./db');
const { seedNewUser } = require('./lib/seed');
const { publicUser } = require('./lib/dates');

async function findOrCreateGoogleUser(profile) {
  const googleId = profile.id;
  const email = (profile.emails && profile.emails[0] && profile.emails[0].value) || `${googleId}@google.local`;
  const name = profile.displayName || email.split('@')[0];
  const avatarUrl =
    (profile.photos && profile.photos[0] && profile.photos[0].value) || null;

  const existing = await db.query('SELECT * FROM users WHERE google_id = ? OR email = ? LIMIT 1', [
    googleId,
    email,
  ]);
  if (existing[0]) {
    const user = existing[0];
    await db.query(
      'UPDATE users SET google_id = ?, name = ?, avatar_url = COALESCE(?, avatar_url) WHERE id = ?',
      [googleId, name, avatarUrl, user.id]
    );
    const refreshed = await db.query('SELECT * FROM users WHERE id = ?', [user.id]);
    return refreshed[0];
  }

  const result = await db.query(
    `INSERT INTO users (google_id, email, name, avatar_url)
     VALUES (?, ?, ?, ?)`,
    [googleId, email, name, avatarUrl]
  );
  await seedNewUser(db, result.insertId, 'student', config.tz);
  const created = await db.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
  return created[0];
}

async function findOrCreateDemoUser(name, role) {
  const email = 'demo@choixanh.local';
  const existing = await db.query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing[0]) {
    if (name || role) {
      await db.query('UPDATE users SET name = COALESCE(?, name), role = COALESCE(?, role) WHERE id = ?', [
        name || null,
        role === 'worker' ? 'worker' : role === 'student' ? 'student' : null,
        existing[0].id,
      ]);
      const refreshed = await db.query('SELECT * FROM users WHERE id = ?', [existing[0].id]);
      return refreshed[0];
    }
    return existing[0];
  }
  const safeName = name && String(name).trim() ? String(name).trim().slice(0, 120) : 'Minh Anh';
  const safeRole = role === 'worker' ? 'worker' : 'student';
  const result = await db.query(
    `INSERT INTO users (google_id, email, name, role, onboarded)
     VALUES ('demo', ?, ?, ?, 1)`,
    [email, safeName, safeRole]
  );
  await seedNewUser(db, result.insertId, safeRole, config.tz);
  const created = await db.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
  return created[0];
}

function configurePassport() {
  passport.serializeUser((user, done) => done(null, user.id));
  passport.deserializeUser(async (id, done) => {
    try {
      const rows = await db.query('SELECT * FROM users WHERE id = ?', [id]);
      done(null, rows[0] || false);
    } catch (err) {
      done(err);
    }
  });

  if (config.google.enabled) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: config.google.clientId,
          clientSecret: config.google.clientSecret,
          callbackURL: config.google.callbackUrl,
        },
        async (accessToken, refreshToken, profile, done) => {
          try {
            const user = await findOrCreateGoogleUser(profile);
            done(null, user);
          } catch (err) {
            done(err);
          }
        }
      )
    );
  }
}

function requireAuth(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) return next();
  const api = (req.originalUrl || req.path || '').startsWith('/api');
  if (api) {
    return res.status(401).json({ error: 'Cần đăng nhập' });
  }
  return res.redirect('/');
}

function authRouter(express) {
  const router = express.Router();

  router.get('/google', (req, res, next) => {
    if (!config.google.enabled) {
      return res.status(503).send('Google OAuth chưa được cấu hình. Đặt GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET.');
    }
    passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, next);
  });

  router.get(
    '/google/callback',
    (req, res, next) => {
      if (!config.google.enabled) return res.redirect('/?error=google_disabled');
      passport.authenticate('google', { failureRedirect: '/?error=google' })(req, res, next);
    },
    (req, res) => {
      res.redirect('/app');
    }
  );

  router.post('/demo', express.json(), async (req, res, next) => {
    try {
      if (!config.allowDemoLogin) {
        return res.status(403).json({ error: 'Demo login đã tắt' });
      }
      const user = await findOrCreateDemoUser(req.body?.name, req.body?.role);
      req.login(user, (err) => {
        if (err) return next(err);
        res.json({ ok: true, user: publicUser(user) });
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.json({ ok: true });
      });
    });
  });

  return router;
}

module.exports = {
  configurePassport,
  requireAuth,
  authRouter,
  findOrCreateDemoUser,
  findOrCreateGoogleUser,
};
