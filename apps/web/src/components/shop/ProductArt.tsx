/**
 * Dewlane's product artwork. We have no product photos, so every product gets a soft drawn
 * container in the shape it would really come in (dropper, tube, jar, pump, perfume, diffuser),
 * tinted by department. If the admin adds a photo later, the photo is shown instead.
 */

type Shape = "dropper" | "tube" | "jar" | "pump" | "perfume" | "diffuser" | "mist";

const SHAPE: Record<string, Shape> = {
  serums: "dropper", treatments: "dropper", "beard-care": "dropper",
  cleansers: "tube", "sun-care": "tube", shaving: "tube", "hand-care": "tube", "face-care": "tube",
  moisturisers: "jar", masks: "jar", scrubs: "jar", styling: "jar",
  shampoo: "pump", conditioner: "pump", "body-wash": "pump", lotions: "pump",
  "eau-de-parfum": "perfume", "body-mists": "mist", "home-scents": "diffuser",
};

const TINT: Record<string, { bg: string; body: string; cap: string; label: string }> = {
  skincare: { bg: "#e4ebe3", body: "#f7faf6", cap: "#6f8f78", label: "#3f5a48" },
  haircare: { bg: "#f2e5da", body: "#fbf6f1", cap: "#b9806a", label: "#7a4a37" },
  "body-bath": { bg: "#f3ebdd", body: "#fffaf2", cap: "#c4a477", label: "#7d6440" },
  fragrance: { bg: "#ebe3ec", body: "#f8f3f9", cap: "#8a6f8e", label: "#5b4460" },
  "mens-grooming": { bg: "#e1e6e9", body: "#f5f7f8", cap: "#4f5d66", label: "#2f3a41" },
};

export function ProductArt({
  category,
  subCategory,
  name,
  image,
  className = "",
}: {
  category: string;
  subCategory: string;
  name: string;
  image?: string | null;
  className?: string;
}) {
  const t = TINT[category] ?? TINT.skincare;
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt={name} className={`h-full w-full object-cover ${className}`} />;
  }
  const shape = SHAPE[subCategory] ?? "pump";
  const word = name.split(" ").slice(0, 2).join(" ");
  return (
    <svg viewBox="0 0 200 240" role="img" aria-label={name} className={`h-full w-full ${className}`} style={{ background: t.bg }}>
      {/* soft light behind the bottle */}
      <circle cx="100" cy="128" r="78" fill="#ffffff" opacity="0.35" />
      <ellipse cx="100" cy="212" rx="52" ry="7" fill={t.label} opacity="0.08" />
      {shape === "dropper" && (
        <g>
          <rect x="88" y="40" width="24" height="26" rx="10" fill={t.cap} />
          <rect x="94" y="62" width="12" height="16" fill={t.cap} opacity="0.75" />
          <rect x="70" y="76" width="60" height="134" rx="16" fill={t.body} stroke={t.cap} strokeOpacity="0.25" strokeWidth="2" />
          <rect x="70" y="150" width="60" height="60" rx="0" fill={t.cap} opacity="0.12" />
        </g>
      )}
      {shape === "tube" && (
        <g>
          <path d="M66 52 h68 l-6 128 q-22 8 -50 0 z" fill={t.body} stroke={t.cap} strokeOpacity="0.25" strokeWidth="2" />
          <rect x="66" y="44" width="68" height="10" rx="2" fill={t.cap} opacity="0.35" />
          <rect x="84" y="182" width="32" height="28" rx="6" fill={t.cap} />
        </g>
      )}
      {shape === "jar" && (
        <g>
          <rect x="56" y="104" width="88" height="22" rx="8" fill={t.cap} />
          <rect x="52" y="124" width="96" height="84" rx="22" fill={t.body} stroke={t.cap} strokeOpacity="0.25" strokeWidth="2" />
        </g>
      )}
      {shape === "pump" && (
        <g>
          <path d="M100 34 h26 v8 h-18" fill="none" stroke={t.cap} strokeWidth="6" strokeLinecap="round" />
          <rect x="94" y="38" width="12" height="30" fill={t.cap} />
          <rect x="82" y="64" width="36" height="16" rx="5" fill={t.cap} />
          <rect x="64" y="78" width="72" height="132" rx="20" fill={t.body} stroke={t.cap} strokeOpacity="0.25" strokeWidth="2" />
        </g>
      )}
      {shape === "perfume" && (
        <g>
          <rect x="84" y="52" width="32" height="30" rx="4" fill={t.cap} />
          <rect x="94" y="80" width="12" height="12" fill={t.cap} opacity="0.7" />
          <rect x="58" y="90" width="84" height="118" rx="14" fill={t.body} stroke={t.cap} strokeOpacity="0.3" strokeWidth="2" />
          <rect x="66" y="98" width="68" height="102" rx="10" fill={t.cap} opacity="0.08" />
        </g>
      )}
      {shape === "mist" && (
        <g>
          <rect x="88" y="44" width="24" height="22" rx="6" fill={t.cap} />
          <rect x="72" y="64" width="56" height="146" rx="18" fill={t.body} stroke={t.cap} strokeOpacity="0.25" strokeWidth="2" />
        </g>
      )}
      {shape === "diffuser" && (
        <g stroke={t.cap} strokeWidth="2.5" strokeLinecap="round">
          <line x1="100" y1="120" x2="78" y2="30" />
          <line x1="100" y1="120" x2="96" y2="24" />
          <line x1="100" y1="120" x2="118" y2="28" />
          <line x1="100" y1="120" x2="132" y2="40" />
          <path d="M88 112 h24 v12 q22 10 22 40 v28 q0 18 -18 18 h-32 q-18 0 -18 -18 v-28 q0 -30 22 -40 z"
            fill={t.body} strokeOpacity="0.3" strokeWidth="2" />
        </g>
      )}
      {/* the label */}
      <text x="100" y={shape === "jar" ? 172 : shape === "tube" ? 120 : 150} textAnchor="middle" fontFamily="var(--font-display), serif"
        fontSize="13" fill={t.label} letterSpacing="2">
        DEWLANE
      </text>
      <text x="100" y={shape === "jar" ? 188 : shape === "tube" ? 136 : 166} textAnchor="middle" fontFamily="var(--font-sans-body), sans-serif"
        fontSize="8" fill={t.label} opacity="0.7">
        {word.length > 22 ? word.slice(0, 22) : word}
      </text>
    </svg>
  );
}
