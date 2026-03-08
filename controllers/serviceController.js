const Service = require("../models/Service");
const Category = require("../models/Category");
const QueryBuilder = require("../utils/queryBuilder");
const {
  handleUpload,
  uploadSingleImage,
  uploadLogo,
  getFileUrl,
  deleteFile,
} = require("../utils/fileUpload");
const { successResponse, paginatedResponse } = require("../utils/apiResponse");

// ─────────────────────────────────────────────────────────────
// @desc    Get all services with filtering, pagination, sorting
// @route   GET /api/v1/services
// @access  Public
// ─────────────────────────────────────────────────────────────
const getAllServices = async (req, res, next) => {
  try {
    const baseFilter = req.admin ? {} : { isActive: true };

    const allowedSortFields = [
      "title",
      "displayOrder",
      "createdAt",
      "updatedAt",
    ];

    const queryBuilder = new QueryBuilder(
      Service.find(baseFilter)
        .populate("category", "name slug icon")
        .populate("createdBy", "name"),
      req.query,
    )
      .filter()
      .search(["title", "shortDescription", "tags"])
      .sort(allowedSortFields, "displayOrder")
      .selectFields()
      .paginate(10, 50);

    const countBuilder = new QueryBuilder(Service.find(baseFilter), req.query)
      .filter()
      .search(["title", "shortDescription", "tags"]);

    const countQuery = countBuilder.modelQuery.countDocuments();
    const { data: services, pagination } = await queryBuilder.exec(countQuery);

    return paginatedResponse(
      res,
      "Services fetched successfully",
      services,
      pagination,
    );
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Get featured services only
// @route   GET /api/v1/services/featured
// @access  Public
// ─────────────────────────────────────────────────────────────
const getFeaturedServices = async (req, res, next) => {
  try {
    const services = await Service.find({ isActive: true, isFeatured: true })
      .populate("category", "name slug icon")
      .sort({ displayOrder: 1 })
      .lean();

    return successResponse(res, 200, "Featured services fetched successfully", {
      count: services.length,
      services,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Get single service by ID or slug
// @route   GET /api/v1/services/:identifier
// @access  Public
// ─────────────────────────────────────────────────────────────
const getServiceByIdentifier = async (req, res, next) => {
  try {
    const { identifier } = req.params;

    const isObjectId = identifier.match(/^[0-9a-fA-F]{24}$/);
    const filter = isObjectId ? { _id: identifier } : { slug: identifier };

    const service = await Service.findOne(filter)
      .populate("category", "name slug icon description")
      .populate("createdBy", "name")
      .populate("updatedBy", "name");

    if (!service) {
      res.status(404);
      throw new Error("Service not found");
    }

    const relatedServices = await Service.find({
      category: service.category._id,
      _id: { $ne: service._id },
      isActive: true,
    })
      .select("title slug shortDescription imageUrl")
      .limit(4)
      .lean();

    return successResponse(res, 200, "Service fetched successfully", {
      service,
      relatedServices,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Create new service
// @route   POST /api/v1/services
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const createService = async (req, res, next) => {
  try {
    // ── DEBUG LOGS — remove after testing ──────────────────
    console.log("=================================");
    console.log("REQ BODY:", JSON.stringify(req.body, null, 2));
    console.log("CONTENT-TYPE:", req.headers["content-type"]);
    console.log("BODY IS EMPTY:", Object.keys(req.body).length === 0);
    console.log("=================================");
    // ───────────────────────────────────────────────────────

    const {
      title,
      shortDescription,
      fullDescription,
      category,
      features,
      imageUrl,
      displayOrder,
      isFeatured,
      tags,
    } = req.body;

    if (!title || !shortDescription || !category) {
      res.status(400);
      throw new Error("title, shortDescription, and category are required");
    }

    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      res.status(404);
      throw new Error("Category not found. Please provide a valid category ID");
    }
    if (!categoryExists.isActive) {
      res.status(400);
      throw new Error("Cannot add service to an inactive category");
    }

    const exists = await Service.findOne({
      title: { $regex: new RegExp(`^${title.trim()}$`, "i") },
    });
    if (exists) {
      res.status(409);
      throw new Error(`Service with title '${title}' already exists`);
    }

    const service = await Service.create({
      title: title.trim(),
      shortDescription: shortDescription.trim(),
      fullDescription: fullDescription?.trim() || "",
      category,
      features: features || [],
      imageUrl: imageUrl?.trim() || "",
      displayOrder: displayOrder || 0,
      isFeatured: isFeatured || false,
      tags: tags?.map((t) => t.trim().toLowerCase()) || [],
      createdBy: req.admin._id,
    });

    await service.populate("category", "name slug");

    return successResponse(res, 201, "Service created successfully", {
      service,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Update service
// @route   PUT /api/v1/services/:id
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const updateService = async (req, res, next) => {
  try {
    const {
      title,
      shortDescription,
      fullDescription,
      category,
      features,
      imageUrl,
      displayOrder,
      isFeatured,
      isActive,
      tags,
    } = req.body;

    const service = await Service.findById(req.params.id);
    if (!service) {
      res.status(404);
      throw new Error("Service not found");
    }

    if (category) {
      const categoryExists = await Category.findById(category);
      if (!categoryExists) {
        res.status(404);
        throw new Error("Category not found");
      }
    }

    if (title) {
      const duplicate = await Service.findOne({
        title: { $regex: new RegExp(`^${title.trim()}$`, "i") },
        _id: { $ne: req.params.id },
      });
      if (duplicate) {
        res.status(409);
        throw new Error(`Service title '${title}' is already taken`);
      }
    }

    if (title !== undefined) service.title = title.trim();
    if (shortDescription !== undefined)
      service.shortDescription = shortDescription.trim();
    if (fullDescription !== undefined)
      service.fullDescription = fullDescription.trim();
    if (category !== undefined) service.category = category;
    if (features !== undefined) service.features = features;
    if (imageUrl !== undefined) service.imageUrl = imageUrl.trim();
    if (displayOrder !== undefined) service.displayOrder = displayOrder;
    if (isFeatured !== undefined) service.isFeatured = isFeatured;
    if (isActive !== undefined) service.isActive = isActive;
    if (tags !== undefined)
      service.tags = tags.map((t) => t.trim().toLowerCase());

    service.updatedBy = req.admin._id;

    const updated = await service.save();
    await updated.populate("category", "name slug");

    return successResponse(res, 200, "Service updated successfully", {
      service: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Delete service permanently
// @route   DELETE /api/v1/services/:id
// @access  Private (Superadmin only)
// ─────────────────────────────────────────────────────────────
const deleteService = async (req, res, next) => {
  try {
    const service = await Service.findById(req.params.id);

    if (!service) {
      res.status(404);
      throw new Error("Service not found");
    }

    await service.deleteOne();

    return successResponse(res, 200, "Service deleted successfully", {});
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Bulk reorder services
// @route   PATCH /api/v1/services/reorder
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const reorderServices = async (req, res, next) => {
  try {
    const { orderedIds } = req.body;

    if (!orderedIds || !Array.isArray(orderedIds) || orderedIds.length === 0) {
      res.status(400);
      throw new Error(
        "Please provide an array of ordered service IDs (orderedIds)",
      );
    }

    const bulkOps = orderedIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id },
        update: { $set: { displayOrder: index } },
      },
    }));

    await Service.bulkWrite(bulkOps);

    return successResponse(res, 200, "Services reordered successfully", {});
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Upload service image
// @route   POST /api/v1/services/:id/upload-image
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const uploadServiceImage = [
  handleUpload(uploadSingleImage),
  async (req, res, next) => {
    try {
      if (!req.file) {
        res.status(400);
        throw new Error("Please upload an image file");
      }

      const service = await Service.findById(req.params.id);
      if (!service) {
        deleteFile(req.file.filename);
        res.status(404);
        throw new Error("Service not found");
      }

      if (service.imageUrl) {
        const oldFilename = service.imageUrl.split("/uploads/")[1];
        deleteFile(oldFilename);
      }

      service.imageUrl = getFileUrl(req, req.file.filename);
      service.updatedBy = req.admin._id;
      await service.save();

      return successResponse(res, 200, "Service image uploaded successfully", {
        imageUrl: service.imageUrl,
      });
    } catch (error) {
      next(error);
    }
  },
];

// ─────────────────────────────────────────────────────────────
// @desc    Upload company logo
// @route   POST /api/v1/company-profile/upload-logo
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const uploadCompanyLogo = [
  handleUpload(uploadLogo),
  async (req, res, next) => {
    try {
      const CompanyProfile = require("../models/CompanyProfile");

      if (!req.file) {
        res.status(400);
        throw new Error("Please upload a logo file");
      }

      const profile = await CompanyProfile.findOne();
      if (!profile) {
        deleteFile(req.file.filename);
        res.status(404);
        throw new Error("Company profile not found. Create it first.");
      }

      if (profile.logoUrl) {
        const oldFilename = profile.logoUrl.split("/uploads/")[1];
        deleteFile(oldFilename);
      }

      profile.logoUrl = getFileUrl(req, req.file.filename);
      profile.updatedBy = req.admin._id;
      await profile.save();

      return successResponse(res, 200, "Logo uploaded successfully", {
        logoUrl: profile.logoUrl,
      });
    } catch (error) {
      next(error);
    }
  },
];

module.exports = {
  getAllServices,
  getFeaturedServices,
  getServiceByIdentifier,
  createService,
  updateService,
  deleteService,
  reorderServices,
  uploadServiceImage,
  uploadCompanyLogo,
};
