const mongoose = require('mongoose');

const contactInquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please enter a valid email',
      ],
    },

    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone cannot exceed 20 characters'],
      default: '',
    },

    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      maxlength: [200, 'Subject cannot exceed 200 characters'],
    },

    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters'],
      maxlength: [2000, 'Message cannot exceed 2000 characters'],
    },

    serviceInterest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,   // Optional — which service they inquired about
    },

    status: {
      type: String,
      enum: {
        values: ['new', 'read', 'replied', 'archived'],
        message: 'Status must be: new, read, replied, or archived',
      },
      default: 'new',
    },

    adminNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Admin notes cannot exceed 1000 characters'],
      default: '',   // Private notes only admin can see
    },

    ipAddress: {
      type: String,
      default: '',  // Stored for spam prevention
    },
  },
  {
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────
contactInquirySchema.index({ status: 1 });
contactInquirySchema.index({ email: 1 });
contactInquirySchema.index({ createdAt: -1 });  // Latest inquiries first

module.exports = mongoose.model('ContactInquiry', contactInquirySchema);
