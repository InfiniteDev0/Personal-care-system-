// Where the other two servers live. Next.js calls them from the SERVER side,
// so these addresses never reach the browser.
export const API_URL = process.env.API_URL ?? "http://127.0.0.1:8082";
export const ML_URL = process.env.ML_API_URL ?? "http://127.0.0.1:8002";

export type ServiceHealth = {
  name: string;
  url: string;
  up: boolean;
  detail: string;
};

/** Knocks on a server's /health door and reports whether anyone answered. */
export async function checkHealth(name: string, url: string): Promise<ServiceHealth> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    if (!res.ok) return { name, url, up: false, detail: `HTTP ${res.status}` };
    const body = (await res.json()) as { status?: string };
    return { name, url, up: body.status === "UP", detail: body.status ?? "unknown" };
  } catch {
    return { name, url, up: false, detail: "not running" };
  }
}
