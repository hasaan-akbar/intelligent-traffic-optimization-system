export function parsePagination(
  query = {},
  {
    defaultLimit = 20,
    maxLimit = 100,
    allowedSortFields = ['created_at'],
    defaultSortBy = 'created_at',
    defaultSortDir = 'desc',
  } = {}
) {
  const rawPage = Number.parseInt(query.page, 10);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawLimit = Number.parseInt(query.limit, 10);
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;

  const offset = (page - 1) * limit;

  const requestedSort = String(query.sort_by || '').trim();
  const sortBy = allowedSortFields.includes(requestedSort) ? requestedSort : defaultSortBy;

  const requestedDir = String(query.sort_dir || '').trim().toLowerCase();
  const sortDir = requestedDir === 'asc' || requestedDir === 'desc' ? requestedDir : defaultSortDir;

  const search = String(query.search || '').trim();

  return { page, limit, offset, sortBy, sortDir, search };
}
