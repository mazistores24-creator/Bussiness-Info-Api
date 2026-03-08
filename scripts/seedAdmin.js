const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Admin = require("../models/Admin");

dotenv.config();

const seedAdmin = async () => {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ Connected to MongoDB Atlas");

    // Check if a superadmin already exists
    const existingAdmin = await Admin.findOne({ role: "superadmin" });

    if (existingAdmin) {
      console.log("⚠️  Superadmin already exists:", existingAdmin.email);
      console.log("   Skipping seed to prevent duplicates.");
      process.exit(0);
    }

    // Create superadmin from .env values
    const admin = await Admin.create({
      name: "Super Admin",
      email: process.env.ADMIN_SEED_EMAIL,
      password: process.env.ADMIN_SEED_PASSWORD,
      role: "superadmin",
      isActive: true,
    });

    console.log("✅ Superadmin created successfully!");
    console.log("   Email   :", admin.email);
    console.log("   Role    :", admin.role);
    console.log("   ID      :", admin._id);
    console.log("\n🔐 You can now log in at POST /api/v1/auth/login");

    process.exit(0);
  } catch (error) {
    console.error("❌ Seed Error:", error.message);
    process.exit(1);
  }
};

seedAdmin();
