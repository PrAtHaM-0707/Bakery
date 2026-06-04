const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const { verifyPassword, generateToken, authenticateToken } = require('../config/authHelper');

// @route   POST /api/auth/login
// @desc    Authenticate employee and return token
router.post('/login', async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  try {
    console.log(`[AUTH] Login attempt from IP: ${ip} | Username: ${req.body.username || 'N/A'}`);
    
    const { username, password } = req.body;
    if (!username || !password) {
      console.warn(`[AUTH] Failed login (Missing credentials) | IP: ${ip}`);
      return res.status(400).json({ message: 'Username and password are required' });
    }

    const employee = await Employee.findOne({ username: username.toLowerCase(), isActive: true });
    if (!employee) {
      console.warn(`[AUTH] Failed login (User not found or inactive) | Username: ${username} | IP: ${ip}`);
      return res.status(400).json({ message: 'Invalid username or password' });
    }

    const isMatch = verifyPassword(password, employee.password);
    if (!isMatch) {
      console.warn(`[AUTH] Failed login (Incorrect password) | Username: ${username} | IP: ${ip}`);
      return res.status(400).json({ message: 'Invalid username or password' });
    }

    const payload = {
      id: employee._id,
      name: employee.name,
      username: employee.username,
      role: employee.role
    };

    const token = generateToken(payload);

    console.log(`[AUTH] Successful login | Username: ${username} | Role: ${employee.role} | IP: ${ip}`);

    res.json({
      token,
      employee: {
        id: employee._id,
        name: employee.name,
        username: employee.username,
        role: employee.role
      }
    });
  } catch (error) {
    console.error(`[AUTH] Login error | IP: ${ip} | Error: ${error.message}`);
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/auth/me
// @desc    Get active user session
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const employee = await Employee.findById(req.user.id);
    if (!employee || !employee.isActive) {
      return res.status(404).json({ message: 'Employee session no longer active' });
    }

    res.json({
      id: employee._id,
      name: employee.name,
      username: employee.username,
      role: employee.role
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
