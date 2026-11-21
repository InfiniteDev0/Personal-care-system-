"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { addReview } from "@/lib/actions/shop";
import { Submit } from "@/components/ui/Submit";

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action] = useActionState(addReview.bind(null, productId), undefined);
  const [rating, setRating] = useState(5);
  if (state?.ok) return <p className="rounded-2xl bg-sage-soft p-4 text-sm text-sage-deep">Thank you! Your review is live.</p>;
  return (
    <form action={action} className="card space-y-4 p-5">
      <fieldset>
        <legend className="field-label">Your rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" aria-label={`${i} star${i > 1 ? "s" : ""}`} onClick={() => setRating(i)}>
              <Star width={26} height={26} strokeWidth={1.5} className={i <= rating ? "fill-clay text-clay" : "text-line"} />
            </button>
          ))}
        </div>
        <input type="hidden" name="rating" value={rating} />
      </fieldset>
      <div>
        <label htmlFor="r-title" className="field-label">Title</label>
        <input id="r-title" name="title" maxLength={120} className="field" placeholder="Sum it up in a few words" />
      </div>
      <div>
        <label htmlFor="r-comment" className="field-label">Your review</label>
        <textarea id="r-comment" name="comment" rows={3} maxLength={2000} className="field" placeholder="How did it work for your skin or hair?" />
      </div>
      {state?.error && <p className="text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary">Post review</Submit>
    </form>
  );
}
