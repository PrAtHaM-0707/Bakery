const mongoose = require('mongoose');

const stockLogSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, 'Please specify a date']
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StockItem',
      required: [true, 'Please associate an item']
    },
    itemName: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    unitType: {
      type: String,
      required: true
    },
    previousStock: {
      type: Number,
      required: true,
      min: 0
    },
    usedToday: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    addedToday: {
      type: Number,
      required: true,
      min: 0,
      default: 0
    },
    remainingStock: {
      type: Number,
      required: true,
      min: 0
    }
  },
  {
    timestamps: true
  }
);

// Compound unique index to prevent duplicate logs per item on the same day
stockLogSchema.index({ date: 1, itemId: 1 }, { unique: true });

module.exports = mongoose.model('StockLog', stockLogSchema);
