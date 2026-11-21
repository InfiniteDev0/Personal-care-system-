"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, LayoutDashboard, LogOut, Menu, Package, ShoppingCart, Users, X } from "lucide-react";
import { adminLogout } from "@/lib/actions/auth";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/customers", label: "Customers", icon: Users },
];

/** The admin sidebar (deep sage). On phones it slides in from a menu button. */
export function AdminNav({ name }: { name: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(false);
  };
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <div className="flex h-full flex-col">
      <div className="px-6 pt-7 pb-8">
        <p className="font-display text-xl tracking-[0.18em]">DEWLANE</p>
        <p className="mt-1 text-[11px] tracking-[0.25em] text-ivory/60 uppercase">Admin</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Admin">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active(href) ? "bg-ivory text-sage-deep font-semibold" : "text-ivory/80 hover:bg-ivory/10 hover:text-ivory"}`}>
            <Icon width={18} height={18} /> {label}
          </Link>
        ))}
        <p className="mt-6 px-3 text-[11px] tracking-wider text-ivory/40 uppercase">Coming in Phase 7</p>
        <p className="px-3 py-1.5 text-sm text-ivory/40">Churn risk · Model health</p>
      </nav>
      <div className="m-3 rounded-2xl bg-ivory/10 p-4">
        <p className="text-sm font-semibold">{name}</p>
        <form action={adminLogout}>
          <button className="mt-2 flex items-center gap-2 text-xs text-ivory/70 hover:text-ivory"><LogOut width={14} height={14} /> Sign out</button>
        </form>
        <Link href="/" className="mt-2 block text-xs text-ivory/70 hover:text-ivory">View shop ↗</Link>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 bg-sage-deep text-ivory lg:block">{nav}</aside>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-sage-deep px-4 py-3 text-ivory lg:hidden">
        <span className="font-display tracking-[0.18em]">DEWLANE <span className="text-xs text-ivory/60">admin</span></span>
        <button aria-label="Open menu" onClick={() => setOpen(true)}><Menu width={22} height={22} /></button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside onClick={closeOnLink} className="absolute inset-y-0 left-0 w-64 bg-sage-deep text-ivory">
            <button aria-label="Close menu" className="absolute top-6 right-4" onClick={() => setOpen(false)}><X width={20} height={20} /></button>
            {nav}
          </aside>
        </div>
      )}
    </>
  );
}
