/**
 * QueryBuilder — chainable helper for Mongoose queries
 * Handles: filtering, searching, sorting, pagination, field selection
 *
 * Usage:
 *   const result = await new QueryBuilder(Service.find(), req.query)
 *     .filter()
 *     .search(['title', 'shortDescription'])
 *     .sort()
 *     .selectFields()
 *     .paginate()
 *     .exec();
 */
class QueryBuilder {
  constructor(modelQuery, queryString) {
    this.modelQuery = modelQuery; // Mongoose query object
    this.queryString = queryString; // req.query
    this.totalCount = 0;
  }

  // ── Filter ──────────────────────────────────────────────────
  // Removes reserved keywords and converts operators
  // Supports: ?isActive=true&isFeatured=true&category=<id>
  filter() {
    const reserved = ["search", "sort", "page", "limit", "fields", "order"];
    const queryObj = { ...this.queryString };

    // Remove reserved keywords
    reserved.forEach((key) => delete queryObj[key]);

    // Convert: { price: { gte: '100' } } → { price: { $gte: '100' } }
    let queryStr = JSON.stringify(queryObj);
    queryStr = queryStr.replace(
      /\b(gte|gt|lte|lt|eq|ne|in|nin)\b/g,
      (match) => `$${match}`,
    );

    this.modelQuery = this.modelQuery.find(JSON.parse(queryStr));
    return this;
  }

  // ── Text Search ─────────────────────────────────────────────
  // fields: array of field names to search with regex
  // If a $text index exists, use it for relevance search
  // Usage: ?search=web+development
  search(fields = []) {
    const { search } = this.queryString;
    if (!search) return this;

    const isTextSearch = fields.length === 0;

    if (isTextSearch) {
      // Uses MongoDB $text index (set up on Service model)
      this.modelQuery = this.modelQuery.find({
        $text: { $search: search },
      });
    } else {
      // Regex search on specific fields
      const regexConditions = fields.map((field) => ({
        [field]: { $regex: search, $options: "i" },
      }));
      this.modelQuery = this.modelQuery.find({ $or: regexConditions });
    }

    return this;
  }

  // ── Sort ────────────────────────────────────────────────────
  // Usage: ?sort=title or ?sort=-createdAt (- prefix = descending)
  // Default: sort by createdAt descending
  sort(allowedFields = [], defaultSort = "-createdAt") {
    const { sort } = this.queryString;

    if (sort) {
      // Whitelist sort fields to prevent arbitrary field exposure
      const requestedField = sort.replace("-", "");
      const isAllowed =
        allowedFields.length === 0 || allowedFields.includes(requestedField);

      const sortStr = isAllowed ? sort.split(",").join(" ") : defaultSort;

      this.modelQuery = this.modelQuery.sort(sortStr);
    } else {
      this.modelQuery = this.modelQuery.sort(defaultSort);
    }

    return this;
  }

  // ── Field Selection ─────────────────────────────────────────
  // Usage: ?fields=title,slug,shortDescription
  selectFields(defaultExclude = "") {
    const { fields } = this.queryString;

    if (fields) {
      const selected = fields.split(",").join(" ");
      this.modelQuery = this.modelQuery.select(selected);
    } else if (defaultExclude) {
      this.modelQuery = this.modelQuery.select(defaultExclude);
    }

    return this;
  }

  // ── Paginate ────────────────────────────────────────────────
  // Usage: ?page=2&limit=10
  paginate(defaultLimit = 10, maxLimit = 50) {
    const page = Math.max(1, parseInt(this.queryString.page) || 1);
    const limit = Math.min(
      maxLimit,
      Math.max(1, parseInt(this.queryString.limit) || defaultLimit),
    );
    const skip = (page - 1) * limit;

    this._page = page;
    this._limit = limit;

    this.modelQuery = this.modelQuery.skip(skip).limit(limit);
    return this;
  }

  // ── Execute ─────────────────────────────────────────────────
  // Returns: { data, pagination }
  async exec(countQuery = null) {
    const data = await this.modelQuery.lean();

    let pagination = {};
    if (this._page && this._limit) {
      // Count must use same filters — pass the countQuery separately
      const total = countQuery ? await countQuery : data.length;
      const totalPages = Math.ceil(total / this._limit);

      pagination = {
        total,
        page: this._page,
        limit: this._limit,
        totalPages,
        hasNextPage: this._page < totalPages,
        hasPrevPage: this._page > 1,
      };
    }

    return { data, pagination };
  }
}

module.exports = QueryBuilder;
