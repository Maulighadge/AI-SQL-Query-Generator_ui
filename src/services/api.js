const API_BASE = '/api/v1';

export class ApiClientError extends Error {
  constructor(message, code = 'API_ERROR', status = 500, details = null) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError(
      `Invalid JSON response (HTTP ${response.status})`,
      'INVALID_RESPONSE',
      response.status
    );
  }

  if (!response.ok || payload?.success === false) {
    const err = payload?.error;
    const message = err?.message || payload?.detail || `Request failed (${response.status})`;
    throw new ApiClientError(
      message,
      err?.code || 'HTTP_ERROR',
      response.status,
      err?.details || null
    );
  }

  return payload?.data !== undefined ? payload.data : payload;
}

export const api = {
  getHealth: () => request('/health'),

  getSchema: () => request('/schema'),

  getTableDetails: (tableName, sampleLimit = 5) =>
    request(`/schema/tables/${encodeURIComponent(tableName)}?sample_limit=${sampleLimit}`),

  getSampleQueries: async () => {
    const data = await request('/samples');
    return data.items || [];
  },

  generateQuery: ({ prompt, apiKey, provider = 'auto' }) =>
    request('/queries/generate', {
      method: 'POST',
      body: JSON.stringify({
        prompt,
        api_key: apiKey?.trim() || undefined,
        provider,
      }),
    }),

  explainQuery: ({ sql, apiKey, provider = 'auto' }) =>
    request('/queries/explain', {
      method: 'POST',
      body: JSON.stringify({
        sql,
        api_key: apiKey?.trim() || undefined,
        provider,
      }),
    }),

  validateQuery: ({ sql }) =>
    request('/queries/validate', {
      method: 'POST',
      body: JSON.stringify({ sql }),
    }),

  executeQuery: ({ sql, maxRows = 500 }) =>
    request('/queries/execute', {
      method: 'POST',
      body: JSON.stringify({ sql, max_rows: maxRows }),
    }),
};
