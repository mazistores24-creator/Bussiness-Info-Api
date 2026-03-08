const express = require("express");
const router = express.Router();
const { authLimiter } = require("../middleware/rateLimitMiddleware");

const {
  loginAdmin,
  getMe,
  updateProfile,
  changePassword,
  logoutAdmin,
} = require("../controllers/authController");

const { protect } = require("../middleware/authMiddleware");

// Apply strict rate limiter to login only
router.post("/login", authLimiter, loginAdmin);

router.get("/me", protect, getMe);
router.put("/update-profile", protect, updateProfile);
router.put("/change-password", protect, changePassword);
router.post("/logout", protect, logoutAdmin);

module.exports = router;
