const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: [true, 'Please reference an employee']
    },
    employeeName: {
      type: String,
      required: [true, 'Employee name is required']
    },
    date: {
      type: Date,
      required: [true, 'Date is required']
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: ['Present', 'Late', 'Absent']
    },
    clockIn: {
      type: String,
      default: '' // Format: "HH:MM" e.g. "09:00"
    },
    clockOut: {
      type: String,
      default: '' // Format: "HH:MM" e.g. "17:00"
    },
    workingHours: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Compound index to prevent duplicate records for same employee on same date
attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
