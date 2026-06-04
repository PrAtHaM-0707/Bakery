const mongoose = require('mongoose');

const connectDB = async () => {
  const primaryURI = process.env.MONGODB_URI;

  try {
    if (primaryURI) {
      console.log('Attempting to connect to primary MongoDB Atlas...');
      const conn = await mongoose.connect(primaryURI, {
        serverSelectionTimeoutMS: 5000
      });
      console.log(`MongoDB Connected (Primary Atlas): ${conn.connection.host}`);
    } else {
      throw new Error('No MONGODB_URI found in environment');
    }
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

module.exports = connectDB;
