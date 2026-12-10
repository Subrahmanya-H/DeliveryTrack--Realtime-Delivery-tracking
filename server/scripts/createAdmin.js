const path = require("path");
const readline = require("readline");

// Load server/.env first regardless of working directory
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const User = require("../models/User");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const ask = (question) =>
  new Promise((resolve) => rl.question(question, (ans) => resolve(ans.trim())));

async function run() {
  try {
    await connectDB();

    const existingAdmin = await User.findOne({ role: "Admin" });
    if (existingAdmin) {
      console.log(
        `Setup aborted: An Admin account already exists (${existingAdmin.email}).`
      );
      return;
    }

    console.log("=== DeliveryTrack Initial Admin Setup ===");
    const firstName = await ask("Enter Admin First Name: ");
    const lastName = await ask("Enter Admin Last Name: ");
    const email = (await ask("Enter Admin Email: ")).toLowerCase();
    const phone = await ask("Enter Admin Phone: ");
    const address1 = await ask("Enter Admin Address Line 1: ");
    const city = await ask("Enter Admin City: ");
    const state = await ask("Enter Admin State: ");
    const country = await ask("Enter Admin Country: ");
    const zipCode = await ask("Enter Admin Zip/Postal Code: ");
    const username = (await ask("Enter Admin Username: ")).toLowerCase();
    const password = await ask("Enter Admin Password (min 8 chars): ");

    if (!password || password.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const adminUser = await User.create({
      firstName,
      lastName,
      email,
      phone,
      address1,
      city,
      state,
      country,
      zipCode,
      username,
      password: hashedPassword,
      role: "Admin",
      gpsConsent: true,
    });

    console.log("\nAdmin created successfully!");
    console.log(`Mongo ID: ${adminUser._id}`);
    console.log(`Username: ${adminUser.username}`);
    console.log(`Role: ${adminUser.role}`);
  } catch (err) {
    console.error("\nError creating Admin:", err.message);
  } finally {
    rl.close();
  }
}

run();