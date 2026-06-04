const mongoose = require('mongoose');

const stockWastageSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, 'Please select a date'],
      default: Date.now
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockItem',
      required: [true, 'Please reference a stock item']
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required']
    },
    quantity: {
      type: Number,
      required: [true, 'Please specify the wasted quantity'],
      min: [0, 'Quantity cannot be negative']
    },
    unitType: {
      type: String,
      required: [true, 'Unit type is required']
    },
    reason: {
      type: String,
      required: [true, 'Please specify a reason for wastage'],
      trim: true
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('StockWastage', stockWastageSchema);
