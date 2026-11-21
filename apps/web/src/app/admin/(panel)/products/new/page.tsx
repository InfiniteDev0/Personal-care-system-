import type { Metadata } from "next";
import { PageHead } from "@/components/admin/PageHead";
import { ProductForm } from "@/components/admin/ProductForm";
import { api } from "@/lib/api";
import type { Category } from "@/lib/types";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProduct() {
  const categories = await api<Category[]>("/store/categories", { as: "guest" });
  return (
    <>
      <PageHead title="Add product" sub="New products start as drafts: they stay hidden until you set them Live." />
      <ProductForm categories={categories} />
    </>
  );
}
