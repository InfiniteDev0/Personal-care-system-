import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Admin sign in" };

export default async function AdminLogin() {
  if (await getUser("admin")) redirect("/admin");
  return (
    <main className="grid flex-1 place-items-center bg-sage-deep px-4 py-16">
      <div className="w-full max-w-sm">
        <p className="text-center font-display text-3xl tracking-[0.2em] text-ivory">DEWLANE</p>
        <p className="mt-1 text-center text-xs tracking-[0.3em] text-ivory/60 uppercase">Admin portal</p>
        <div className="card mt-8 p-7">
          <h1 className="heading mb-5 text-2xl">Sign in</h1>
          <AdminLoginForm />
        </div>
      </div>
    </main>
  );
}
