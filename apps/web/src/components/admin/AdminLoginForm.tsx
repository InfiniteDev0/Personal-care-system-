"use client";

import { useActionState } from "react";
import { adminLogin } from "@/lib/actions/auth";
import { Submit } from "@/components/ui/Submit";

export function AdminLoginForm() {
  const [state, action] = useActionState(adminLogin, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" defaultValue={state?.fields?.email} className="field" />
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary w-full py-3" pendingText="Signing in…">Sign in</Submit>
    </form>
  );
}
