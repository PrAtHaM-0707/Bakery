const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const Employee = require('./server/models/Employee');
const StockItem = require('./server/models/StockItem');
const CakeOrder = require('./server/models/CakeOrder');
const Attendance = require('./server/models/Attendance');
const StockLog = require('./server/models/StockLog');
const StockWastage = require('./server/models/StockWastage');
const { hashPassword } = require('./server/config/authHelper');

const clearDBAndSeed = async () => {
  try {
    const primaryURI = process.env.MONGODB_URI;
    if (!primaryURI) {
      throw new Error('No MONGODB_URI found in environment');
    }

    await mongoose.connect(primaryURI);
    console.log('MongoDB Connected for Seeding...');

    console.log('Clearing database collections for a fresh start...');
    await Employee.deleteMany({});
    await StockItem.deleteMany({});
    await CakeOrder.deleteMany({});
    await Attendance.deleteMany({});
    await StockLog.deleteMany({});
    await StockWastage.deleteMany({});
    console.log('All collections cleared successfully.');

    // Seed Initial Admin User
    console.log('Seeding initial Admin user...');
    await Employee.create({
      name: 'Administrator',
      role: 'Admin',
      username: 'admin',
      password: hashPassword('admin123')
    });
    console.log('Admin user seeded successfully. (username: admin, password: admin123)');

    // Seed Staff Users for other roles
    console.log('Seeding staff users for other roles...');
    await Employee.create([
      {
        name: 'Kitchen Staff',
        role: 'Kitchen',
        username: 'kitchen',
        password: hashPassword('kitchen123')
      },
      {
        name: 'Order Staff',
        role: 'Order Desk',
        username: 'order',
        password: hashPassword('order123')
      },
      {
        name: 'Delivery Staff',
        role: 'Delivery',
        username: 'delivery',
        password: hashPassword('delivery123')
      }
    ]);
    console.log('Staff users seeded successfully (kitchen/kitchen123, order/order123, delivery/delivery123).');

    // Modules will be seeded here individually as requested.

    // --- DASHBOARD / GENERAL MOCK DATA ---
    console.log('Seeding initial dashboard/general data...');

    // Seed Sample Stock Items (Provides Dashboard chart categories & inventory lists)
    await StockItem.create([
      { name: 'Flour (Premium)', category: 'Ingredients', unitType: 'kg', minStockLimit: 20, currentStock: 50, costPrice: 40 },
      { name: 'Sugar', category: 'Ingredients', unitType: 'kg', minStockLimit: 15, currentStock: 30, costPrice: 50 },
      { name: 'Dark Chocolate', category: 'Ingredients', unitType: 'kg', minStockLimit: 10, currentStock: 5, costPrice: 400 }, // Triggers Low Stock
      { name: 'Cake Boxes (1KG)', category: 'Packaging', unitType: 'pcs', minStockLimit: 100, currentStock: 80, costPrice: 15 }, // Triggers Low Stock
      { name: 'Golden Ribbon', category: 'Decorations', unitType: 'm', minStockLimit: 50, currentStock: 120, costPrice: 5 },
      { name: 'Silicon Spatula', category: 'Tools', unitType: 'pcs', minStockLimit: 5, currentStock: 8, costPrice: 120 },
      { name: 'Baking Tray (Large)', category: 'Tools', unitType: 'pcs', minStockLimit: 3, currentStock: 2, costPrice: 450 } // Triggers Low Stock
    ]);

    // Seed Sample Orders (Provides Dashboard Metrics like Revenue, Upcoming Deliveries etc)
    const todayLocal = new Date();
    const today = new Date(Date.UTC(todayLocal.getFullYear(), todayLocal.getMonth(), todayLocal.getDate(), 0, 0, 0, 0));
    const tomorrow = new Date(today);
    tomorrow.setUTCDate(today.getUTCDate() + 1);

    await CakeOrder.create([
      {
        customerName: 'John Doe',
        mobileNumber: '9988776655',
        deliveryDate: today,
        deliveryTime: '15:30',
        cakeKg: 1,
        cakeFlavour: 'Chocolate Truffle',
        cakeType: 'Birthday',
        deliveryAddress: '123 Main St, Appt 4B',
        deliveryType: 'Delivery',
        price: 800,
        advancePaid: 300,
        isBalancePaid: true,
        status: 'Delivered', // Counts towards today's revenue
        productionChecklist: { spongeReady: true, creamReady: true, decorationDone: true, packed: true }
      },
      {
        customerName: 'Sarah Smith',
        mobileNumber: '1122334455',
        deliveryDate: today,
        deliveryTime: '19:00',
        cakeKg: 2,
        cakeFlavour: 'Red Velvet',
        cakeType: 'Anniversary',
        deliveryAddress: '45 Lakeview Dr.',
        deliveryType: 'Delivery',
        price: 1500,
        advancePaid: 500,
        isBalancePaid: false,
        status: 'Pending', // Pending count + upcoming deliveries
        productionChecklist: { spongeReady: false, creamReady: false, decorationDone: false, packed: false }
      },
      {
        customerName: 'Mike Jones',
        mobileNumber: '5566778899',
        deliveryDate: tomorrow,
        deliveryTime: '11:00',
        cakeKg: 1.5,
        cakeFlavour: 'Vanilla',
        cakeType: 'Custom',
        deliveryAddress: 'Pickup',
        deliveryType: 'Pickup',
        price: 1200,
        advancePaid: 1200,
        isBalancePaid: true,
        status: 'In Production', // Tomorrow's order
        productionChecklist: { spongeReady: true, creamReady: false, decorationDone: false, packed: false }
      }
    ]);

    console.log('Dashboard metrics mock data seeded.');
    // -------------------------------------

    // --- INVENTORY MOCK DATA ---
    console.log('Seeding initial inventory mock data...');
    // Fetch seeded items to generate logs for them
    const stockItems = await StockItem.find({});
    const logDateLocal = new Date();
    const logDate = new Date(Date.UTC(logDateLocal.getFullYear(), logDateLocal.getMonth(), logDateLocal.getDate(), 0, 0, 0, 0));

    const logsArray = [];
    stockItems.forEach(item => {
      // Create a daily update mock log for each item
      logsArray.push({
        itemId: item._id,
        itemName: item.name,
        category: item.category,
        unitType: item.unitType,
        date: logDate,
        previousStock: item.currentStock + 5, // Pretend 5 were used
        usedToday: 5,
        addedToday: 0,
        finalStock: item.currentStock,
        remainingStock: item.currentStock    // Needed by StockLog model schema
      });
    });

    if (logsArray.length > 0) {
      await StockLog.insertMany(logsArray);
      console.log(`Seeded ${logsArray.length} StockLog daily reports.`);
    }

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
};

clearDBAndSeed();