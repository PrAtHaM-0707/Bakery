const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const connectDB = require('./server/config/db');
const stockRoutes = require('./server/routes/stockRoutes');
const orderRoutes = require('./server/routes/orderRoutes');
const wastageRoutes = require('./server/routes/wastageRoutes');
const employeeRoutes = require('./server/routes/employeeRoutes');
const attendanceRoutes = require('./server/routes/attendanceRoutes');
const authRoutes = require('./server/routes/authRoutes');
const financeRoutes = require('./server/routes/financeRoutes');

// Load env variables
dotenv.config();

// Connect to database
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploads from the public/uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Serve Vite frontend production build static assets
app.use(express.static(path.join(__dirname, 'frontend/dist')));

// API Routes
app.use('/api/stock', stockRoutes);
app.use('/api/stock/wastage', wastageRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/finance', financeRoutes);

// Catch-all route to serve the SPA
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend/dist', 'index.html'));
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
});
