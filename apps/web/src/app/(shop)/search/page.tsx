import type { Metadata } from "next";
import Form from "next/form";
import { Search } from "lucide-react";
import { Catalog } from "@/components/shop/Catalog";
import { TrackView } from "@/components/shop/ShopButtons";
import { flat } from "@/lib/shop-data";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = flat(await searchParams);
  const q = params.q?.trim();
  if (!q) {
    return (
      <div className="wrap py-16">
        <h1 className="heading text-4xl">Search</h1>
        <Form action="/search" className="relative mt-6 max-w-xl">
          <Search className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-stone" width={18} height={18} />
          <input name="q" autoFocus placeholder="Try ‘hyaluronic’, ‘curl cream’ or ‘sunscreen’" aria-label="Search products"
            className="field h-12 rounded-full pl-11 text-base" />
        </Form>
      </div>
    );
  }
  return (
    <>
      <TrackView type="SEARCH" query={q} />
      <Catalog params={params} basePath="/search" title={`Results for “${q}”`} />
    </>
  );
}
