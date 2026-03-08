const jwt = require("jsonwebtoken");

/**
 * Generate a signed JWT token for an admin
 * @param {string} id - Admin MongoDB _id
 * @param {string} role - Admin role (admin | superadmin)
 * @returns {string} Signed JWT token
 */
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

module.exports = generateToken;
