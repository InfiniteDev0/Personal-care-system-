"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError, api } from "../api";
import type { OfferRow, OrderStatus, ProductDetail, SendOffersResult } from "../types";

/** Admin actions. Every call uses the ADMIN cookie; Java checks the role again on its side. */

export type AdminResult = { ok: boolean; message: string };
export type ProductFormState = { error?: string } | undefined;

function fail(e: unknown): AdminResult {
  if (e instanceof ApiError && (e.status === 401 || e.status === 403)) redirect("/admin/login");
  return { ok: false, message: e instanceof ApiError ? e.message : "Something went wrong" };
}

/** Reads the product form (sizes arrive as parallel lists: size[], unit[], price[], stock[], sku[]). */
function productBody(form: FormData) {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const list = (k: string) => form.getAll(k).map(String);
  const sizes = list("vSize"), units = list("vUnit"), prices = list("vPrice"), stocks = list("vStock"), skus = list("vSku");
  const defaultIndex = Number(get("vDefault") || 0);
  const attributes: Record<string, string> = {};
  for (const line of get("attributes").split("\n")) {
    const i = line.indexOf(":");
    if (i > 0 && line.slice(i + 1).trim()) attributes[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  const csv = (k: string) => get(k).split(",").map((s) => s.trim()).filter(Boolean);
  return {
    name: get("name"),
    tagline: get("tagline"),
    description: get("description"),
    category: get("category"),
    subCategory: get("subCategory"),
    discountPercent: Number(get("discountPercent") || 0),
    status: get("status") || "DRAFT",
    isNew: form.get("isNew") === "on",
    isBestSeller: form.get("isBestSeller") === "on",
    skinTypes: list("skinTypes"),
    hairTypes: list("hairTypes"),
    concerns: csv("concerns"),
    keyIngredients: csv("keyIngredients"),
    flags: list("flags"),
    howToUse: get("howToUse"),
    tags: csv("tags"),
    attributes,
    variants: sizes
      .map((size, i) => ({
        sku: skus[i] || null,
        size: Number(size),
        unit: units[i] || "ml",
        price: Number(prices[i]),
        stock: Number(stocks[i] || 0),
        isDefault: i === defaultIndex,
      }))
      .filter((v) => v.size > 0),
  };
}

export async function saveProduct(id: string | null, _prev: ProductFormState, form: FormData): Promise<ProductFormState> {
  let saved: ProductDetail;
  try {
    saved = await api<ProductDetail>(id ? `/admin/products/${id}` : "/admin/products", {
      method: id ? "PUT" : "POST",
      body: productBody(form),
      as: "admin",
    });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) redirect("/admin/login");
    return { error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
  redirect(`/admin/products/${saved.id}?saved=1`);
}

export async function deleteProduct(id: string): Promise<AdminResult> {
  try {
    await api(`/admin/products/${id}`, { method: "DELETE", as: "admin" });
  } catch (e) {
    return fail(e);
  }
  redirect("/admin/products?deleted=1");
}

export async function setStock(productId: string, sku: string, stock: number): Promise<AdminResult> {
  try {
    await api(`/admin/products/${productId}/variants/${sku}/stock`, { method: "PUT", body: { stock }, as: "admin" });
    refresh();
    return { ok: true, message: `Stock for ${sku} set to ${stock}` };
  } catch (e) {
    return fail(e);
  }
}

export async function setOrderStatus(orderId: number, status: OrderStatus): Promise<AdminResult> {
  try {
    await api(`/admin/orders/${orderId}/status`, { method: "PATCH", body: { status }, as: "admin" });
    refresh();
    return { ok: true, message: `Order moved to ${status.toLowerCase()}` };
  } catch (e) {
    return fail(e);
  }
}

// ---- Phase 7: the AI ------------------------------------------------------------------

/** "Rescore now": Java asks the AI server to re-read the shop and score every customer (~5-20 s). */
export async function rescoreChurn(): Promise<AdminResult> {
  try {
    const r = await api<{ ok: boolean; message: string }>("/admin/churn/run", { method: "POST", as: "admin" });
    refresh();
    return { ok: r.ok, message: r.message };
  } catch (e) {
    return fail(e);
  }
}

export type SendOffersState = (AdminResult & { codes?: { name: string; code: string }[]; skipped?: string[] }) | undefined;

/** Sends a CARE-XXXXXXXX code to every ticked customer (form fields: userId[], percentOff, validDays, message). */
export async function sendOffers(_prev: SendOffersState, form: FormData): Promise<SendOffersState> {
  const userIds = form.getAll("userId").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (userIds.length === 0) return { ok: false, message: "Tick at least one customer first." };
  try {
    const r = await api<SendOffersResult>("/admin/offers", {
      method: "POST",
      as: "admin",
      body: {
        userIds,
        percentOff: Number(form.get("percentOff")),
        validDays: Number(form.get("validDays")),
        message: String(form.get("message") ?? "").trim() || null,
      },
    });
    refresh();
    const skipped = r.skipped.map((s) => s.reason);
    const message = r.sent === 0
      ? `No codes sent: ${skipped[0]?.toLowerCase() ?? "nothing to do"}.`
      : `Sent ${r.sent} code${r.sent === 1 ? "" : "s"}${skipped.length ? `, skipped ${skipped.length}` : ""}.`;
    return { ok: r.sent > 0, message, codes: r.offers.map((o) => ({ name: o.name, code: o.code })), skipped };
  } catch (e) {
    return fail(e);
  }
}

export async function cancelOffer(id: number): Promise<AdminResult> {
  try {
    const o = await api<OfferRow>(`/admin/offers/${id}/cancel`, { method: "POST", as: "admin" });
    refresh();
    return { ok: true, message: `${o.code} cancelled` };
  } catch (e) {
    return fail(e);
  }
}
