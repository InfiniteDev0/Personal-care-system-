"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { updateProfile } from "@/lib/actions/shop";
import { Submit } from "@/components/ui/Submit";
import { CONCERNS, DEPARTMENTS, HAIR_TYPES, label, SKIN_TYPES } from "@/lib/format";
import type { Profile } from "@/lib/types";

/** Edit name, contact and the beauty profile (skin type, hair type, concerns, favourite departments). */
export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateProfile, undefined);
  useEffect(() => {
    if (state?.ok) toast.success("Profile saved");
  }, [state]);

  const pill = (name: string, value: string, checked: boolean, type: "radio" | "checkbox", text: string) => (
    <label key={value} className="pill relative">
      <input type={type} name={name} value={value} defaultChecked={checked} />
      <span>{text}</span>
    </label>
  );

  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="p-name" className="field-label">Full name</label>
          <input id="p-name" name="name" required maxLength={120} defaultValue={profile.name} className="field" />
        </div>
        <div>
          <label htmlFor="p-phone" className="field-label">Phone</label>
          <input id="p-phone" name="phone" type="tel" defaultValue={profile.phone ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="p-city" className="field-label">City</label>
          <input id="p-city" name="city" defaultValue={profile.city ?? ""} className="field" />
        </div>
        <div>
          <label htmlFor="p-gender" className="field-label">Gender</label>
          <select id="p-gender" name="gender" defaultValue={profile.gender ?? ""} className="field">
            <option value="">Prefer not to say</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </select>
        </div>
        <div>
          <label htmlFor="p-dob" className="field-label">Date of birth</label>
          <input id="p-dob" name="dateOfBirth" type="date" defaultValue={profile.dateOfBirth ?? ""} className="field" />
        </div>
      </div>
      <fieldset>
        <legend className="field-label">Skin type</legend>
        <div className="flex flex-wrap gap-2">{SKIN_TYPES.map((s) => pill("skinType", s.toUpperCase(), profile.skinType === s.toUpperCase(), "radio", label(s)))}</div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Hair type</legend>
        <div className="flex flex-wrap gap-2">{HAIR_TYPES.map((h) => pill("hairType", h.toUpperCase(), profile.hairType === h.toUpperCase(), "radio", label(h)))}</div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Concerns</legend>
        <div className="flex flex-wrap gap-2">{CONCERNS.map((c) => pill("concerns", c, profile.concerns.includes(c), "checkbox", label(c)))}</div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Favourite departments</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(DEPARTMENTS).map(([slug, name]) => pill("preferredCategories", slug, profile.preferredCategories.includes(slug), "checkbox", name))}
        </div>
      </fieldset>
      {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary" pendingText="Saving…">Save profile</Submit>
    </form>
  );
}
