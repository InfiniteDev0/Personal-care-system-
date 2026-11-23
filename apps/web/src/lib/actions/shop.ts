"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, api, tryApi } from "../api";
import type { Cart, Order } from "../types";

/**
 * Shopper actions: bag, wishlist, checkout, profile, reviews and click tracking.
 * Each returns a small { ok, message } note for the toast, and refresh() re-renders
 * the page (and the bag count in the header) with fresh data from Java.
 */

export type ActionResult = { ok: boolean; message: string; count?: number };

function fail(e: unknown): ActionResult {
  if (e instanceof ApiError && e.status === 401) redirect("/login");
  return { ok: false, message: e instanceof ApiError ? e.message : "Something went wrong" };
}

export async function addToBag(productId: string, sku: string, quantity = 1): Promise<ActionResult> {
  try {
    const cart = await api<Cart>("/cart/items", { method: "POST", body: { productId, sku, quantity } });
    refresh();
    return { ok: true, message: "Added to your bag", count: cart.itemCount };
  } catch (e) {
    return fail(e);
  }
}

export async function setQuantity(itemId: number, quantity: number): Promise<ActionResult> {
  try {
    await api<Cart>(`/cart/items/${itemId}`, { method: "PATCH", body: { quantity } });
    refresh();
    return { ok: true, message: "Bag updated" };
  } catch (e) {
    return fail(e);
  }
}

export async function removeLine(itemId: number): Promise<ActionResult> {
  try {
    await api<Cart>(`/cart/items/${itemId}`, { method: "DELETE" });
    refresh();
    return { ok: true, message: "Removed from your bag" };
  } catch (e) {
    return fail(e);
  }
}

export async function toggleWishlist(productId: string, saved: boolean): Promise<ActionResult> {
  try {
    if (saved) await api(`/wishlist/${productId}`, { method: "DELETE" });
    else await api("/wishlist", { method: "POST", body: { productId } });
    refresh();
    return { ok: true, message: saved ? "Removed from your wishlist" : "Saved to your wishlist" };
  } catch (e) {
    return fail(e);
  }
}

/** Clicks for the AI (VIEW, SEARCH, recommendation rows). Never bothers the shopper if it fails. */
export async function track(event: {
  type: "VIEW" | "SEARCH" | "RECOMMENDATION_VIEW" | "RECOMMENDATION_CLICK";
  productId?: string;
  category?: string;
  query?: string;
  page?: string;
  source?: "home" | "product" | "cart";
  personal?: boolean;
  position?: number;
}) {
  const sessionId = (await cookies()).get("dw_sid")?.value ?? "web-unknown";
  await tryApi("/events", { method: "POST", body: { ...event, sessionId } });
}

/** The shopper closed the offer banner: hide it from now on (the code still works at checkout). */
export async function dismissOffer(id: number) {
  await tryApi(`/user/offers/${id}/seen`, { method: "POST" });
  refresh();
}

export type CheckoutState = { error?: string } | undefined;

export async function checkout(_prev: CheckoutState, form: FormData): Promise<CheckoutState> {
  const get = (k: string) => {
    const v = String(form.get(k) ?? "").trim();
    return v === "" ? null : v;
  };
  const method = get("paymentMethod");
  let order: Order;
  try {
    order = await api<Order>("/orders/checkout", {
      method: "POST",
      body: {
        shippingName: get("shippingName"),
        shippingPhone: get("shippingPhone"),
        shippingAddress: get("shippingAddress"),
        shippingCity: get("shippingCity"),
        shippingCountry: "Kenya",
        paymentMethod: method,
        mpesaPhone: method === "MPESA" ? get("mpesaPhone") : null,
        cardLast4: method === "CARD" ? (get("cardNumber") ?? "").replace(/\D/g, "").slice(-4) || null : null,
        discountCode: get("discountCode"),
      },
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/checkout");
    return { error: e instanceof ApiError ? e.message.replace(/^\w+: /, "") : "Something went wrong" };
  }
  redirect(`/orders/${order.id}?placed=1`);
}

export type ProfileState = { ok?: boolean; error?: string } | undefined;

export async function updateProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  try {
    await api("/user/me", {
      method: "PATCH",
      body: {
        name: get("name") || undefined,
        phone: get("phone"),
        city: get("city"),
        gender: get("gender") || undefined,
        dateOfBirth: get("dateOfBirth") || undefined,
        skinType: get("skinType") || undefined,
        hairType: get("hairType") || undefined,
        concerns: form.getAll("concerns").map(String),
        preferredCategories: form.getAll("preferredCategories").map(String),
      },
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) redirect("/login?next=/account");
    return { error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
  refresh();
  return { ok: true };
}

export type ReviewState = { ok?: boolean; error?: string } | undefined;

export async function addReview(productId: string, _prev: ReviewState, form: FormData): Promise<ReviewState> {
  try {
    await api(`/store/products/${productId}/reviews`, {
      method: "POST",
      body: { rating: Number(form.get("rating")), title: String(form.get("title") ?? ""), comment: String(form.get("comment") ?? "") },
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return { error: "Please sign in to write a review." };
    return { error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
  refresh();
  return { ok: true };
}
