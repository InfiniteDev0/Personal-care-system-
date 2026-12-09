"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addPhotos, coverPhoto, removePhoto } from "@/lib/actions/admin";

/**
 * The Photos card on an admin product page: add several at once, pick the cover (the first photo,
 * shown on product cards), remove one. Without photos the shop draws the product's illustration.
 */
export function PhotoManager({ productId, images }: { productId: string; images: string[] }) {
  const [state, upload, uploading] = useActionState(addPhotos, undefined);
  const [busy, start] = useTransition();
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!state) return;
    (state.ok ? toast.success : toast.error)(state.message);
    if (state.ok && picker.current) picker.current.value = "";
  }, [state]);

  const run = (work: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await work();
      (r.ok ? toast.success : toast.error)(r.message);
    });

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Photos</h2>
        <p className="text-xs text-stone">{images.length} of 8 · the first one is the cover</p>
      </div>

      {images.length === 0 ? (
        <p className="mt-3 text-sm text-stone">No photos yet, so the shop shows this product&apos;s illustration.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((url, i) => (
            <li key={url} className="group relative aspect-[5/6] overflow-hidden rounded-xl bg-[#f6f4ef]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={i === 0 ? "Cover photo" : `Photo ${i + 1}`} className="h-full w-full object-cover" />
              {i === 0 && <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-sage-deep">Cover</span>}
              <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
                {i > 0 && (
                  <button type="button" disabled={busy} onClick={() => run(() => coverPhoto(productId, url))}
                    className="rounded-full bg-white/90 p-1.5 text-ink shadow-sm hover:bg-white" aria-label="Make this the cover" title="Make this the cover">
                    <Star width={14} height={14} />
                  </button>
                )}
                <button type="button" disabled={busy}
                  onClick={() => confirm("Remove this photo?") && run(() => removePhoto(productId, url))}
                  className="rounded-full bg-white/90 p-1.5 text-rose-700 shadow-sm hover:bg-white" aria-label="Remove this photo" title="Remove">
                  <Trash2 width={14} height={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {images.length < 8 && (
        <form action={upload} className="mt-4 flex flex-wrap items-center gap-3">
          <input type="hidden" name="productId" value={productId} />
          <input ref={picker} type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple required
            className="text-sm file:mr-3 file:rounded-full file:border-0 file:bg-sage-soft file:px-4 file:py-2 file:text-sm file:font-semibold file:text-sage-deep" />
          <button type="submit" className="btn-primary" disabled={uploading}>
            {uploading ? <Loader2 className="animate-spin" width={15} height={15} /> : <ImagePlus width={15} height={15} />}
            {uploading ? "Uploading…" : "Add photos"}
          </button>
          <span className="text-xs text-stone">JPG, PNG or WebP, up to 8 MB each</span>
        </form>
      )}
    </section>
  );
}
