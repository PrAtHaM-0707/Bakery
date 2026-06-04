const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add an employee name'],
      unique: true,
      trim: true
    },
    role: {
      type: String,
      required: [true, 'Please specify a role'],
      enum: ['Admin', 'Kitchen', 'Order Desk', 'Delivery']
    },
    username: {
      type: String,
      required: [true, 'Please specify a username'],
      unique: true,
      trim: true,
      lowercase: true
    },
    password: {
      type: String,
      required: [true, 'Please specify a password']
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Employee', employeeSchema);
