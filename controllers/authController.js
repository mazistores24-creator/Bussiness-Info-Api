const Admin = require("../models/Admin");
const generateToken = require("../utils/generateToken");
const { successResponse, errorResponse } = require("../utils/apiResponse");

// ─────────────────────────────────────────────────────────────
// @desc    Login admin & get token
// @route   POST /api/v1/auth/login
// @access  Public
// ─────────────────────────────────────────────────────────────
const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // 1. Validate input fields
    if (!email || !password) {
      res.status(400);
      throw new Error("Please provide both email and password");
    }

    // 2. Find admin by email — explicitly include password (select: false)
    const admin = await Admin.findOne({ email }).select("+password");

    // 3. Check if admin exists
    if (!admin) {
      res.status(401);
      throw new Error("Invalid email or password");
    }

    // 4. Check if admin account is active
    if (!admin.isActive) {
      res.status(403);
      throw new Error("Your account has been deactivated. Contact superadmin.");
    }

    // 5. Verify password
    const isMatch = await admin.matchPassword(password);
    if (!isMatch) {
      res.status(401);
      throw new Error("Invalid email or password");
    }

    // 6. Update lastLogin timestamp
    admin.lastLogin = new Date();
    await admin.save({ validateBeforeSave: false });

    // 7. Generate JWT token
    const token = generateToken(admin._id, admin.role);

    // 8. Send response (never send password)
    return successResponse(res, 200, "Login successful", {
      token,
      admin: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLogin: admin.lastLogin,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Get currently logged-in admin profile
// @route   GET /api/v1/auth/me
// @access  Private
// ─────────────────────────────────────────────────────────────
const getMe = async (req, res, next) => {
  try {
    // req.admin is set by the protect middleware
    const admin = await Admin.findById(req.admin.id);

    if (!admin) {
      res.status(404);
      throw new Error("Admin not found");
    }

    return successResponse(res, 200, "Profile fetched successfully", { admin });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Update admin name or email
// @route   PUT /api/v1/auth/update-profile
// @access  Private
// ─────────────────────────────────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { name, email } = req.body;

    // Build update object — only allow name and email changes here
    const fieldsToUpdate = {};
    if (name) fieldsToUpdate.name = name.trim();
    if (email) fieldsToUpdate.email = email.trim().toLowerCase();

    if (Object.keys(fieldsToUpdate).length === 0) {
      res.status(400);
      throw new Error(
        "Please provide at least one field to update (name or email)",
      );
    }

    // Check if new email is already taken by another admin
    if (fieldsToUpdate.email) {
      const emailExists = await Admin.findOne({
        email: fieldsToUpdate.email,
        _id: { $ne: req.admin.id },
      });

      if (emailExists) {
        res.status(409);
        throw new Error("Email is already in use by another admin");
      }
    }

    const updatedAdmin = await Admin.findByIdAndUpdate(
      req.admin.id,
      fieldsToUpdate,
      { new: true, runValidators: true },
    );

    return successResponse(res, 200, "Profile updated successfully", {
      admin: updatedAdmin,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Change admin password securely
// @route   PUT /api/v1/auth/change-password
// @access  Private
// ─────────────────────────────────────────────────────────────
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // 1. Validate all fields present
    if (!currentPassword || !newPassword || !confirmPassword) {
      res.status(400);
      throw new Error(
        "Please provide currentPassword, newPassword, and confirmPassword",
      );
    }

    // 2. Check new passwords match
    if (newPassword !== confirmPassword) {
      res.status(400);
      throw new Error("New password and confirm password do not match");
    }

    // 3. Enforce minimum password length
    if (newPassword.length < 8) {
      res.status(400);
      throw new Error("New password must be at least 8 characters");
    }

    // 4. Prevent reusing the same password
    if (currentPassword === newPassword) {
      res.status(400);
      throw new Error("New password must be different from current password");
    }

    // 5. Fetch admin with password field
    const admin = await Admin.findById(req.admin.id).select("+password");

    // 6. Verify current password
    const isMatch = await admin.matchPassword(currentPassword);
    if (!isMatch) {
      res.status(401);
      throw new Error("Current password is incorrect");
    }

    // 7. Set new password — pre-save hook will auto-hash it
    admin.password = newPassword;
    await admin.save();

    // 8. Issue a fresh token after password change
    const token = generateToken(admin._id, admin.role);

    return successResponse(res, 200, "Password changed successfully", {
      token,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Logout admin (stateless — client discards token)
// @route   POST /api/v1/auth/logout
// @access  Private
// ─────────────────────────────────────────────────────────────
const logoutAdmin = async (req, res, next) => {
  try {
    // JWT is stateless — real logout happens on the client
    // This endpoint exists so frontend has a clean logout API call
    return successResponse(
      res,
      200,
      "Logged out successfully. Please discard your token.",
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  loginAdmin,
  getMe,
  updateProfile,
  changePassword,
  logoutAdmin,
};
