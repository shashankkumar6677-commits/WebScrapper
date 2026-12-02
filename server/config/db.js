const mongoose = require('mongoose');

/**
 * Connect the Express application to MongoDB via Mongoose.
 * Uses MONGODB_URI from environment variables (defaults to local webscraper DB).
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  const connectionString = uri || 'mongodb://localhost:27017/webscraper';
  const conn = await mongoose.connect(connectionString, {
    serverSelectionTimeoutMS: 10000,
  });
  console.log(
    `MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`
  );
  return conn;
}

module.exports = connectDB;

