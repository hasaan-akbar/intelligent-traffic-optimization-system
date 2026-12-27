const DEFAULT_BASE_URL = 'http://localhost:8000/api';
const DEFAULT_TIMEOUT_MS = 30000;
const TOKEN_STORAGE_KEY = 'itsos_access_token';
const TOKEN_PERSIST_KEY = 'itsos_token_persist';

const unauthorizedListeners = new Set();

export function getApiBaseUrl() {
  const configured =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
    DEFAULT_BASE_URL;
  return String(configured).replace(/\/+$/, '');
}

export function getAccessToken() {
  try {
    return (
      window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ||
      window.localStorage.getItem(TOKEN_STORAGE_KEY) ||
      null
    );
  } catch {
    return null;
  }
}

export function setAccessToken(token, { remember = false } = {}) {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(TOKEN_PERSIST_KEY);
    if (!token) return;
    if (remember) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.localStorage.setItem(TOKEN_PERSIST_KEY, '1');
    } else {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

export function clearAccessToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(TOKEN_PERSIST_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

export function onUnauthorized(listener) {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

function notifyUnauthorized(error) {
  unauthorizedListeners.forEach((fn) => {
    try {
      fn(error);
    } catch {
      // ignore listener errors
    }
  });
}

export class ApiClientError extends Error {
  constructor(
    message,
    {
      status = 0,
      errorCode = 'API_ERROR',
      errors = null,
      isNetworkError = false,
      isTimeout = false,
    } = {}
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.detail = message;
    this.errorCode = errorCode;
    this.errors = errors;
    this.isNetworkError = isNetworkError;
    this.isTimeout = isTimeout;
  }
}

function buildUrl(endpoint, query) {
  const base = getApiBaseUrl();
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = new URL(`${base}${path}`, window.location.origin);

  if (query && typeof query === 'object') {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

function parseFilenameFromHeader(contentDisposition, fallback = 'download') {
  if (!contentDisposition) return fallback;
  const utfMatch = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch && utfMatch[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const plainMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    return plainMatch[1];
  }
  return fallback;
}

function normalizeServerError(status, payload) {
  const detail =
    (payload && (payload.detail || payload.message)) ||
    (status >= 500
      ? 'The server encountered an unexpected error. Please try again.'
      : status === 404
        ? 'The requested resource was not found.'
        : status === 403
          ? 'You do not have permission to perform this action.'
          : status === 401
            ? 'Your session has expired or is invalid. Please sign in again.'
            : 'Request could not be completed.');

  return new ApiClientError(detail, {
    status,
    errorCode: (payload && payload.error_code) || `HTTP_${status}`,
    errors: (payload && payload.errors) || null,
  });
}

export async function apiRequest(
  endpoint,
  {
    method = 'GET',
    body = undefined,
    query = undefined,
    headers = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal = undefined,
    responseType = 'json',
    skipAuth = false,
  } = {}
) {
  const url = buildUrl(endpoint, query);
  const controller = new AbortController();
  const timer =
    timeoutMs > 0 ? setTimeout(() => controller.abort(new Error('REQUEST_TIMEOUT')), timeoutMs) : null;

  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
  }

  const finalHeaders = { ...headers };
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let fetchBody;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      fetchBody = body;
    } else {
      finalHeaders['Content-Type'] = finalHeaders['Content-Type'] || 'application/json';
      fetchBody = JSON.stringify(body);
    }
  }

  try {
    const response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: fetchBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorPayload = null;
      try {
        errorPayload = await response.json();
      } catch {
        errorPayload = null;
      }
      const err = normalizeServerError(response.status, errorPayload);
      if (response.status === 401 && !skipAuth) {
        clearAccessToken();
        notifyUnauthorized(err);
      }
      throw err;
    }

    if (responseType === 'blob') {
      const blob = await response.blob();
      const contentType = response.headers.get('content-type') || blob.type || 'application/octet-stream';
      const filename = parseFilenameFromHeader(
        response.headers.get('content-disposition'),
        'itsos_report'
      );
      return { blob, contentType, filename };
    }

    if (response.status === 204) {
      return null;
    }

    const json = await response.json();
    return json && typeof json === 'object' && 'data' in json ? json.data : json;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err?.name === 'AbortError' || err?.message === 'REQUEST_TIMEOUT') {
      throw new ApiClientError('Request timed out while contacting the ITSOS backend.', {
        status: 0,
        errorCode: 'TIMEOUT_ERROR',
        isTimeout: true,
        isNetworkError: true,
      });
    }
    throw new ApiClientError(
      'Unable to reach the ITSOS backend server. Verify the backend is running and try again.',
      {
        status: 0,
        errorCode: 'NETWORK_ERROR',
        isNetworkError: true,
      }
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function uploadMultipart(endpoint, formData, { onProgress, timeoutMs = 120000 } = {}) {
  if (typeof XMLHttpRequest === 'undefined' || typeof onProgress !== 'function') {
    return apiRequest(endpoint, { method: 'POST', body: formData, timeoutMs });
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', buildUrl(endpoint));
    xhr.timeout = timeoutMs;

    const token = getAccessToken();
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      let parsed = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(parsed && typeof parsed === 'object' && 'data' in parsed ? parsed.data : parsed);
        return;
      }

      const err = normalizeServerError(xhr.status, parsed);
      if (xhr.status === 401) {
        clearAccessToken();
        notifyUnauthorized(err);
      }
      reject(err);
    };

    xhr.onerror = () => {
      reject(
        new ApiClientError('Network error while uploading file to the ITSOS backend.', {
          status: 0,
          errorCode: 'NETWORK_ERROR',
          isNetworkError: true,
        })
      );
    };

    xhr.ontimeout = () => {
      reject(
        new ApiClientError('File upload timed out before completing.', {
          status: 0,
          errorCode: 'TIMEOUT_ERROR',
          isTimeout: true,
          isNetworkError: true,
        })
      );
    };

    xhr.send(formData);
  });
}

export const apiClient = {
  get: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'POST', body }),
  patch: (endpoint, body, options = {}) =>
    apiRequest(endpoint, { ...options, method: 'PATCH', body }),
  put: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PUT', body }),
  delete: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'DELETE' }),
  upload: uploadMultipart,
  download: (endpoint, options = {}) =>
    apiRequest(endpoint, { ...options, method: 'GET', responseType: 'blob' }),
};

export default apiClient;
