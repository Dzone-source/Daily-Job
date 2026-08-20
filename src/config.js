'use strict';

require('dotenv').config();

function bool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

module.exports = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  tz: process.env.TZ || 'Asia/Ho_Chi_Minh',
  appUrl: process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`,
  sessionSecret: process.env.SESSION_SECRET || 'dev-only-change-me',
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    callbackUrl:
      process.env.GOOGLE_CALLBACK_URL ||
      `${process.env.APP_URL || 'http://localhost:3000'}/auth/google/callback`,
    enabled: googleConfigured,
  },
  allowDemoLogin: bool(process.env.ALLOW_DEMO_LOGIN, !googleConfigured),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'choixanh',
    password: process.env.DB_PASSWORD || 'change-me-strong-password',
    database: process.env.DB_NAME || 'choixanh',
    waitForConnections: true,
    connectionLimit: 10,
    namedPlaceholders: false,
    timezone: 'local',
    charset: 'utf8mb4',
    dateStrings: true,
  },
};
