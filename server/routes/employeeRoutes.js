const express = require('express');
const router = express.Router();
const Employee = require('../models/Employee');
const { hashPassword, authenticateToken, requireAdmin } = require('../config/authHelper');

// @route   GET /api/employees
// @desc    Get all active employees
router.get('/', authenticateToken, async (req, res) => {
  try {
    const employees = await Employee.find({ isActive: true }).sort({ name: 1 });
    res.json(employees);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/employees
// @desc    Add a new employee record (Admin only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, role, username, password } = req.body;
    if (!name || !role || !username || !password) {
      return res.status(400).json({ message: 'Name, role, username and password are required' });
    }

    // Check if employee name already exists
    const existingName = await Employee.findOne({ name });
    if (existingName) {
      if (!existingName.isActive) {
        existingName.role = role;
        existingName.username = username.toLowerCase();
        existingName.password = hashPassword(password);
        existingName.isActive = true;
        await existingName.save();
        return res.status(200).json(existingName);
      }
      return res.status(400).json({ message: 'Employee with this name already exists' });
    }

    // Check if username already exists
    const existingUsername = await Employee.findOne({ username: username.toLowerCase() });
    if (existingUsername) {
      return res.status(400).json({ message: 'Username is already taken' });
    }

    const hashedPassword = hashPassword(password);

    const newEmployee = await Employee.create({
      name,
      role,
      username: username.toLowerCase(),
      password: hashedPassword
    });

    res.status(201).json(newEmployee);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/employees/:id/password
// @desc    Reset password for an employee (Admin only)
router.put('/:id/password', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { password } = req.body;
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }

    const employee = await Employee.findById(req.params.id);
    if (!employee || !employee.isActive) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    employee.password = hashPassword(password);
    await employee.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/employees/:id
// @desc    Soft-delete / deactivate an employee (Admin only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    employee.isActive = false;
    await employee.save();
    res.json({ message: 'Employee deactivated successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
