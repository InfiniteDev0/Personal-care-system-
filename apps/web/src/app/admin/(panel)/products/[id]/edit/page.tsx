import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHead } from "@/components/admin/PageHead";
import { ProductForm } from "@/components/admin/ProductForm";
import { ApiError, api } from "@/lib/api";
import type { Category, ProductDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let product: ProductDetail;
  try {
    product = await api<ProductDetail>(`/admin/products/${id}`, { as: "admin" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const categories = await api<Category[]>("/store/categories", { as: "guest" });
  return (
    <>
      <PageHead title={`Edit ${product.name}`} />
      <ProductForm product={product} categories={categories} />
    </>
  );
}
