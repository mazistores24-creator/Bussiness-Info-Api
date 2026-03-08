const express = require("express");
const router = express.Router();
const { inquiryLimiter } = require("../middleware/rateLimitMiddleware");

const {
  submitInquiry,
  getAllInquiries,
  getInquiryById,
  updateInquiry,
  deleteInquiry,
} = require("../controllers/contactInquiryController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Apply strict limiter to public submission
router.post("/", inquiryLimiter, submitInquiry);

router.get("/", protect, authorize("superadmin", "admin"), getAllInquiries);
router.get("/:id", protect, authorize("superadmin", "admin"), getInquiryById);
router.patch("/:id", protect, authorize("superadmin", "admin"), updateInquiry);
router.delete("/:id", protect, authorize("superadmin"), deleteInquiry);

module.exports = router;
