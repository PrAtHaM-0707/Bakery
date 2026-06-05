const express = require('express');
const router = express.Router();
const CakeOrder = require('../models/CakeOrder');
const StockLog = require('../models/StockLog');
const StockWastage = require('../models/StockWastage');
const StockItem = require('../models/StockItem');
const CustomTransaction = require('../models/CustomTransaction');
const { authenticateToken, requireAdmin } = require('../config/authHelper');

// @route   GET /api/finance/summary
// @desc    Retrieve detailed financial profit and loss summary with order details & manual ledger custom entries
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    let start, end;
    if (startDate) {
      const parts = startDate.split('-');
      start = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 0, 0, 0, 0));
    } else {
      const d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
    }

    if (endDate) {
      const parts = endDate.split('-');
      end = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 23, 59, 59, 999));
    } else {
      const d = new Date();
      end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
    }

    // Fetch all stock items to resolve unit cost prices
    const items = await StockItem.find({});
    const costPriceMap = {};
    items.forEach(item => {
      costPriceMap[item._id.toString()] = item.costPrice || 0;
    });

    // Fetch non-cancelled orders in date range
    const activeOrders = await CakeOrder.find({
      status: { $ne: 'Cancelled' },
      deliveryDate: { $gte: start, $lte: end }
    });

    // Fetch manual custom transactions
    const customTransactions = await CustomTransaction.find({
      date: { $gte: start, $lte: end }
    });

    // Calculate Order Metrics
    let orderProjected = 0;
    let orderCollected = 0;
    let orderCash = 0;
    let orderOnline = 0;
    let outstandingReceivables = 0;

    activeOrders.forEach(order => {
      orderProjected += order.price || 0;
      
      const adv = order.advancePaid || 0;
      orderCollected += adv;
      if (order.paymentMode === 'Online') {
        orderOnline += adv;
      } else {
        orderCash += adv;
      }

      const balance = (order.price || 0) - adv;
      if (order.isBalancePaid) {
        orderCollected += balance;
        if (order.balancePaymentMode === 'Online') {
          orderOnline += balance;
        } else {
          orderCash += balance;
        }
      } else {
        outstandingReceivables += balance;
      }
    });

    // Calculate Custom Transaction Income/Expenses
    let otherIncome = 0;
    let otherExpense = 0;
    let cashOtherIncome = 0;
    let onlineOtherIncome = 0;
    let cashOtherExpense = 0;
    let onlineOtherExpense = 0;

    customTransactions.forEach(t => {
      if (t.type === 'Income') {
        otherIncome += t.amount;
        if (t.paymentMode === 'Online') {
          onlineOtherIncome += t.amount;
        } else {
          cashOtherIncome += t.amount;
        }
      } else {
        otherExpense += t.amount;
        if (t.paymentMode === 'Online') {
          onlineOtherExpense += t.amount;
        } else {
          cashOtherExpense += t.amount;
        }
      }
    });

    // Calculate Purchase Expenses
    const stockLogs = await StockLog.find({
      date: { $gte: start, $lte: end }
    });
    
    let totalPurchaseExpense = 0;
    stockLogs.forEach(log => {
      const cost = costPriceMap[log.itemId.toString()] || 0;
      totalPurchaseExpense += (log.addedToday || 0) * cost;
    });

    // Calculate Wastage Expenses
    const wastages = await StockWastage.find({
      date: { $gte: start, $lte: end }
    });
    
    let totalWastageExpense = 0;
    wastages.forEach(waste => {
      const cost = costPriceMap[waste.itemId.toString()] || 0;
      totalWastageExpense += (waste.quantity || 0) * cost;
    });

    // Combined Totals
    const totalRevenueCollected = orderCollected + otherIncome;
    const totalProjectedRevenue = orderProjected + otherIncome;
    const totalExpenses = totalPurchaseExpense + totalWastageExpense + otherExpense;
    const cashCollections = orderCash + cashOtherIncome;
    const onlineCollections = orderOnline + onlineOtherIncome;

    // Generate daily collections and trends
    const dailyData = {};
    const cur = new Date(start);
    while (cur <= end) {
      const dateStr = cur.toISOString().split('T')[0];
      dailyData[dateStr] = { date: dateStr, revenue: 0, cash: 0, online: 0, expense: 0 };
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    // Populate daily order revenues and trends
    activeOrders.forEach(order => {
      const dateStr = new Date(order.deliveryDate).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        const adv = order.advancePaid || 0;
        const balance = (order.price || 0) - adv;

        dailyData[dateStr].revenue += adv;
        if (order.paymentMode === 'Online') {
          dailyData[dateStr].online += adv;
        } else {
          dailyData[dateStr].cash += adv;
        }

        if (order.isBalancePaid) {
          dailyData[dateStr].revenue += balance;
          if (order.balancePaymentMode === 'Online') {
            dailyData[dateStr].online += balance;
          } else {
            dailyData[dateStr].cash += balance;
          }
        }
      }
    });

    // Populate daily custom transactions
    customTransactions.forEach(t => {
      const dateStr = new Date(t.date).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        if (t.type === 'Income') {
          dailyData[dateStr].revenue += t.amount;
          if (t.paymentMode === 'Online') {
            dailyData[dateStr].online += t.amount;
          } else {
            dailyData[dateStr].cash += t.amount;
          }
        } else {
          dailyData[dateStr].expense += t.amount;
        }
      }
    });

    // Populate daily purchase expenses
    stockLogs.forEach(log => {
      const dateStr = new Date(log.date).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        const cost = costPriceMap[log.itemId.toString()] || 0;
        dailyData[dateStr].expense += (log.addedToday || 0) * cost;
      }
    });

    // Populate daily wastage expenses
    wastages.forEach(waste => {
      const dateStr = new Date(waste.date).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        const cost = costPriceMap[waste.itemId.toString()] || 0;
        dailyData[dateStr].expense += (waste.quantity || 0) * cost;
      }
    });

    const trend = Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      projectedRevenue: totalProjectedRevenue,
      revenueCollected: totalRevenueCollected,
      cashCollections,
      onlineCollections,
      outstandingReceivables,
      purchaseExpense: totalPurchaseExpense,
      wastageExpense: totalWastageExpense,
      otherExpense,
      otherIncome,
      actualNetProfit: totalRevenueCollected - totalExpenses,
      projectedNetProfit: totalProjectedRevenue - totalExpenses,
      trend
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/finance/transactions
// @desc    Get all custom manual ledger transactions
router.get('/transactions', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    let filter = {};
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const parts = startDate.split('-');
        filter.date.$gte = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 0, 0, 0, 0));
      }
      if (endDate) {
        const parts = endDate.split('-');
        filter.date.$lte = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 23, 59, 59, 999));
      }
    }
    const transactions = await CustomTransaction.find(filter).sort({ date: -1 });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/finance/transactions
// @desc    Create a new manual ledger transaction (Admin only)
router.post('/transactions', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { date, type, category, amount, description, paymentMode } = req.body;
    if (!date || !type || !category || !amount) {
      return res.status(400).json({ message: 'Date, type, category and amount are required.' });
    }

    const parts = date.split('-');
    const utcDate = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0, 0));

    const transaction = await CustomTransaction.create({
      date: utcDate,
      type,
      category,
      amount: Number(amount),
      description: description || '',
      paymentMode: paymentMode || 'Cash'
    });

    res.status(201).json(transaction);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/finance/transactions/:id
// @desc    Update an existing manual transaction (Admin only)
router.put('/transactions/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { date, type, category, amount, description, paymentMode } = req.body;
    const transaction = await CustomTransaction.findById(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }

    if (date) {
      const parts = date.split('-');
      transaction.date = new Date(Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0, 0));
    }
    if (type) transaction.type = type;
    if (category) transaction.category = category;
    if (amount !== undefined) transaction.amount = Number(amount);
    if (description !== undefined) transaction.description = description;
    if (paymentMode) transaction.paymentMode = paymentMode;

    await transaction.save();
    res.json(transaction);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/finance/transactions/:id
// @desc    Delete a manual transaction (Admin only)
router.delete('/transactions/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const transaction = await CustomTransaction.findByIdAndDelete(req.params.id);
    if (!transaction) {
      return res.status(404).json({ message: 'Transaction not found' });
    }
    res.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
