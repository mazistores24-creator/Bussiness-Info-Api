const express = require("express");
const router = express.Router();

const {
  getCompanyProfile,
  upsertCompanyProfile,
} = require("../controllers/companyProfileController");

const { uploadCompanyLogo } = require("../controllers/serviceController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/", getCompanyProfile);
router.put(
  "/",
  protect,
  authorize("superadmin", "admin"),
  upsertCompanyProfile,
);
router.post(
  "/upload-logo",
  protect,
  authorize("superadmin", "admin"),
  uploadCompanyLogo,
);

module.exports = router;
