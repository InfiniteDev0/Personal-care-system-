"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

/** A submit button that shows a spinner and locks itself while its form is being sent. */
export function Submit({ children, className = "btn-primary", pendingText }: { children: React.ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending && <Loader2 className="animate-spin" width={16} height={16} />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}
