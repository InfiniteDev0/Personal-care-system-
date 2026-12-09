import "server-only";
import { cookies, headers } from "next/headers";

/**
 * Every call from the website to the Java API goes through here. Runs ONLY on the server
 * ("server-only" makes the build fail if a browser component imports it), so the
 * JWT and the API address never reach the browser.
 */

export const API_URL = process.env.API_URL ?? "http://127.0.0.1:8082";

/** Two separate logins in one browser: the shop and the admin portal. */
export const TOKEN_COOKIE = { shop: "dw_token", admin: "dw_admin" } as const;
export const DEVICE_COOKIE = "dw_device";
export const SESSION_COOKIE = "dw_sid";

export type Door = keyof typeof TOKEN_COOKIE;

/** What a page says when the API does not answer at all (error.tsx looks for it). */
export const OFFLINE = "We can't reach the Dewlane servers right now. Please try again in a moment.";

/** The API's error shape: { error, message, status }. */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Sent as multipart instead of JSON (photo uploads). */
  form?: FormData;
  /** Which login to send: the shop's (default), the admin's, or none. */
  as?: Door | "guest";
  query?: Record<string, string | number | boolean | undefined | null>;
};

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const jar = await cookies();
  const hdrs = await headers();
  const as = opts.as ?? "shop";
  const token = as === "guest" ? undefined : jar.get(TOKEN_COOKIE[as])?.value;

  const url = new URL(`/api${path}`, API_URL);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }

  const res = await fetch(url, {
    method: opts.method ?? "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...(opts.body !== undefined && !opts.form ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "User-Agent": hdrs.get("user-agent") ?? "dewlane-web",
      "X-Device-Id": jar.get(DEVICE_COOKIE)?.value ?? "",
      "X-Session-Id": jar.get(SESSION_COOKIE)?.value ?? "",
    },
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    signal: AbortSignal.timeout(opts.form ? 60000 : 8000),
  }).catch(() => {
    throw new ApiError(503, OFFLINE);
  });

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    throw new ApiError(res.status, data?.message ?? `Request failed (${res.status})`);
  }
  return data as T;
}

/** Same as api(), but returns null instead of throwing (for optional bits of a page). */
export async function tryApi<T>(path: string, opts: Options = {}): Promise<T | null> {
  try {
    return await api<T>(path, opts);
  } catch {
    return null;
  }
}
