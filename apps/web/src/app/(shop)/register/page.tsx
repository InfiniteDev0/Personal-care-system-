import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/shop/AuthForms";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getUser("shop")) redirect("/account");
  return (
    <div className="wrap max-w-2xl py-12">
      <p className="eyebrow">Join Dewlane</p>
      <h1 className="heading mt-2 text-4xl">Create your account</h1>
      <p className="mt-2 text-stone">Two minutes, then everything we show you is matched to your skin and hair.</p>
      <div className="card mt-8 p-6 sm:p-8">
        <RegisterForm next={next} />
      </div>
    </div>
  );
}
