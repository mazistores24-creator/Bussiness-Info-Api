const CompanyProfile = require("../models/CompanyProfile");
const { successResponse } = require("../utils/apiResponse");

// ─────────────────────────────────────────────────────────────
// @desc    Get company profile (singleton — only one document)
// @route   GET /api/v1/company-profile
// @access  Public
// ─────────────────────────────────────────────────────────────
const getCompanyProfile = async (req, res, next) => {
  try {
    // Always return the first (and only) document
    const profile = await CompanyProfile.findOne().populate(
      "updatedBy",
      "name",
    );

    if (!profile) {
      res.status(404);
      throw new Error(
        "Company profile not yet created. Admin must set it up first.",
      );
    }

    return successResponse(res, 200, "Company profile fetched successfully", {
      profile,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Create or update company profile (upsert singleton)
// @route   PUT /api/v1/company-profile
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const upsertCompanyProfile = async (req, res, next) => {
  try {
    const {
      companyName,
      tagline,
      aboutUs,
      mission,
      vision,
      email,
      phone,
      address,
      socialLinks,
      logoUrl,
      businessHours,
      establishedYear,
    } = req.body;

    // Validate at least company name is present on creation
    const existingProfile = await CompanyProfile.findOne();
    if (!existingProfile && !companyName) {
      res.status(400);
      throw new Error("companyName is required to create the company profile");
    }

    // Build update payload — only include provided fields
    const updateData = { updatedBy: req.admin._id };

    if (companyName !== undefined) updateData.companyName = companyName.trim();
    if (tagline !== undefined) updateData.tagline = tagline.trim();
    if (aboutUs !== undefined) updateData.aboutUs = aboutUs.trim();
    if (mission !== undefined) updateData.mission = mission.trim();
    if (vision !== undefined) updateData.vision = vision.trim();
    if (email !== undefined) updateData.email = email.trim().toLowerCase();
    if (phone !== undefined) updateData.phone = phone.trim();
    if (logoUrl !== undefined) updateData.logoUrl = logoUrl.trim();
    if (establishedYear !== undefined)
      updateData.establishedYear = establishedYear;

    // Nested objects — merge carefully
    if (address) {
      updateData.address = {
        ...(existingProfile?.address?.toObject() || {}),
        ...address,
      };
    }

    if (socialLinks) {
      updateData.socialLinks = {
        ...(existingProfile?.socialLinks?.toObject() || {}),
        ...socialLinks,
      };
    }

    if (businessHours) {
      updateData.businessHours = {
        ...(existingProfile?.businessHours?.toObject() || {}),
        ...businessHours,
      };
    }

    // Upsert — create if not exists, update if exists
    const profile = await CompanyProfile.findOneAndUpdate(
      {}, // Match the single document
      { $set: updateData },
      { new: true, upsert: true, runValidators: true },
    ).populate("updatedBy", "name");

    const isNew = !existingProfile;

    return successResponse(
      res,
      isNew ? 201 : 200,
      isNew
        ? "Company profile created successfully"
        : "Company profile updated successfully",
      { profile },
    );
  } catch (error) {
    next(error);
  }
};

module.exports = { getCompanyProfile, upsertCompanyProfile };
