import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, TOKEN_COOKIE, api, type Door } from "./api";
import type { User } from "./types";

/**
 * Who is visiting? Asks the Java API (/auth/me) with the cookie's token.
 * React's cache() remembers the answer for the rest of this one request, so a
 * page and its header can both ask without calling Java twice.
 */
export const getUser = cache(async (door: Door = "shop"): Promise<User | null> => {
  const jar = await cookies();
  if (!jar.get(TOKEN_COOKIE[door])) return null;
  try {
    const user = await api<User>("/auth/me", { as: door });
    if (door === "admin" && user.role !== "ADMIN") return null;
    return user;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return null; // expired or fake token
    throw e;
  }
});

/** For pages that need a logged-in customer: otherwise off to the login page, then back. */
export async function requireUser(next: string): Promise<User> {
  const user = await getUser("shop");
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await getUser("admin");
  if (!user) redirect("/admin/login");
  return user;
}
