const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const rateBuckets = new Map();

const ALLOWED_LOCAL_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5000'
];

function getJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  const seed = process.env.DATABASE_URL || process.env.POSTGRES_URL || 'harmonie-retrouvailles-local-dev-seed';
  return crypto.createHmac('sha256', seed).update('hr-jwt-signing-key-v1').digest('hex');
}

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_LOCAL_ORIGINS.includes(origin)) return true;
  if (process.env.APP_URL && origin === process.env.APP_URL) return true;
  if (/^https:\/\/harmonie-retrouvailles(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) {
    return true;
  }
  return false;
}

function setSecurityHeaders(req, res, methods = 'GET, POST, OPTIONS') {
  const origin = req.headers && req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else if (!origin) {
    res.setHeader('Access-Control-Allow-Origin', 'https://harmonie-retrouvailles.vercel.app');
  }
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
}

function getClientIp(req) {
  const fwd = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip']);
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkRateLimit(req, res, bucket, maxAttempts = 20, windowMs = 60 * 1000, extraKey = '') {
  const now = Date.now();
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}:${extraKey}`;
  const entry = rateBuckets.get(key);

  if (!entry || now - entry.windowStart >= windowMs) {
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return true;
  }

  entry.count += 1;
  if (entry.count > maxAttempts) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + windowMs - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      message: `Trop de tentatives. Veuillez réessayer dans ${retryAfterSec} secondes.`
    });
    return false;
  }

  // Periodic cleanup to avoid unbounded memory growth
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now - v.windowStart >= windowMs) {
        rateBuckets.delete(k);
      }
    }
  }

  return true;
}

function verifyAuth(req) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!authHeader || typeof authHeader !== 'string') return null;
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) return null;
  try {
    return jwt.verify(parts[1], getJwtSecret());
  } catch (err) {
    return null;
  }
}

function requireAuth(req, res, allowedRoles = null) {
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!authHeader) {
    res.status(401).json({ message: 'Authentification requise (token manquant).' });
    return null;
  }
  const decoded = verifyAuth(req);
  if (!decoded) {
    res.status(401).json({ message: 'Session invalide ou expirée. Veuillez vous reconnecter.' });
    return null;
  }
  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    if (!allowedRoles.includes(decoded.role)) {
      res.status(403).json({ message: 'Accès refusé : permissions insuffisantes pour votre rôle.' });
      return null;
    }
  }
  return decoded;
}

function isHashedPassword(stored) {
  return typeof stored === 'string' && /^\$2[aby]\$\d{2}\$/.test(stored);
}

async function hashPassword(plain) {
  return bcrypt.hash(String(plain), 10);
}

async function verifyPassword(plain, stored) {
  if (!plain || !stored) return false;
  if (isHashedPassword(stored)) {
    return bcrypt.compare(String(plain), stored);
  }
  return String(stored) === String(plain);
}

function sanitizeStr(val, maxLen = 255) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

module.exports = {
  getJwtSecret,
  setSecurityHeaders,
  checkRateLimit,
  verifyAuth,
  requireAuth,
  isHashedPassword,
  hashPassword,
  verifyPassword,
  sanitizeStr
};
