import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/shop/AuthForms";
import { getUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getUser("shop")) redirect(next?.startsWith("/") ? next : "/account");
  return (
    <div className="wrap grid gap-10 py-14 md:grid-cols-2 md:items-center">
      <div className="hidden md:block">
        <p className="eyebrow">Welcome back</p>
        <h1 className="heading mt-3 text-5xl leading-tight">Your routine,<br />right where you left it.</h1>
        <p className="mt-4 max-w-sm text-stone">Your bag, wishlist and picks for your skin type are saved to your account.</p>
      </div>
      <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
        <h1 className="heading mb-6 text-3xl md:hidden">Sign in</h1>
        <h2 className="heading mb-6 hidden text-2xl md:block">Sign in</h2>
        <LoginForm next={next} />
      </div>
    </div>
  );
}
