// Small helpers shared by the shop and admin (safe in browser and server code).

const kesFormat = new Intl.NumberFormat("en-KE", { maximumFractionDigits: 0 });

/** 1900 → "KES 1,900" */
export function kes(n: number | null | undefined) {
  return `KES ${kesFormat.format(Number(n ?? 0))}`;
}

export function shortDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-KE", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi",
  });
}

export const DEPARTMENTS: Record<string, string> = {
  skincare: "Skincare",
  haircare: "Haircare",
  "body-bath": "Body & Bath",
  fragrance: "Fragrance",
  "mens-grooming": "Men's Grooming",
};

export const SKIN_TYPES = ["dry", "oily", "combination", "sensitive", "normal"] as const;
export const HAIR_TYPES = ["straight", "wavy", "curly", "coily"] as const;

export const CONCERNS = [
  "acne", "blemishes", "hydration", "dryness", "oiliness", "dark-spots", "dullness", "uneven-tone",
  "sensitivity", "large-pores", "fine-lines", "sun-protection", "frizz", "breakage", "thinning", "dandruff",
] as const;

export const FLAGS = ["vegan", "cruelty-free", "fragrance-free", "sulfate-free", "paraben-free", "dermatologist-tested"] as const;

/** "dark-spots" → "Dark spots", "body-wash" → "Body wash" */
export function label(slug: string | null | undefined) {
  if (!slug) return "";
  if (DEPARTMENTS[slug]) return DEPARTMENTS[slug];
  const s = slug.replace(/-/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PAID: "bg-sky-100 text-sky-800",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  SHIPPED: "bg-violet-100 text-violet-800",
  DELIVERED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-stone-200 text-stone-700",
  REFUNDED: "bg-rose-100 text-rose-800",
};
