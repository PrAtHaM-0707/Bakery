const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const CakeOrder = require('../models/CakeOrder');

// Ensure upload directory exists
const uploadDir = path.join(__dirname, '../../public/uploads/orders');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ==========================================
// Centralized Recipe Configuration (Flexible)
// ==========================================
const RECIPES = {
  spongeRatio: 0.50, // 50% sponge
  creamRatio: 0.50,  // 50% cream
  
  // Maps cake flavours to sponge categories
  spongeTypes: {
    'Chocolate Truffle': 'Chocolate Sponge',
    'Chocolate Ganache': 'Chocolate Sponge',
    'Black Forest': 'Chocolate Sponge',
    'Red Velvet': 'Red Velvet Sponge'
    // Default falls back to 'Vanilla Sponge'
  },
  
  // Maps cake flavours to cream categories
  creamTypes: {
    'Chocolate Truffle': 'Chocolate Ganache',
    'Chocolate Ganache': 'Chocolate Ganache',
    'Black Forest': 'Chocolate Ganache'
    // Default falls back to 'Fresh Cream'
  }
};

// Multer storage configuration for order photos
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

// @route   GET /api/orders
// @desc    Get cake orders (filters: date, startDate, endDate, status)
router.get('/', async (req, res) => {
  try {
    const { date, startDate, endDate, status } = req.query;
    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (date) {
      const parts = date.split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
      const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));
      filter.deliveryDate = { $gte: start, $lte: end };
    } else if (startDate || endDate) {
      filter.deliveryDate = {};
      if (startDate) {
        const parts = startDate.split('-');
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
        filter.deliveryDate.$gte = start;
      }
      if (endDate) {
        const parts = endDate.split('-');
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));
        filter.deliveryDate.$lte = end;
      }
    }

    const orders = await CakeOrder.find(filter).sort({ deliveryDate: 1, deliveryTime: 1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/orders/calendar-stats
// @desc    Get order counts per date for a given year and month
router.get('/calendar-stats', async (req, res) => {
  try {
    const { year, month } = req.query; // Month is 1-based (1-12)
    if (!year || !month) {
      return res.status(400).json({ message: 'Year and month are required.' });
    }

    const start = new Date(Date.UTC(parseInt(year), parseInt(month) - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(parseInt(year), parseInt(month), 0, 23, 59, 59, 999));

    const stats = await CakeOrder.aggregate([
      {
        $match: {
          deliveryDate: { $gte: start, $lte: end },
          status: { $ne: 'Cancelled' }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$deliveryDate' } },
          count: { $sum: 1 }
        }
      },
      {
        $project: {
          date: '$_id',
          count: 1,
          _id: 0
        }
      }
    ]);

    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/orders/production-summary
// @desc    Get aggregated flavor requirements and ingredient totals for a specific date
router.get('/production-summary', async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({ message: 'Date query parameter is required.' });
    }

    const parts = date.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const start = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, day, 23, 59, 59, 999));

    const summary = await CakeOrder.aggregate([
      {
        $match: {
          deliveryDate: { $gte: start, $lte: end },
          status: { $in: ['Pending', 'In Production', 'Ready'] } // Exclude Cancelled / Completed
        }
      },
      {
        $group: {
          _id: {
            flavour: '$cakeFlavour',
            type: '$cakeType'
          },
          count: { $sum: 1 },
          totalKg: { $sum: '$cakeKg' },
          orders: {
            $push: {
              id: '$_id',
              customerName: '$customerName',
              cakeKg: '$cakeKg',
              deliveryTime: '$deliveryTime',
              nameOnCake: '$nameOnCake',
              specialInstructions: '$specialInstructions',
              customDesignNotes: '$customDesignNotes'
            }
          }
        }
      },
      {
        $project: {
          flavour: '$_id.flavour',
          type: '$_id.type',
          count: 1,
          totalKg: 1,
          orders: 1,
          _id: 0
        }
      },
      {
        $sort: { count: -1, flavour: 1 }
      }
    ]);

    // Calculate ingredient aggregates dynamically
    const ingredients = {
      sponges: {
        'Vanilla Sponge': 0,
        'Chocolate Sponge': 0,
        'Red Velvet Sponge': 0
      },
      creams: {
        'Fresh Cream': 0,
        'Chocolate Ganache': 0
      }
    };

    summary.forEach(sum => {
      const spongeType = RECIPES.spongeTypes[sum.flavour] || 'Vanilla Sponge';
      const creamType = RECIPES.creamTypes[sum.flavour] || 'Fresh Cream';

      const spongeWeight = sum.totalKg * RECIPES.spongeRatio;
      const creamWeight = sum.totalKg * RECIPES.creamRatio;

      ingredients.sponges[spongeType] = (ingredients.sponges[spongeType] || 0) + spongeWeight;
      ingredients.creams[creamType] = (ingredients.creams[creamType] || 0) + creamWeight;
    });

    res.json({
      summary,
      ingredients
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/orders/sales-report
// @desc    Get daily, weekly, monthly sales totals, daily trend data, and status counts
router.get('/sales-report', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Week start (7 days ago)
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    // Month start (30 days ago)
    const monthStart = new Date();
    monthStart.setDate(monthStart.getDate() - 30);
    monthStart.setHours(0, 0, 0, 0);

    // 1. Calculate Totals (status = 'Delivered')
    const [todayRevenue, weekRevenue, monthRevenue] = await Promise.all([
      CakeOrder.aggregate([
        { $match: { deliveryDate: { $gte: todayStart, $lte: todayEnd }, status: 'Delivered' } },
        { $group: { _id: null, total: { $sum: '$price' } } }
      ]),
      CakeOrder.aggregate([
        { $match: { deliveryDate: { $gte: weekStart }, status: 'Delivered' } },
        { $group: { _id: null, total: { $sum: '$price' } } }
      ]),
      CakeOrder.aggregate([
        { $match: { deliveryDate: { $gte: monthStart }, status: 'Delivered' } },
        { $group: { _id: null, total: { $sum: '$price' } } }
      ])
    ]);

    // 2. Trend Data (grouped by date)
    const { startDate, endDate } = req.query;
    const trendFilter = { status: 'Delivered' };
    if (startDate || endDate) {
      trendFilter.deliveryDate = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        trendFilter.deliveryDate.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        trendFilter.deliveryDate.$lte = end;
      }
    } else {
      trendFilter.deliveryDate = { $gte: monthStart };
    }

    const trend = await CakeOrder.aggregate([
      { $match: trendFilter },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$deliveryDate' } },
          revenue: { $sum: '$price' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          date: '$_id',
          revenue: 1,
          count: 1,
          _id: 0
        }
      }
    ]);

    // 3. Order Status Counts
    const statusFilter = {};
    if (startDate || endDate) {
      statusFilter.deliveryDate = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        statusFilter.deliveryDate.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        statusFilter.deliveryDate.$lte = end;
      }
    }
    const statusCounts = await CakeOrder.aggregate([
      { $match: statusFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const formattedStatus = {
      Pending: 0,
      'In Production': 0,
      Ready: 0,
      Delivered: 0,
      Cancelled: 0
    };
    statusCounts.forEach(item => {
      if (formattedStatus[item._id] !== undefined) {
        formattedStatus[item._id] = item.count;
      }
    });

    res.json({
      totals: {
        today: todayRevenue[0] ? todayRevenue[0].total : 0,
        weekly: weekRevenue[0] ? weekRevenue[0].total : 0,
        monthly: monthRevenue[0] ? monthRevenue[0].total : 0
      },
      trend,
      statusCounts: formattedStatus
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/orders
// @desc    Book a new cake order
router.post('/', upload.single('photo'), async (req, res) => {
  try {
    const {
      customerName,
      mobileNumber,
      deliveryDate,
      deliveryTime,
      cakeKg,
      cakeFlavour,
      cakeType,
      nameOnCake,
      specialInstructions,
      customDesignNotes,
      deliveryType,
      deliveryAddress,
      price,
      advancePaid,
      paymentMode,
      isBalancePaid,
      balancePaymentMode
    } = req.body;

    if (Number(cakeKg) < 0.1) {
      return res.status(400).json({ message: 'Cake weight must be at least 0.1 kg.' });
    }
    if (Number(price) < 0 || Number(advancePaid) < 0) {
      return res.status(400).json({ message: 'Price and advance paid cannot be negative.' });
    }
    if (Number(advancePaid) > Number(price)) {
      return res.status(400).json({ message: 'Advance paid cannot exceed the total price.' });
    }

    const parts = deliveryDate.split('-');
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const normalizedDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));

    let photoPath = '';
    if (req.file) {
      photoPath = `/uploads/orders/${req.file.filename}`;
    }

    const newOrder = await CakeOrder.create({
      customerName,
      mobileNumber,
      deliveryDate: normalizedDate,
      deliveryTime,
      cakeKg: Number(cakeKg),
      cakeFlavour,
      cakeType,
      nameOnCake: nameOnCake || '',
      specialInstructions: specialInstructions || '',
      photoPath,
      customDesignNotes: customDesignNotes || '',
      deliveryType: deliveryType || 'Pickup',
      deliveryAddress: deliveryAddress || '',
      price: Number(price) || 0,
      advancePaid: Number(advancePaid) || 0,
      paymentMode: paymentMode || 'Cash',
      isBalancePaid: isBalancePaid === 'true' || isBalancePaid === true,
      balancePaymentMode: balancePaymentMode || 'Pending',
      status: 'Pending'
    });

    res.status(201).json(newOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   PUT /api/orders/:id
// @desc    Update a cake order (details or status)
router.put('/:id', upload.single('photo'), async (req, res) => {
  try {
    const updateData = { ...req.body };
    
    if (updateData.deliveryDate) {
      const parts = updateData.deliveryDate.split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const normalizedDate = new Date(Date.UTC(year, month, day, 0, 0, 0, 0));
      updateData.deliveryDate = normalizedDate;
    }

    if (updateData.cakeKg !== undefined) {
      updateData.cakeKg = Number(updateData.cakeKg);
    }

    if (updateData.price !== undefined) {
      updateData.price = Number(updateData.price) || 0;
    }

    if (updateData.advancePaid !== undefined) {
      updateData.advancePaid = Number(updateData.advancePaid) || 0;
    }

    if (updateData.isBalancePaid !== undefined) {
      updateData.isBalancePaid = updateData.isBalancePaid === 'true' || updateData.isBalancePaid === true;
    }

    if (req.file) {
      updateData.photoPath = `/uploads/orders/${req.file.filename}`;
    }

    const order = await CakeOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const finalCakeKg = updateData.cakeKg !== undefined ? Number(updateData.cakeKg) : order.cakeKg;
    const finalPrice = updateData.price !== undefined ? Number(updateData.price) : order.price;
    const finalAdvance = updateData.advancePaid !== undefined ? Number(updateData.advancePaid) : order.advancePaid;

    if (finalCakeKg < 0.1) {
      return res.status(400).json({ message: 'Cake weight must be at least 0.1 kg.' });
    }
    if (finalPrice < 0 || finalAdvance < 0) {
      return res.status(400).json({ message: 'Price and advance paid cannot be negative.' });
    }
    if (finalAdvance > finalPrice) {
      return res.status(400).json({ message: 'Advance paid cannot exceed the total price.' });
    }

    // Apply the update
    Object.assign(order, updateData);
    const updatedOrder = await order.save();

    res.json(updatedOrder);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   DELETE /api/orders/:id
// @desc    Cancel or delete an order (we soft-cancel, or delete, let's allow hard deletion)
router.delete('/:id', async (req, res) => {
  try {
    const order = await CakeOrder.findByIdAndDelete(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json({ message: 'Order deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/orders/:id/collect-balance
// @desc    Collect the remaining balance of an order
router.put('/:id/collect-balance', async (req, res) => {
  try {
    const { balancePaymentMode } = req.body;
    if (!balancePaymentMode || !['Cash', 'Online'].includes(balancePaymentMode)) {
      return res.status(400).json({ message: 'Valid balance payment mode is required (Cash or Online).' });
    }

    const order = await CakeOrder.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.isBalancePaid = true;
    order.balancePaymentMode = balancePaymentMode;
    await order.save();

    res.json(order);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;
