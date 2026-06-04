const mongoose = require('mongoose');

const stockItemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add an item name'],
      unique: true,
      trim: true
    },
    category: {
      type: String,
      required: [true, 'Please add a category'],
      trim: true
    },
    unitType: {
      type: String,
      required: [true, 'Please specify a unit type'],
      trim: true
    },
    minStockLimit: {
      type: Number,
      required: [true, 'Please add a minimum stock limit'],
      min: [0, 'Minimum stock limit cannot be negative']
    },
    currentStock: {
      type: Number,
      required: [true, 'Please add current stock'],
      min: [0, 'Current stock cannot be negative']
    },
    supplierName: {
      type: String,
      trim: true,
      default: ''
    },
    costPrice: {
      type: Number,
      default: 0,
      min: [0, 'Cost price cannot be negative']
    },
    imagePath: {
      type: String,
      default: ''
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

module.exports = mongoose.model('StockItem', stockItemSchema);
