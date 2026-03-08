/**
 * Build pagination metadata object
 * @param {number} total - Total document count
 * @param {number} page  - Current page number
 * @param {number} limit - Items per page
 * @returns {object} Pagination metadata
 */
const getPaginationMeta = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);

  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
    nextPage:    page < totalPages ? page + 1 : null,
    prevPage:    page > 1         ? page - 1 : null,
  };
};

/**
 * Parse and sanitize pagination params from req.query
 * @param {object} query   - req.query
 * @param {number} defaultLimit
 * @param {number} maxLimit
 */
const parsePaginationParams = (query, defaultLimit = 10, maxLimit = 50) => {
  const page  = Math.max(1, parseInt(query.page)  || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit) || defaultLimit));
  const skip  = (page - 1) * limit;

  return { page, limit, skip };
};

module.exports = { getPaginationMeta, parsePaginationParams };
