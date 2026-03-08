const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

// ─────────────────────────────────────────────────────────────
// PROTECT MIDDLEWARE
// Verifies JWT token and attaches admin to req.admin
// ─────────────────────────────────────────────────────────────
const protect = async (req, res, next) => {
  try {
    let token;

    // 1. Extract token from Authorization header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    // 2. Check token exists
    if (!token) {
      res.status(401);
      throw new Error("Access denied. No token provided. Please log in.");
    }

    // 3. Verify and decode token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // 4. Find admin by decoded id
    const admin = await Admin.findById(decoded.id);

    if (!admin) {
      res.status(401);
      throw new Error("The admin belonging to this token no longer exists.");
    }

    // 5. Check if admin account is still active
    if (!admin.isActive) {
      res.status(403);
      throw new Error("Your account has been deactivated. Contact superadmin.");
    }

    // 6. Check if password was changed after token was issued
    if (admin.changedPasswordAfter(decoded.iat)) {
      res.status(401);
      throw new Error("Password was recently changed. Please log in again.");
    }

    // 7. Attach admin to request object for downstream use
    req.admin = admin;
    next();
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// AUTHORIZE MIDDLEWARE (Role-Based Access)
// Usage: authorize('superadmin') or authorize('superadmin', 'admin')
// ─────────────────────────────────────────────────────────────
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.admin.role)) {
      res.status(403);
      return next(
        new Error(
          `Access denied. Role '${req.admin.role}' is not authorized for this action.`,
        ),
      );
    }
    next();
  };
};

module.exports = { protect, authorize };
