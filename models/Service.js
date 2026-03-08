const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Service title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [150, "Title cannot exceed 150 characters"],
    },

    slug: {
      type: String,
      unique: true, // ✅ This already creates the index — no need for schema.index({ slug: 1 })
      lowercase: true,
      trim: true,
    },

    shortDescription: {
      type: String,
      required: [true, "Short description is required"],
      trim: true,
      maxlength: [300, "Short description cannot exceed 300 characters"],
    },

    fullDescription: {
      type: String,
      trim: true,
      maxlength: [5000, "Full description cannot exceed 5000 characters"],
      default: "",
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Service must belong to a category"],
    },

    features: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length <= 20;
        },
        message: "A service cannot have more than 20 features",
      },
    },

    imageUrl: {
      type: String,
      trim: true,
      default: "",
    },

    displayOrder: {
      type: Number,
      default: 0,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    tags: {
      type: [String],
      default: [],
      validate: {
        validator: function (arr) {
          return arr.length <= 10;
        },
        message: "A service cannot have more than 10 tags",
      },
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// ─── Indexes ──────────────────────────────────────────────────
// slug index removed — covered by unique: true above
serviceSchema.index({ category: 1 });
serviceSchema.index({ isActive: 1 });
serviceSchema.index({ isFeatured: 1 });
serviceSchema.index({ displayOrder: 1 });
serviceSchema.index({ tags: 1 });

// ─── Compound Index: Active services per category sorted by order
serviceSchema.index({ category: 1, isActive: 1, displayOrder: 1 });

// ─── Text Index: Full-text search on title + descriptions ─────
serviceSchema.index(
  {
    title: "text",
    shortDescription: "text",
    fullDescription: "text",
    tags: "text",
  },
  { weights: { title: 10, tags: 5, shortDescription: 3, fullDescription: 1 } },
);

// ─── Pre-save Hook: Auto-generate slug from title ─────────────
serviceSchema.pre("save", function () {
  if (this.isModified("title")) {
    this.slug = this.title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }
});

module.exports = mongoose.model("Service", serviceSchema);
