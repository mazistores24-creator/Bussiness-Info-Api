const express = require("express");
const router = express.Router();

const {
  getAllCategories,
  getCategoryByIdentifier,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
} = require("../controllers/categoryController");

const { protect, authorize } = require("../middleware/authMiddleware");

// ─── Public Routes ────────────────────────────────────────────
router.get("/", getAllCategories);
router.get("/:identifier", getCategoryByIdentifier); // ID or slug

// ─── Private Routes ───────────────────────────────────────────
router.post("/", protect, authorize("superadmin", "admin"), createCategory);
router.put("/:id", protect, authorize("superadmin", "admin"), updateCategory);
router.patch(
  "/reorder",
  protect,
  authorize("superadmin", "admin"),
  reorderCategories,
);
router.delete("/:id", protect, authorize("superadmin"), deleteCategory);

module.exports = router;
