import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { ProductGrid } from "@/components/shop/ProductCard";
import { EmptyState } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { requireUser } from "@/lib/session";
import type { WishlistItem } from "@/lib/types";

export const metadata: Metadata = { title: "Wishlist" };

export default async function WishlistPage() {
  await requireUser("/wishlist");
  const list = await api<WishlistItem[]>("/wishlist");
  const items = list.map((w) => w.product);
  return (
    <div className="wrap py-10">
      <h1 className="heading text-4xl">Wishlist</h1>
      <p className="mt-1 text-sm text-stone">{items.length} saved product{items.length === 1 ? "" : "s"}</p>
      <div className="mt-8">
        {items.length === 0 ? (
          <EmptyState icon={<Heart width={24} height={24} />} title="Nothing saved yet" text="Tap the heart on any product to keep it here for later."
            action={<Link href="/shop" className="btn-primary">Browse products</Link>} />
        ) : (
          <ProductGrid items={items} savedIds={new Set(items.map((i) => i.id))} loggedIn />
        )}
      </div>
    </div>
  );
}
