import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Catalog } from "@/components/shop/Catalog";
import { tryApi } from "@/lib/api";
import { DEPARTMENTS } from "@/lib/format";
import { flat } from "@/lib/shop-data";
import type { Category } from "@/lib/types";

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  return { title: DEPARTMENTS[category] ?? "Shop" };
}

export default async function Department({ params, searchParams }: Props) {
  const { category } = await params;
  if (!DEPARTMENTS[category]) notFound();
  const cats = await tryApi<Category[]>("/store/categories", { as: "guest" });
  const dept = cats?.find((c) => c.slug === category);
  const query = { ...flat(await searchParams), category };
  return <Catalog params={query} basePath={`/shop/${category}`} title={DEPARTMENTS[category]} intro={dept?.description} />;
}
