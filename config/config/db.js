const dns = require("dns");
const mongoose = require("mongoose");

try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {
  // Ignore if not permitted
}

// Connection event listeners for resilience
mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB connection disconnected. Mongoose will attempt reconnection...");
});

mongoose.connection.on("reconnected", () => {
  console.log("MongoDB connection reconnected successfully.");
});

mongoose.connection.on("error", (err) => {
  console.error(`MongoDB connection error: ${err.message}`);
});

const connectDB = async () => {
  const maxAttempts = Number(process.env.DB_CONNECT_RETRIES) || 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const conn = await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 45000,
        maxIdleTimeMS: 60000, // Recycle idle connections every 60s before Atlas terminates them at 300s
        heartbeatFrequencyMS: 10000, // Check replica set topology every 10s
        minPoolSize: 1,
        maxPoolSize: 10,
      });
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      console.error(`MongoDB connection failed (attempt ${attempt}/${maxAttempts}): ${error.message}`);

      if (attempt === maxAttempts) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  }
};

module.exports = connectDB;
