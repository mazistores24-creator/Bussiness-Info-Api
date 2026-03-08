const mongoose = require("mongoose");

// Only ONE document of this model ever exists (singleton pattern)
const companyProfileSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
      maxlength: [150, "Company name cannot exceed 150 characters"],
    },

    tagline: {
      type: String,
      trim: true,
      maxlength: [200, "Tagline cannot exceed 200 characters"],
      default: "",
    },

    aboutUs: {
      type: String,
      trim: true,
      maxlength: [5000, "About us section cannot exceed 5000 characters"],
      default: "",
    },

    mission: {
      type: String,
      trim: true,
      maxlength: [1000, "Mission cannot exceed 1000 characters"],
      default: "",
    },

    vision: {
      type: String,
      trim: true,
      maxlength: [1000, "Vision cannot exceed 1000 characters"],
      default: "",
    },

    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        "Please enter a valid email",
      ],
      default: "",
    },

    phone: {
      type: String,
      trim: true,
      maxlength: [20, "Phone number cannot exceed 20 characters"],
      default: "",
    },

    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
      zip: { type: String, trim: true, default: "" },
      country: { type: String, trim: true, default: "" },
    },

    socialLinks: {
      facebook: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
    },

    logoUrl: {
      type: String,
      trim: true,
      default: "",
    },

    businessHours: {
      monday: { type: String, default: "9:00 AM - 5:00 PM" },
      tuesday: { type: String, default: "9:00 AM - 5:00 PM" },
      wednesday: { type: String, default: "9:00 AM - 5:00 PM" },
      thursday: { type: String, default: "9:00 AM - 5:00 PM" },
      friday: { type: String, default: "9:00 AM - 5:00 PM" },
      saturday: { type: String, default: "Closed" },
      sunday: { type: String, default: "Closed" },
    },

    establishedYear: {
      type: Number,
      min: [1800, "Year seems too old"],
      max: [new Date().getFullYear(), "Year cannot be in the future"],
      default: null,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("CompanyProfile", companyProfileSchema);
