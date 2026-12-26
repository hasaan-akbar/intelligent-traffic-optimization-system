const REDACTED_KEYS = new Set([
  'password',
  'password_hash',
  'db_password',
  'jwt_secret',
  'authorization',
  'access_token',
  'token',
  'seed_admin_password',
  'seed_user_password',
]);

function sanitizeMeta(meta) {
  if (!meta || typeof meta !== 'object') return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      clean[key] = '[REDACTED]';
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function writeLog(level, message, meta = undefined) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
  };
  const safeMeta = sanitizeMeta(meta);
  if (safeMeta && Object.keys(safeMeta).length > 0) {
    entry.meta = safeMeta;
  }
  const line = JSON.stringify(entry);
  if (level === 'ERROR') {
    console.error(line);
  } else if (level === 'WARN') {
    console.warn(line);
  } else if (process.env.NODE_ENV !== 'test') {
    console.log(line);
  }
}

export const logger = {
  info: (message, meta) => writeLog('INFO', message, meta),
  warn: (message, meta) => writeLog('WARN', message, meta),
  error: (message, meta) => writeLog('ERROR', message, meta),
};

export default logger;
