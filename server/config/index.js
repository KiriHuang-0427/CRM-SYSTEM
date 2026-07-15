const path = require('path');

function parseBoolean(value, defaultValue = false) {
  if (value === undefined || value === null || value === '') return defaultValue;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

function parseCorsOrigins(value) {
  const raw = value || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:3001,http://127.0.0.1:3001';
  return raw
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}

const isProduction = process.env.NODE_ENV === 'production';
const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN);

if (isProduction && !process.env.CORS_ORIGIN) {
  throw new Error('CORS_ORIGIN must be configured in production');
}

module.exports = {
  // Server
  PORT: process.env.PORT || 3001,
  HOST: process.env.HOST || (isProduction ? '127.0.0.1' : '0.0.0.0'),
  NODE_ENV: process.env.NODE_ENV || 'development',
  APP_VERSION: process.env.APP_VERSION || 'V26.07.02',

  // Database
  DB_PATH: process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'crm.db'),

  // CORS
  CORS_ORIGIN: corsOrigins,
  CORS_OPTIONS: {
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  },

  // Write protection
  ADMIN_TOKEN: process.env.ADMIN_TOKEN || '',
  REQUIRE_ADMIN_TOKEN: isProduction || parseBoolean(process.env.REQUIRE_ADMIN_TOKEN, false),

  // Uptime tracking start timestamp
  UPTIME_START: Date.now(),
};
