// tests/helpers/request.js
// Builds a standard Web API Request, the same shape Next.js App Router
// route handlers receive -- lets tests call an exported GET/POST/etc.
// directly without going through a running Next.js server.
export function makeRequest(url, { method = "GET", body, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (body !== undefined && !finalHeaders["Content-Type"]) {
    finalHeaders["Content-Type"] = "application/json";
  }
  return new Request(url, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

export async function readJson(response) {
  return response.json();
}
