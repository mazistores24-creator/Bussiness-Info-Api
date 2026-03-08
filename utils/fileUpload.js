const multer = require("multer");
const path = require("path");
const fs = require("fs");

// ── Ensure upload directory exists ──────────────────────────
const uploadDir = path.join(__dirname, "../public/uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ── Storage Configuration ────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Format: fieldname-timestamp-random.ext
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

// ── File Filter — Images Only ────────────────────────────────
const imageFileFilter = (req, file, cb) => {
  const allowedMimeTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "Invalid file type. Only JPEG, JPG, PNG, and WEBP are allowed.",
      ),
      false,
    );
  }
};

// ── Multer Upload Instances ───────────────────────────────────

// Single image upload (e.g. service image)
const uploadSingleImage = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2 MB max
}).single("image");

// Company logo upload
const uploadLogo = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 1 * 1024 * 1024 }, // 1 MB max
}).single("logo");

// ── Wrap multer in async-friendly middleware ─────────────────
const handleUpload = (uploadFn) => (req, res, next) => {
  uploadFn(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(400);
        return next(
          new Error("File too large. Maximum allowed size exceeded."),
        );
      }
      res.status(400);
      return next(new Error(`Upload error: ${err.message}`));
    }
    if (err) {
      res.status(400);
      return next(err);
    }
    next();
  });
};

// ── Helper: Build public URL from filename ───────────────────
const getFileUrl = (req, filename) => {
  return `${req.protocol}://${req.get("host")}/uploads/${filename}`;
};

// ── Helper: Delete a file from disk ──────────────────────────
const deleteFile = (filename) => {
  if (!filename) return;
  const filepath = path.join(uploadDir, path.basename(filename));
  if (fs.existsSync(filepath)) {
    fs.unlinkSync(filepath);
  }
};

module.exports = {
  handleUpload,
  uploadSingleImage,
  uploadLogo,
  getFileUrl,
  deleteFile,
};
