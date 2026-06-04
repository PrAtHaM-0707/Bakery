const crypto = require('crypto');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_bakery_key';
const TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Hash a password using PBKDF2 with a random salt
 * @param {string} password 
 * @returns {string} salt:hash format
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

/**
 * Verify a password against a stored salt:hash combination
 * @param {string} password 
 * @param {string} storedPassword 
 * @returns {boolean}
 */
function verifyPassword(password, storedPassword) {
  if (!storedPassword || !storedPassword.includes(':')) {
    return false;
  }
  const [salt, hash] = storedPassword.split(':');
  const checkHash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return hash === checkHash;
}

/**
 * Generate a signed session token containing user details
 * @param {object} payload 
 * @returns {string} token
 */
function generateToken(payload) {
  const exp = Date.now() + TOKEN_EXPIRY_MS;
  const fullPayload = { ...payload, exp };
  
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  
  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  hmac.update(encodedPayload);
  const signature = hmac.digest('base64url');
  
  return `${encodedPayload}.${signature}`;
}

/**
 * Verify a session token and return the payload if valid
 * @param {string} token 
 * @returns {object|null} payload or null if invalid/expired
 */
function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  
  const [encodedPayload, signature] = parts;
  
  const hmac = crypto.createHmac('sha256', JWT_SECRET);
  hmac.update(encodedPayload);
  const checkSignature = hmac.digest('base64url');
  
  if (signature !== checkSignature) {
    return null; // Invalid signature
  }
  
  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (Date.now() > payload.exp) {
      return null; // Expired token
    }
    return payload;
  } catch (error) {
    return null; // JSON parsing failed
  }
}

/**
 * Express Middleware to protect routes and verify credentials
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'Access denied. Token missing.' });
  }
  
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(403).json({ message: 'Access denied. Invalid or expired token.' });
  }
  
  req.user = payload;
  next();
}

/**
 * Express Middleware to restrict access to Admin role only
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'Admin') {
    return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
  }
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken,
  authenticateToken,
  requireAdmin
};
