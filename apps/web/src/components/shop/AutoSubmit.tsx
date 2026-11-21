"use client";

import { useEffect, useRef } from "react";

/**
 * Put inside a filter form: any change to a pill or dropdown re-submits the form at once,
 * so filters apply without pressing "Apply" (the button stays for keyboard users).
 * Number boxes wait until you leave the box.
 */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t.type === "number") return;
      // Empty fields would clutter the URL (?skinType=&flag=): disable them just for this submit
      const empties = [...form.elements].filter(
        (el): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === "number" && el.value === "",
      );
      empties.forEach((el) => (el.disabled = true));
      form.requestSubmit();
      setTimeout(() => empties.forEach((el) => (el.disabled = false)), 0);
    };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, []);
  return <span ref={ref} hidden />;
}
