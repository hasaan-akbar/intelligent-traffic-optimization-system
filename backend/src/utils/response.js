export function sendSuccess(res, data = {}, message = 'Request completed successfully', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

export function sendCreated(res, data = {}, message = 'Resource created successfully') {
  return sendSuccess(res, data, message, 201);
}

export function sendAccepted(res, data = {}, message = 'Background job queued for execution') {
  return sendSuccess(res, data, message, 202);
}

export function sendPaginated(
  res,
  { items, page, limit, total, summary = undefined },
  message = 'Request completed successfully'
) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const payload = {
    items,
    pagination: {
      page,
      limit,
      total,
      total_pages: totalPages,
    },
  };
  if (summary !== undefined) {
    payload.summary = summary;
  }
  return sendSuccess(res, payload, message, 200);
}
