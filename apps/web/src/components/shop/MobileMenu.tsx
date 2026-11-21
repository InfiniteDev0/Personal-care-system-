"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

/** The slide-in department menu for phones and tablets. */
export function MobileMenu({ depts, signedIn }: { depts: { slug: string; name: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(false);
  };
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}
        className="grid h-10 w-10 place-items-center rounded-full hover:bg-mist">
        <Menu width={20} height={20} />
      </button>
      {open && (
        <div className="fixed inset-0 z-50">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <div onClick={closeOnLink} className="absolute inset-y-0 left-0 flex w-[82%] max-w-xs flex-col bg-ivory p-6 shadow-xl">
            <div className="mb-8 flex items-center justify-between">
              <span className="font-display text-xl tracking-[0.18em]">DEWLANE</span>
              <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-mist">
                <X width={18} height={18} />
              </button>
            </div>
            <nav className="flex flex-col gap-1 text-lg">
              <Link href="/shop" className="rounded-xl px-3 py-2 hover:bg-mist">Shop all</Link>
              {depts.map((d) => (
                <Link key={d.slug} href={`/shop/${d.slug}`} className="rounded-xl px-3 py-2 hover:bg-mist">{d.name}</Link>
              ))}
            </nav>
            <div className="mt-auto flex flex-col gap-2 border-t border-line pt-6 text-sm">
              <Link href="/wishlist" className="px-3 py-1.5">Wishlist</Link>
              <Link href={signedIn ? "/account" : "/login"} className="px-3 py-1.5">{signedIn ? "My account" : "Sign in"}</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
