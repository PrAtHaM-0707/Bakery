const mongoose = require('mongoose');

const cakeOrderSchema = new mongoose.Schema(
  {
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    mobileNumber: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true
    },
    deliveryDate: {
      type: Date,
      required: [true, 'Delivery/Pickup date is required']
    },
    deliveryTime: {
      type: String,
      required: [true, 'Delivery/Pickup time is required'],
      trim: true
    },
    cakeKg: {
      type: Number,
      required: [true, 'Cake weight (KG) is required'],
      min: [0.1, 'Cake weight must be at least 0.1 kg']
    },
    cakeFlavour: {
      type: String,
      required: [true, 'Cake flavour is required'],
      trim: true
    },
    cakeType: {
      type: String,
      required: [true, 'Cake type is required'],
      trim: true
    },
    nameOnCake: {
      type: String,
      trim: true,
      default: ''
    },
    specialInstructions: {
      type: String,
      trim: true,
      default: ''
    },
    photoPath: {
      type: String,
      default: ''
    },
    customDesignNotes: {
      type: String,
      trim: true,
      default: ''
    },
    deliveryType: {
      type: String,
      required: [true, 'Delivery type is required'],
      enum: ['Pickup', 'Delivery'],
      default: 'Pickup'
    },
    deliveryAddress: {
      type: String,
      trim: true,
      default: ''
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price cannot be negative']
    },
    advancePaid: {
      type: Number,
      default: 0,
      min: [0, 'Advance paid cannot be negative']
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'Online'],
      default: 'Cash'
    },
    isBalancePaid: {
      type: Boolean,
      default: false
    },
    balancePaymentMode: {
      type: String,
      enum: ['Cash', 'Online', 'Pending'],
      default: 'Pending'
    },
    status: {
      type: String,
      required: true,
      enum: ['Pending', 'In Production', 'Ready', 'Delivered', 'Cancelled'],
      default: 'Pending'
    },
    productionChecklist: {
      spongeReady: { type: Boolean, default: false },
      creamReady: { type: Boolean, default: false },
      decorationDone: { type: Boolean, default: false },
      packed: { type: Boolean, default: false }
    }
  },
  {
    timestamps: true
  }
);

// Index on deliveryDate to quickly search date-wise orders
cakeOrderSchema.index({ deliveryDate: 1 });

module.exports = mongoose.model('CakeOrder', cakeOrderSchema);
