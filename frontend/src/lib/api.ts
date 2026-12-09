import { fieldLabel, localizeApiError, localizeValidationIssue, networkError } from "@/lib/api-error-copy";
import { currentLocale } from "@/lib/locales";

// Call sites supply the version segment themselves (`/v1/jobs/...`), so this
// base stops at "/api". Both the Next rewrite and nginx pass /api/* straight
// through to the backend, which mounts its routes under settings.API_V1_PREFIX.
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/$/, "");

export function apiErrorMessage(body: unknown, fallback: string, status?: number): string {
  if (!body || typeof body !== "object" || !("detail" in body)) return fallback;
  const detail = (body as { detail: unknown }).detail;
  const locale = currentLocale();
  if (typeof detail === "string") return localizeApiError(detail, locale, status);
  if (Array.isArray(detail)) {
    return detail.map((issue) => {
      const parts = Array.isArray(issue?.loc) ? issue.loc.filter((part: unknown) => part !== "body" && part !== "query") : [];
      // "languages.0" names the list, not its first entry, to the person filling the form.
      const field = parts.filter((part: unknown) => typeof part === "string").map((part: string) => fieldLabel(part, locale)).join(" · ");
      const message = issue && typeof issue === "object" ? localizeValidationIssue(issue, locale) : fallback;
      return `${field ? `${field}${locale === "fr" ? " : " : ": "}` : ""}${message}`;
    }).join(" ");
  }
  return fallback;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("auth_token");
}

/**
 * Fired when the API refuses the stored session. The auth provider forgets the
 * user; only pages that need a session (the dashboard shell) send the person to
 * the login page, with a way back. Public pages and account links stay put.
 */
export const SESSION_EXPIRED_EVENT = "taskmatch:session-expired";

function clearAuthToken() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("auth_token");
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: RequestInit
): Promise<T> {
  const token = getAuthToken();

  const headers = new Headers(options?.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options, method, headers,
      body: body === undefined ? options?.body : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(networkError(currentLocale()), 0);
  }

  if (!response.ok) {
    // Only a token that was sent and refused is an expired session. A request
    // made without a token (or after another tab replaced it) leaves it alone.
    if (response.status === 401 && token && getAuthToken() === token) {
      clearAuthToken();
    }

    let errorBody: unknown;
    try {
      errorBody = await response.json();
    } catch {
      errorBody = undefined;
    }

    const detail = apiErrorMessage(errorBody, localizeApiError(`Request failed: ${response.status}`, currentLocale()), response.status);

    throw new ApiError(detail, response.status, errorBody);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export function apiGet<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>("GET", path, undefined, options);
}

export function apiPost<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
  return request<T>("POST", path, body, options);
}

export function apiPut<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
  return request<T>("PUT", path, body, options);
}

export function apiDelete<T>(path: string, options?: RequestInit): Promise<T> {
  return request<T>("DELETE", path, undefined, options);
}
