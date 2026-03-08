const ContactInquiry = require("../models/ContactInquiry");
const Service = require("../models/Service");
const { successResponse, paginatedResponse } = require("../utils/apiResponse");

// ─────────────────────────────────────────────────────────────
// @desc    Submit a contact inquiry (visitors)
// @route   POST /api/v1/inquiries
// @access  Public
// ─────────────────────────────────────────────────────────────
const submitInquiry = async (req, res, next) => {
  try {
    const { name, email, phone, subject, message, serviceInterest } = req.body;

    // 1. Validate required fields
    if (!name || !email || !subject || !message) {
      res.status(400);
      throw new Error("name, email, subject, and message are required");
    }

    // 2. Validate email format
    const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
    if (!emailRegex.test(email)) {
      res.status(400);
      throw new Error("Please provide a valid email address");
    }

    // 3. Validate serviceInterest if provided
    if (serviceInterest) {
      const serviceExists = await Service.findById(serviceInterest);
      if (!serviceExists) {
        res.status(404);
        throw new Error("Referenced service not found");
      }
    }

    // 4. Capture IP for spam tracking
    const ipAddress =
      req.headers["x-forwarded-for"]?.split(",")[0] ||
      req.socket.remoteAddress ||
      "";

    // 5. Create inquiry
    const inquiry = await ContactInquiry.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || "",
      subject: subject.trim(),
      message: message.trim(),
      serviceInterest: serviceInterest || null,
      ipAddress,
    });

    // Return minimal data to public (don't expose full doc)
    return successResponse(
      res,
      201,
      "Your inquiry has been submitted. We will get back to you soon!",
      {
        inquiryId: inquiry._id,
        submittedAt: inquiry.createdAt,
      },
    );
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Get all inquiries with filters + pagination (admin)
// @route   GET /api/v1/inquiries
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const getAllInquiries = async (req, res, next) => {
  try {
    const {
      status,
      search,
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      order = "desc",
    } = req.query;

    // ── Build Filter ─────────────────────────────────────────
    const filter = {};
    if (status) filter.status = status;

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { subject: { $regex: search, $options: "i" } },
      ];
    }

    // ── Pagination ───────────────────────────────────────────
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;

    const allowedSortFields = ["createdAt", "status", "name"];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const sortOrder = order === "asc" ? 1 : -1;

    const [inquiries, total] = await Promise.all([
      ContactInquiry.find(filter)
        .populate("serviceInterest", "title slug")
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      ContactInquiry.countDocuments(filter),
    ]);

    // ── Counts per status (for admin dashboard stats) ─────────
    const [newCount, readCount, repliedCount, archivedCount] =
      await Promise.all([
        ContactInquiry.countDocuments({ status: "new" }),
        ContactInquiry.countDocuments({ status: "read" }),
        ContactInquiry.countDocuments({ status: "replied" }),
        ContactInquiry.countDocuments({ status: "archived" }),
      ]);

    return paginatedResponse(res, "Inquiries fetched successfully", inquiries, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      hasNextPage: pageNum < Math.ceil(total / limitNum),
      hasPrevPage: pageNum > 1,
      statusCounts: {
        new: newCount,
        read: readCount,
        replied: repliedCount,
        archived: archivedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Get single inquiry by ID
// @route   GET /api/v1/inquiries/:id
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const getInquiryById = async (req, res, next) => {
  try {
    const inquiry = await ContactInquiry.findById(req.params.id).populate(
      "serviceInterest",
      "title slug shortDescription",
    );

    if (!inquiry) {
      res.status(404);
      throw new Error("Inquiry not found");
    }

    // Auto-mark as 'read' when admin opens it
    if (inquiry.status === "new") {
      inquiry.status = "read";
      await inquiry.save();
    }

    return successResponse(res, 200, "Inquiry fetched successfully", {
      inquiry,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Update inquiry status or add admin notes
// @route   PATCH /api/v1/inquiries/:id
// @access  Private (Admin)
// ─────────────────────────────────────────────────────────────
const updateInquiry = async (req, res, next) => {
  try {
    const { status, adminNotes } = req.body;

    const allowedStatuses = ["new", "read", "replied", "archived"];

    if (status && !allowedStatuses.includes(status)) {
      res.status(400);
      throw new Error(
        `Invalid status. Must be one of: ${allowedStatuses.join(", ")}`,
      );
    }

    const inquiry = await ContactInquiry.findById(req.params.id);
    if (!inquiry) {
      res.status(404);
      throw new Error("Inquiry not found");
    }

    if (status !== undefined) inquiry.status = status;
    if (adminNotes !== undefined) inquiry.adminNotes = adminNotes.trim();

    const updated = await inquiry.save();

    return successResponse(res, 200, "Inquiry updated successfully", {
      inquiry: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// @desc    Delete inquiry permanently
// @route   DELETE /api/v1/inquiries/:id
// @access  Private (Superadmin only)
// ─────────────────────────────────────────────────────────────
const deleteInquiry = async (req, res, next) => {
  try {
    const inquiry = await ContactInquiry.findById(req.params.id);

    if (!inquiry) {
      res.status(404);
      throw new Error("Inquiry not found");
    }

    await inquiry.deleteOne();

    return successResponse(res, 200, "Inquiry deleted successfully", {});
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitInquiry,
  getAllInquiries,
  getInquiryById,
  updateInquiry,
  deleteInquiry,
};
