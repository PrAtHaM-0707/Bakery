const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const StockItem = require('../models/StockItem');
const StockLog = require('../models/StockLog');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp|gif/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// @route   GET /api/stock
// @desc    Get all active stock items
router.get('/', async (req, res) => {
  try {
    const items = await StockItem.find({ isActive: true }).sort({ name: 1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/stock/low-stock
// @desc    Get all active items that are below or equal to their minimum stock limit
router.get('/low-stock', async (req, res) => {
  try {
    const items = await StockItem.find({
      isActive: true,
      $expr: { $lte: ['$currentStock', '$minStockLimit'] }
    }).sort({ name: 1 });
    res.json(items);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/stock
// @desc    Add a new inventory item
router.post('/', upload.single('image'), async (req, res) => {
  try {
    const { name, category, unitType, minStockLimit, currentStock, supplierName, costPrice } = req.body;
    if (Number(minStockLimit) < 0 || Number(currentStock) < 0 || (costPrice !== undefined && Number(costPrice) < 0)) {
      return res.status(400).json({ message: 'Stock limit, current stock, and cost price cannot be negative' });
    }
    let imagePath = '';
    if (req.file) {
      imagePath = `/uploads/${req.file.filename}`;
    }

    // Check if item name already exists
    const existing = await StockItem.findOne({ name });
    if (existing) {
      if (!existing.isActive) {
        // Reactivate and update values
        existing.category = category;
        existing.unitType = unitType;
        existing.minStockLimit = Number(minStockLimit);
        existing.currentStock = Number(currentStock);
        existing.supplierName = supplierName || '';
        existing.costPrice = costPrice !== undefined ? Number(costPrice) : 0;
        if (imagePath) existing.imagePath = imagePath;
        existing.isActive = true;
        await existing.save();
        return res.status(200).json(existing);
      }
      return res.status(400).json({ message: 'An item with this name already exists' });
    }

    const newItem = await StockItem.create({
      name,
      category,
      unitType,
      minStockLimit: Number(minStockLimit),
      currentStock: Number(currentStock),
      supplierName: supplierName || '',
      costPrice: costPrice !== undefined ? Number(costPrice) : 0,
      imagePath
    });

    res.status(201).json(newItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/stock/:id
// @desc    Edit an inventory item
router.put('/:id', upload.single('image'), async (req, res) => {
  try {
    const { name, category, unitType, minStockLimit, currentStock, supplierName, costPrice } = req.body;
    if ((minStockLimit !== undefined && Number(minStockLimit) < 0) || 
        (currentStock !== undefined && Number(currentStock) < 0) || 
        (costPrice !== undefined && Number(costPrice) < 0)) {
      return res.status(400).json({ message: 'Stock limit, current stock, and cost price cannot be negative' });
    }
    const item = await StockItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }

    if (name && name !== item.name) {
      const existing = await StockItem.findOne({ name, _id: { $ne: req.params.id } });
      if (existing) {
        return res.status(400).json({ message: 'An item with this name already exists' });
      }
    }

    item.name = name || item.name;
    item.category = category || item.category;
    item.unitType = unitType || item.unitType;
    if (minStockLimit !== undefined) item.minStockLimit = Number(minStockLimit);
    if (currentStock !== undefined) item.currentStock = Number(currentStock);
    if (supplierName !== undefined) item.supplierName = supplierName;
    if (costPrice !== undefined) item.costPrice = Number(costPrice);
    
    if (req.file) {
      item.imagePath = `/uploads/${req.file.filename}`;
    }

    const updatedItem = await item.save();
    res.json(updatedItem);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   DELETE /api/stock/:id
// @desc    Soft delete an inventory item
router.delete('/:id', async (req, res) => {
  try {
    const item = await StockItem.findById(req.params.id);
    if (!item) {
      return res.status(404).json({ message: 'Item not found' });
    }
    item.isActive = false;
    await item.save();
    res.json({ message: 'Item removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/stock/log
// @desc    Get historical reports / logs (filter by date, date range or item)
router.get('/log', async (req, res) => {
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

    const logs = await StockLog.find(filter).sort({ date: -1, itemName: 1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/stock/daily-update
// @desc    Submit daily inventory update (log history and update current stock)
router.post('/daily-update', async (req, res) => {
  try {
    const { date, updates } = req.body;
    if (!date || !updates || !Array.isArray(updates)) {
      return res.status(400).json({ message: 'Invalid data. Date and updates array are required.' });
    }

    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const logDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));

    const savedLogs = [];

    for (const update of updates) {
      const { itemId, usedToday = 0, addedToday = 0 } = update;
      if (Number(usedToday) < 0 || Number(addedToday) < 0) {
        return res.status(400).json({ message: 'Stock usage and addition values cannot be negative.' });
      }
      const item = await StockItem.findById(itemId);
      if (!item) continue;

      // Find if a log entry already exists for this date and item
      let existingLog = await StockLog.findOne({ date: logDate, itemId: item._id });

      const prevStockVal = existingLog ? existingLog.previousStock : item.currentStock;
      const remStockVal = prevStockVal - Number(usedToday) + Number(addedToday);

      // Adjust the item's current stock
      const oldRemaining = existingLog ? existingLog.remainingStock : item.currentStock;
      const diff = remStockVal - oldRemaining;

      item.currentStock += diff;
      if (item.currentStock < 0) item.currentStock = 0;
      await item.save();

      if (existingLog) {
        existingLog.usedToday = Number(usedToday);
        existingLog.addedToday = Number(addedToday);
        existingLog.remainingStock = remStockVal;
        await existingLog.save();
        savedLogs.push(existingLog);
      } else {
        const newLog = await StockLog.create({
          date: logDate,
          itemId: item._id,
          itemName: item.name,
          category: item.category,
          unitType: item.unitType,
          previousStock: prevStockVal,
          usedToday: Number(usedToday),
          addedToday: Number(addedToday),
          remainingStock: remStockVal
        });
        savedLogs.push(newLog);
      }
    }

    res.json({ message: 'Daily stock update processed successfully', logs: savedLogs });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
