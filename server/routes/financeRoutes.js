const express = require('express');
const router = express.Router();
const CakeOrder = require('../models/CakeOrder');
const StockLog = require('../models/StockLog');
const StockWastage = require('../models/StockWastage');
const StockItem = require('../models/StockItem');
const { authenticateToken } = require('../config/authHelper');

// @route   GET /api/finance/summary
// @desc    Retrieve detailed financial profit and loss summary with cash/online tracking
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

    let totalProjectedRevenue = 0;
    let totalRevenueCollected = 0;
    let cashCollections = 0;
    let onlineCollections = 0;
    let outstandingReceivables = 0;

    activeOrders.forEach(order => {
      totalProjectedRevenue += order.price || 0;

      // Advance payment portion
      const adv = order.advancePaid || 0;
      totalRevenueCollected += adv;
      if (order.paymentMode === 'Online') {
        onlineCollections += adv;
      } else {
        cashCollections += adv;
      }

      // Balance payment portion
      const balance = (order.price || 0) - adv;
      if (order.isBalancePaid) {
        totalRevenueCollected += balance;
        if (order.balancePaymentMode === 'Online') {
          onlineCollections += balance;
        } else {
          cashCollections += balance;
        }
      } else {
        outstandingReceivables += balance;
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

    const totalExpenses = totalPurchaseExpense + totalWastageExpense;

    // Generate daily collections and cash vs online trends
    const dailyData = {};
    
    // Initialize days in range
    const cur = new Date(start);
    while (cur <= end) {
      const dateStr = cur.toISOString().split('T')[0];
      dailyData[dateStr] = { date: dateStr, revenue: 0, cash: 0, online: 0, expense: 0 };
      cur.setUTCDate(cur.getUTCDate() + 1);
    }

    // Populate daily order revenues and payment channel trends
    activeOrders.forEach(order => {
      const dateStr = new Date(order.deliveryDate).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        const adv = order.advancePaid || 0;
        const balance = (order.price || 0) - adv;

        // Advance
        dailyData[dateStr].revenue += adv;
        if (order.paymentMode === 'Online') {
          dailyData[dateStr].online += adv;
        } else {
          dailyData[dateStr].cash += adv;
        }

        // Balance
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
      actualNetProfit: totalRevenueCollected - totalExpenses,
      projectedNetProfit: totalProjectedRevenue - totalExpenses,
      trend
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
