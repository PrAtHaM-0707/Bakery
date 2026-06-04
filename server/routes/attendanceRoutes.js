const express = require('express');
const router = express.Router();
const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');

// Helper to calculate decimal working hours between two times (HH:MM)
function calculateHours(clockIn, clockOut) {
  if (!clockIn || !clockOut) return 0;
  const [inH, inM] = clockIn.split(':').map(Number);
  const [outH, outM] = clockOut.split(':').map(Number);
  const diffMin = (outH * 60 + outM) - (inH * 60 + inM);
  return Math.max(0, parseFloat((diffMin / 60).toFixed(2)));
}

// @route   GET /api/attendance
// @desc    Get attendance logs (filter by date)
router.get('/', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ message: 'Date parameter is required' });
    }

    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));

    const logs = await Attendance.find({ date: { $gte: start, $lte: end } });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/attendance
// @desc    Add or update employee attendance for a date (manually logged by Admin)
router.post('/', async (req, res) => {
  try {
    const { employeeId, date, status, clockIn, clockOut } = req.body;
    if (!employeeId || !date || !status) {
      return res.status(400).json({ message: 'Employee ID, date, and status are required' });
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const normalizedDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));

    let calculatedStatus = status;
    let workingHours = 0;

    if (status === 'Present') {
      // Automatic 'Late' detection based on 9:05 AM threshold
      if (clockIn) {
        const [h, m] = clockIn.split(':').map(Number);
        if (h > 9 || (h === 9 && m > 5)) {
          calculatedStatus = 'Late';
        }
      }
      workingHours = calculateHours(clockIn, clockOut);
    } else {
      // If absent, reset time fields
      workingHours = 0;
    }

    // Upsert the record (create or update)
    const record = await Attendance.findOneAndUpdate(
      { employeeId, date: normalizedDate },
      {
        employeeName: employee.name,
        status: calculatedStatus,
        clockIn: status === 'Present' ? (clockIn || '') : '',
        clockOut: status === 'Present' ? (clockOut || '') : '',
        workingHours
      },
      { new: true, upsert: true, runValidators: true }
    );

    res.json(record);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   GET /api/attendance/dashboard-summary
// @desc    Retrieve daily attendance totals for dashboard widgets
router.get('/dashboard-summary', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ message: 'Date parameter is required' });
    }

    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));

    const logs = await Attendance.find({ date: { $gte: start, $lte: end } });

    let present = 0;
    let late = 0;
    let absent = 0;
    let totalHours = 0;

    logs.forEach(log => {
      if (log.status === 'Present') {
        present++;
      } else if (log.status === 'Late') {
        late++;
      } else if (log.status === 'Absent') {
        absent++;
      }
      totalHours += log.workingHours;
    });

    res.json({
      present,
      late,
      absent,
      totalHours: parseFloat(totalHours.toFixed(2))
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
