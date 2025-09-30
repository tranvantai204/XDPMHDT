const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { findUserByEmail, createUser } = require('../utils/storage');
const { verifyJwt } = require('../middleware/auth');

const router = express.Router();

// Helper to generate JWT
function signToken(payload) {
  const secret = process.env.JWT_SECRET || 'dev_secret';
  const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
  return jwt.sign(payload, secret, { expiresIn });
}

router.post('/register', async (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  const existing = findUserByEmail(email);
  if (existing) {
    return res.status(409).json({ error: 'Email already registered' });
  }
  try {
    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = {
      id: Date.now().toString(),
      email: String(email).toLowerCase(),
      name: name || '',
      passwordHash,
      createdAt: new Date().toISOString()
    };
    createUser(user);
    const token = signToken({ id: user.id, email: user.email });
    return res.status(201).json({
      message: 'Registered successfully',
      token,
      user: { id: user.id, email: user.email, name: user.name }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to register user' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  const user = findUserByEmail(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const ok = await bcrypt.compare(String(password), user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const token = signToken({ id: user.id, email: user.email });
  return res.json({
    message: 'Login successful',
    token,
    user: { id: user.id, email: user.email, name: user.name }
  });
});

router.get('/me', verifyJwt, (req, res) => {
  return res.json({ user: req.user });
});

// Verify token validity (no data change)
router.post('/verify-token', (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(400).json({ error: 'token is required' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret');
    return res.json({ valid: true, payload });
  } catch (err) {
    return res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
});

// Example protected route returning some secret data
router.get('/protected', verifyJwt, (req, res) => {
  return res.json({ secret: 'This is protected data', user: req.user });
});

module.exports = router;


