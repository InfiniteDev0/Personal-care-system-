"use client";

import { useState } from "react";
import { ProductArt } from "./ProductArt";

/** The big picture on a product page, with small ones underneath to switch when there's more than one photo. */
export function PhotoGallery({ images, category, subCategory, name }: { images: string[]; category: string; subCategory: string; name: string }) {
  const [shown, setShown] = useState(0);
  return (
    <>
      <ProductArt category={category} subCategory={subCategory} name={name} image={images[shown] ?? images[0]} />
      {images.length > 1 && (
        <div className="absolute inset-x-4 bottom-4 flex justify-center gap-2">
          {images.map((url, i) => (
            <button key={url} type="button" onClick={() => setShown(i)} aria-label={`Photo ${i + 1}`} aria-current={i === shown}
              className={`size-12 overflow-hidden rounded-lg ring-2 transition ${i === shown ? "ring-white" : "ring-transparent opacity-70 hover:opacity-100"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
