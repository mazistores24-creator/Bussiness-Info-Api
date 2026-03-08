const express = require("express");
const router = express.Router();

const {
  getAllServices,
  getFeaturedServices,
  getServiceByIdentifier,
  createService,
  updateService,
  deleteService,
  reorderServices,
  uploadServiceImage,
} = require("../controllers/serviceController");

const { protect, authorize } = require("../middleware/authMiddleware");

// ─── Public ───────────────────────────────────────────────────
router.get("/", getAllServices);
router.get("/featured", getFeaturedServices);
router.get("/:identifier", getServiceByIdentifier);

// ─── Private ──────────────────────────────────────────────────
router.post("/", protect, authorize("superadmin", "admin"), createService);
router.put("/:id", protect, authorize("superadmin", "admin"), updateService);
router.patch(
  "/reorder",
  protect,
  authorize("superadmin", "admin"),
  reorderServices,
);
router.post(
  "/:id/upload-image",
  protect,
  authorize("superadmin", "admin"),
  uploadServiceImage,
);
router.delete("/:id", protect, authorize("superadmin"), deleteService);

module.exports = router;
