const express = require('express');
const router = express.Router();
const StockWastage = require('../models/StockWastage');
const StockItem = require('../models/StockItem');

// @route   POST /api/stock/wastage
// @desc    Record new stock wastage and deduct from stock inventory
router.post('/', async (req, res) => {
  try {
    const { date, itemId, quantity, reason } = req.body;

    if (!itemId || !quantity || !reason) {
      return res.status(400).json({ message: 'Item ID, quantity, and reason are required.' });
    }

    const item = await StockItem.findById(itemId);
    if (!item) {
      return res.status(404).json({ message: 'Stock item not found' });
    }

    let wastageDate;
    if (date) {
      const parts = date.split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      wastageDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    } else {
      const now = new Date();
      wastageDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0));
    }

    // Create wastage entry
    const wastage = await StockWastage.create({
      date: wastageDate,
      itemId: item._id,
      itemName: item.name,
      quantity: Number(quantity),
      unitType: item.unitType,
      reason
    });

    // Deduct quantity from item stock
    item.currentStock -= Number(quantity);
    if (item.currentStock < 0) {
      item.currentStock = 0;
    }
    await item.save();

    res.status(201).json(wastage);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   GET /api/stock/wastage
// @desc    Retrieve all wastage logs (filter optional by date or itemId)
router.get('/', async (req, res) => {
  try {
    const { date, startDate, endDate, itemId } = req.query;
    const filter = {};

    if (itemId) {
      filter.itemId = itemId;
    }

    if (date) {
      const parts = date.split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const queryDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
      filter.date = queryDate;
    } else if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const parts = startDate.split('-');
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
        filter.date.$gte = start;
      }
      if (endDate) {
        const parts = endDate.split('-');
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));
        filter.date.$lte = end;
      }
    }

    const logs = await StockWastage.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
