const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;

if (!rawApiBaseUrl) {
  throw new Error("Missing required VITE_API_BASE_URL environment variable.");
}

export const API_BASE_URL = rawApiBaseUrl.replace(/\/+$/, "");

function buildHeaders(initHeaders = {}) {
  const headers = new Headers(initHeaders);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = localStorage.getItem("token");
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  return headers;
}

export async function apiFetch(path, options = {}) {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const { headers: initHeaders, body, ...rest } = options;

  const headers = buildHeaders(initHeaders);

  const finalBody = body && typeof body === "object" && !(body instanceof FormData)
    ? JSON.stringify(body)
    : body;

  const response = await fetch(url, { headers, body: finalBody, ...rest });
  let data;
  try {
    data = await response.json();
  // eslint-disable-next-line no-unused-vars
  } catch (_) {
    data = null;
  }
  if (!response.ok) {
    const message = (data && (data.message || data.error)) || `HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    error.payload = data;
    throw error;
  }
  return data;
}

export const api = {
  health: (options = {}) => apiFetch("/health", { method: "GET", ...options }),
  get: (path, options = {}) => apiFetch(path, { method: "GET", ...options }),
  post: (path, body, options = {}) => apiFetch(path, { method: "POST", body, ...options }),
  put: (path, body, options = {}) => apiFetch(path, { method: "PUT", body, ...options }),
  patch: (path, body, options = {}) => apiFetch(path, { method: "PATCH", body, ...options }),
  delete: (path, options = {}) => apiFetch(path, { method: "DELETE", ...options }),
};

export const predictionApi = {
  getMeta: () => api.get("/api/prediction/meta"),
  getDailyPrediction: (payload) => api.post("/api/prediction/predict", payload),
  getSeriesPrediction: (payload) => api.post("/api/prediction/series", payload),
};


