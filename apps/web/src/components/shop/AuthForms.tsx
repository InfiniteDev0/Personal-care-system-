"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { login, register } from "@/lib/actions/auth";
import { Submit } from "@/components/ui/Submit";
import { CONCERNS, DEPARTMENTS, HAIR_TYPES, label, SKIN_TYPES } from "@/lib/format";

function Password({ id, autoComplete, hint }: { id: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">Password</label>
      <div className="relative">
        <input id={id} name="password" type={show ? "text" : "password"} required autoComplete={autoComplete} className="field pr-11" minLength={autoComplete === "new-password" ? 8 : undefined} />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-stone hover:text-ink">
          {show ? <EyeOff width={18} height={18} /> : <Eye width={18} height={18} />}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-stone">{hint}</p>}
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" defaultValue={state?.fields?.email} className="field" />
      </div>
      <Password id="password" autoComplete="current-password" />
      {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary w-full py-3" pendingText="Signing in…">Sign in</Submit>
      <p className="text-center text-sm text-stone">
        New to Dewlane? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-sage-deep underline">Create an account</Link>
      </p>
    </form>
  );
}

function Choice({ name, value, type = "radio", children }: { name: string; value: string; type?: "radio" | "checkbox"; children: React.ReactNode }) {
  return (
    <label className="pill relative">
      <input type={type} name={name} value={value} />
      <span>{children}</span>
    </label>
  );
}

const SKIN_HINT: Record<string, string> = {
  dry: "Feels tight, may flake",
  oily: "Shiny by midday",
  combination: "Oily T-zone, dry cheeks",
  sensitive: "Reacts or stings easily",
  normal: "Rarely any trouble",
};

export function RegisterForm({ next }: { next?: string }) {
  const [state, action] = useActionState(register, undefined);
  const f = state?.fields ?? {};
  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="next" value={next ?? ""} />
      <section className="space-y-4">
        <h2 className="heading text-xl"><span className="text-sage">1.</span> About you</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="name" className="field-label">Full name</label>
            <input id="name" name="name" required maxLength={120} autoComplete="name" defaultValue={f.name} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="email" className="field-label">Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" defaultValue={f.email} className="field" />
          </div>
          <div className="sm:col-span-2">
            <Password id="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." />
          </div>
          <div>
            <label htmlFor="phone" className="field-label">Phone (optional)</label>
            <input id="phone" name="phone" type="tel" autoComplete="tel" placeholder="07xx xxx xxx" defaultValue={f.phone} className="field" />
          </div>
          <div>
            <label htmlFor="city" className="field-label">City (optional)</label>
            <input id="city" name="city" autoComplete="address-level2" placeholder="Nairobi" defaultValue={f.city} className="field" />
          </div>
          <div>
            <label htmlFor="gender" className="field-label">Gender (optional)</label>
            <select id="gender" name="gender" className="field" defaultValue="">
              <option value="">Prefer not to say</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label htmlFor="dob" className="field-label">Date of birth (optional)</label>
            <input id="dob" name="dateOfBirth" type="date" className="field" max={new Date().toISOString().slice(0, 10)} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="heading text-xl"><span className="text-sage">2.</span> Your skin quiz</h2>
          <p className="mt-1 text-sm text-stone">Optional, but it lets us pick products that suit you from day one.</p>
        </div>
        <fieldset>
          <legend className="field-label">How does your skin usually feel?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {SKIN_TYPES.map((s) => (
              <label key={s} className="pill relative">
                <input type="radio" name="skinType" value={s.toUpperCase()} />
                <span className="!flex w-full !flex-col !items-start !rounded-2xl !px-4 !py-3">
                  <b className="font-semibold">{label(s)}</b>
                  <small className="opacity-75">{SKIN_HINT[s]}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="field-label">Your hair</legend>
          <div className="flex flex-wrap gap-2">
            {HAIR_TYPES.map((h) => <Choice key={h} name="hairType" value={h.toUpperCase()}>{label(h)}</Choice>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="field-label">What would you like to work on? (pick any)</legend>
          <div className="flex flex-wrap gap-2">
            {CONCERNS.map((c) => <Choice key={c} name="concerns" value={c} type="checkbox">{label(c)}</Choice>)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="field-label">Favourite departments</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(DEPARTMENTS).map(([slug, name]) => <Choice key={slug} name="preferredCategories" value={slug} type="checkbox">{name}</Choice>)}
          </div>
        </fieldset>
      </section>

      {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary w-full py-3" pendingText="Creating your account…">Create my account</Submit>
      <p className="text-center text-sm text-stone">
        Already have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-sage-deep underline">Sign in</Link>
      </p>
    </form>
  );
}
