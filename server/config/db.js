// @ts-nocheck
const path = require("path");
const mongoose = require("mongoose");

// Load server/.env regardless of where Node is executed from
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is not set. Add it to server/.env.");
  }

  try {
    const connection = await mongoose.connect(mongoUri, {
      dbName: process.env.MONGO_DB_NAME || "delivery_tracking",
    });

    console.log("================================");
    console.log("MongoDB Connected Successfully!");
    console.log("Database:", connection.connection.name);
    console.log("================================");
  } catch (error) {
    console.error("MongoDB Connection Error:", error.message);
    throw error;
  }
};

module.exports = connectDB;