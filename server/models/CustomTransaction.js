const mongoose = require('mongoose');

const customTransactionSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, 'Transaction date is required']
    },
    type: {
      type: String,
      enum: ['Income', 'Expense'],
      required: [true, 'Transaction type is required']
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than zero']
    },
    description: {
      type: String,
      trim: true,
      default: ''
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'Online'],
      default: 'Cash'
    }
  },
  {
    timestamps: true
  }
);

customTransactionSchema.index({ date: 1 });

module.exports = mongoose.model('CustomTransaction', customTransactionSchema);
