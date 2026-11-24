import type { Metadata } from "next";
import Link from "next/link";
import { LogOut, Package } from "lucide-react";
import { ProfileForm } from "@/components/shop/ProfileForm";
import { EmptyState } from "@/components/shop/bits";
import { logout } from "@/lib/actions/auth";
import { api } from "@/lib/api";
import { kes, label, shortDate, STATUS_TONE } from "@/lib/format";
import { requireUser } from "@/lib/session";
import type { OrderSummary, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "My account" };

const TABS = [
  ["overview", "Overview"],
  ["orders", "Orders"],
  ["profile", "Skin & profile"],
] as const;

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireUser("/account");
  const { tab = "overview" } = await searchParams;
  const [profile, orders] = await Promise.all([api<Profile>("/user/me"), api<OrderSummary[]>("/orders")]);
  const years = Math.floor(profile.tenureDays / 365);
  const tenure = years >= 1 ? `${years} year${years > 1 ? "s" : ""}` : `${Math.max(1, Math.round(profile.tenureDays / 30))} months`;

  return (
    <div className="wrap py-10">
      <div className="rounded-[2rem] bg-sage-deep p-8 text-ivory sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-ivory font-display text-2xl text-sage-deep">{profile.name.charAt(0)}</span>
            <div>
              <p className="text-xs tracking-[0.25em] text-ivory/70 uppercase">Member for {tenure}</p>
              <h1 className="font-display text-3xl sm:text-4xl">Hello, {profile.name.split(" ")[0]}</h1>
            </div>
          </div>
          <form action={logout}>
            <button className="btn border border-ivory/30 text-ivory hover:bg-ivory/10"><LogOut width={16} height={16} /> Sign out</button>
          </form>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            ["Orders", String(profile.orderCount)],
            ["Spent", kes(profile.totalSpent)],
            ["Skin type", profile.skinType ? label(profile.skinType) : "Not set"],
            ["Hair type", profile.hairType ? label(profile.hairType) : "Not set"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-ivory/10 p-4">
              <dt className="text-xs text-ivory/70">{k}</dt>
              <dd className="mt-1 text-lg font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </div>

      <nav className="mt-8 flex gap-2 border-b border-line" aria-label="Account sections">
        {TABS.map(([key, name]) => (
          <Link key={key} href={`/account?tab=${key}`} aria-current={tab === key ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium ${tab === key ? "border-sage-deep text-ink" : "border-transparent text-stone hover:text-ink"}`}>
            {name}
          </Link>
        ))}
      </nav>

      <div className="mt-8">
        {tab === "orders" ? (
          <Orders orders={orders} />
        ) : tab === "profile" ? (
          <div className="card max-w-3xl p-6 sm:p-8"><ProfileForm profile={profile} /></div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <section>
              <h2 className="heading mb-4 text-xl">Recent orders</h2>
              <Orders orders={orders.slice(0, 3)} />
              {orders.length > 3 && <Link href="/account?tab=orders" className="mt-4 inline-block text-sm font-semibold text-sage-deep">See all {orders.length} orders →</Link>}
            </section>
            <section className="card h-fit p-6">
              <h2 className="heading text-xl">Your skin profile</h2>
              {profile.concerns.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">{profile.concerns.map((c) => <span key={c} className="chip">{label(c)}</span>)}</div>
              ) : (
                <p className="mt-3 text-sm text-stone">Tell us what you&apos;d like to work on and we&apos;ll tailor what you see.</p>
              )}
              {profile.preferredCategories.length > 0 && (
                <p className="mt-4 text-sm text-stone">Favourite departments: {profile.preferredCategories.map(label).join(", ")}</p>
              )}
              <dl className="mt-5 space-y-1.5 border-t border-line pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-stone">Email</dt><dd>{profile.email}</dd></div>
                <div className="flex justify-between"><dt className="text-stone">Member since</dt><dd>{shortDate(profile.memberSince)}</dd></div>
                {profile.city && <div className="flex justify-between"><dt className="text-stone">City</dt><dd>{profile.city}</dd></div>}
              </dl>
              <div className="mt-5 border-t border-line pt-4">
                <h3 className="text-sm font-semibold">
                  Devices you shop from <span className="font-normal text-stone">({profile.devicesRegistered})</span>
                </h3>
                {profile.devices.length === 0 ? (
                  <p className="mt-2 text-sm text-stone">We note a device each time you sign in.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {profile.devices.map((d, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span>{label(d.type)}{d.os ? ` · ${d.os}` : ""}{d.browser ? ` · ${d.browser}` : ""}</span>
                        <span className="shrink-0 text-stone">last {shortDate(d.lastSeen)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Link href="/account?tab=profile" className="btn-soft mt-5 w-full">Edit profile</Link>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function Orders({ orders }: { orders: OrderSummary[] }) {
  if (orders.length === 0) {
    return <EmptyState icon={<Package width={24} height={24} />} title="No orders yet" text="When you check out, your orders appear here."
      action={<Link href="/shop" className="btn-primary">Start shopping</Link>} />;
  }
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-5 transition hover:shadow-md">
            <div>
              <p className="font-semibold">{o.orderNumber}</p>
              <p className="text-sm text-stone">{shortDate(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_TONE[o.status]}`}>{label(o.status)}</span>
              <span className="font-semibold">{kes(o.total)}</span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
