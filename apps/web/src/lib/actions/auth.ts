"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, TOKEN_COOKIE, api, type Door } from "../api";
import type { AuthResponse } from "../types";

/**
 * Login / sign-up / logout. These run on the server: the browser posts the form, we ask
 * Java for a token, and keep it in an http-only cookie the browser's JavaScript can't read.
 */

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

async function keepToken(door: Door, auth: AuthResponse) {
  (await cookies()).set(TOKEN_COOKIE[door], auth.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: auth.expiresIn,
  });
}

/** Only local paths, so a crafted ?next=https://evil.example can't bounce people away. */
function safeNext(value: FormDataEntryValue | null, fallback: string) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/admin") ? next : fallback;
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  let auth: AuthResponse;
  try {
    auth = await api<AuthResponse>("/auth/login", { method: "POST", body: { email, password }, as: "guest" });
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : "Something went wrong", fields: { email } };
  }
  await keepToken("shop", auth);
  redirect(safeNext(form.get("next"), "/"));
}

export async function register(_prev: FormState, form: FormData): Promise<FormState> {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const fields = { name: get("name"), email: get("email"), phone: get("phone"), city: get("city") };
  const body = {
    ...fields,
    password: String(form.get("password") ?? ""),
    gender: get("gender") || null,
    dateOfBirth: get("dateOfBirth") || null,
    skinType: get("skinType") || null,
    hairType: get("hairType") || null,
    concerns: form.getAll("concerns").map(String),
    preferredCategories: form.getAll("preferredCategories").map(String),
  };
  let auth: AuthResponse;
  try {
    auth = await api<AuthResponse>("/auth/register", { method: "POST", body, as: "guest" });
  } catch (e) {
    return { error: e instanceof ApiError ? friendly(e.message) : "Something went wrong", fields };
  }
  await keepToken("shop", auth);
  redirect(safeNext(form.get("next"), "/?welcome=1"));
}

export async function logout() {
  (await cookies()).delete(TOKEN_COOKIE.shop);
  redirect("/");
}

export async function adminLogin(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  let auth: AuthResponse;
  try {
    auth = await api<AuthResponse>("/auth/login", { method: "POST", body: { email, password }, as: "guest" });
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : "Something went wrong", fields: { email } };
  }
  if (auth.user.role !== "ADMIN") {
    return { error: "This account doesn't have admin access. Shoppers sign in on the shop.", fields: { email } };
  }
  await keepToken("admin", auth);
  redirect("/admin");
}

export async function adminLogout() {
  (await cookies()).delete(TOKEN_COOKIE.admin);
  redirect("/admin/login");
}

/** "password: must be 8 to 72 characters" → "Password must be 8 to 72 characters" */
function friendly(message: string) {
  return message
    .split("; ")
    .map((m) => m.replace(/^(\w+): /, (_, f: string) => `${f.charAt(0).toUpperCase()}${f.slice(1).replace(/([A-Z])/g, " $1").toLowerCase()} `))
    .join(". ");
}
