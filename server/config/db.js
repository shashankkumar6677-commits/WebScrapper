const mongoose = require('mongoose');

let cachedPromise = null;

/**
 * Connect the Express application to MongoDB via Mongoose.
 * Caches the connection promise so serverless environments (e.g. Vercel) reuse connections.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const connectionString = uri || 'mongodb://localhost:27017/webscraper';

  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(connectionString, {
        serverSelectionTimeoutMS: 10000,
      })
      .then((conn) => {
        console.log(
          `MongoDB connected: ${conn.connection.host} (db: ${conn.connection.name})`
        );
        return conn;
      })
      .catch((err) => {
        cachedPromise = null;
        throw err;
      });
  }

  return cachedPromise;
}

module.exports = connectDB;
