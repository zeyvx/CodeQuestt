/**
 * API client wrapper with CSRF header and cookie-backed sessions.
 */

export class ApiError extends Error {
  constructor(status, message, data = null) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function request(method, path, body = undefined) {
  const headers = {
    "X-Requested-With": "CODEQUEST",
  };
  const opts = {
    method,
    credentials: "same-origin",
    headers,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(path, opts);
  } catch (err) {
    throw new ApiError(0, "Нет соединения с сервером CODEQUEST.");
  }

  const ct = res.headers.get("content-type") || "";
  const data = ct.includes("application/json") ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    let msg = `Ошибка (${res.status})`;
    if (data && typeof data.detail === "string") {
      msg = data.detail;
    } else if (data && Array.isArray(data.detail) && data.detail[0]?.msg) {
      msg = data.detail[0].msg;
    }
    throw new ApiError(res.status, msg, data);
  }
  return data;
}

export const api = {
  get: (p) => request("GET", p),
  post: (p, b) => request("POST", p, b),
  patch: (p, b) => request("PATCH", p, b),
  del: (p, b) => request("DELETE", p, b),
};
