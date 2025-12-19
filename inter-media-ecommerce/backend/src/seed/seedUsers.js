const mongoose = require("mongoose");
const dotenv = require("dotenv");
const User = require("../models/User");
const connectDB = require("../config/db");

dotenv.config();

const seedUsers = async () => {
  try {
    await connectDB();

    console.log("Seeding users...");

    // ===== ADMIN =====
    const adminEmail = "admin@intermedia.id";
    const adminExists = await User.findOne({ email: adminEmail });

    if (!adminExists) {
      await User.create({
        name: "Admin Inter Medi-A",
        email: adminEmail,
        password: "admin123",
        role: "admin",
        isVerified: true,
      });
      console.log("✅ Admin user created");
    } else {
      console.log("ℹ️ Admin already exists");
    }

    // ===== CUSTOMER =====
    const customerEmail = "customer@intermedia.id";
    const customerExists = await User.findOne({ email: customerEmail });

    if (!customerExists) {
      await User.create({
        name: "Customer Inter Medi-A",
        email: customerEmail,
        password: "customer123",
        role: "customer",
        isVerified: true,
      });
      console.log("✅ Customer user created");
    } else {
      console.log("ℹ️ Customer already exists");
    }

    console.log("🌱 Seeding selesai");
    process.exit();
  } catch (error) {
    console.error("❌ Seeder error:", error);
    process.exit(1);
  }
};

seedUsers();
