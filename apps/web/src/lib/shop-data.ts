import "server-only";
import { tryApi } from "./api";
import { getUser } from "./session";
import type { WishlistItem } from "./types";

/** The ids of the products this shopper saved, to fill the hearts on product cards. */
export async function savedIds(): Promise<Set<string>> {
  const user = await getUser("shop");
  if (!user) return new Set();
  const list = await tryApi<WishlistItem[]>("/wishlist");
  return new Set((list ?? []).map((w) => w.product.id));
}

/** Turns Next's searchParams into a plain string map (first value wins). */
export function flat(sp: Record<string, string | string[] | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(sp)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val) out[k] = val;
  }
  return out;
}
