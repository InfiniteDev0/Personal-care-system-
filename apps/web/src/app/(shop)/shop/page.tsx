import type { Metadata } from "next";
import { Catalog } from "@/components/shop/Catalog";
import { flat } from "@/lib/shop-data";

export const metadata: Metadata = { title: "Shop all" };

export default async function ShopAll({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = flat(await searchParams);
  return <Catalog params={params} basePath="/shop" title="Shop all" intro="Every Dewlane formula. Filter by your skin, hair and what you'd like to change." />;
}
