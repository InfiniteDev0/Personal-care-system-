// =============================================================================
//  Dewlane: MongoDB sample data (the "product album")
// =============================================================================
//  5 departments with their sub-categories, 26 invented personal care products
//  with size variants, a few reviews and the demo customers' clickstream.
//  The big practice dataset comes in Phase 5.
//
//  Run AFTER init.js:   mongosh --file database/mongodb/seed.js
//  ⚠ Clears and refills every collection.
//
//  Product _ids are FIXED, so MySQL rows (order_items, cart_items, wishlist_items)
//  still match after a reset. Pattern: 6760d1000000000000000 + 3-digit code
//  (1xx Skincare, 2xx Haircare, 3xx Body & Bath, 4xx Fragrance, 5xx Men's Grooming).
//  SKU pattern: DW-<DEPT>-<code>-<size>, e.g. DW-SKN-103-30ML.
//  userId values are MySQL users.id (2 = Wanjiru, 3 = Aisha).
//
//  All names are invented. Prices are in Kenyan shillings (KES).
// =============================================================================

const dbName = process.env.MONGODB_DATABASE || "dewlane";
if (dbName !== "dewlane" && !process.env.DEWLANE_ALLOW_OTHER_DB) {
  throw new Error(`Refusing to seed "${dbName}". This script only seeds the dewlane database.`);
}
const target = db.getSiblingDB(dbName);

const id = (code) => ObjectId(`6760d1000000000000000${code}`);
const kes = (n) => NumberDecimal(n.toFixed(2));
const int = (n) => NumberInt(n);
const day = (iso) => new Date(iso);
const slugify = (s) => s.toLowerCase().replace(/'/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const DEPT = { skincare: "SKN", haircare: "HAR", "body-bath": "BDY", fragrance: "FRG", "mens-grooming": "MEN" };
const ALL_SKIN = ["dry", "oily", "combination", "sensitive", "normal"];
const ALL_HAIR = ["straight", "wavy", "curly", "coily"];

/**
 * One product.
 * sizes: [[size, unit, price, stock], ...]; the first is the default.
 * o: { isNew, best, days (age), skin, hair, concerns, ingredients, flags, use, tags, attrs }
 */
const P = (code, category, sub, name, tagline, description, sizes, o = {}) => {
  const createdAt = new Date(Date.UTC(2026, 10, 18) - (o.days ?? 120) * 86400000);
  const variants = sizes.map(([size, unit, price, stock], i) => {
    const label = `${size} ${unit}`;
    return {
      sku: `DW-${DEPT[category]}-${code}-${size}${unit.toUpperCase()}`,
      label, size: int(size), unit, price: kes(price), stock: int(stock), isDefault: i === 0,
    };
  });
  return {
    _id: id(code),
    name,
    slug: slugify(name),
    tagline,
    description,
    category,
    subCategory: sub,
    basePrice: kes(Math.min(...sizes.map((s) => s[2]))),
    discountPercent: int(0),
    status: "LIVE",
    isNew: !!o.isNew,
    isBestSeller: !!o.best,
    skinTypes: o.skin ?? [],
    hairTypes: o.hair ?? [],
    concerns: o.concerns ?? [],
    keyIngredients: o.ingredients ?? [],
    flags: o.flags ?? ["cruelty-free"],
    howToUse: o.use ?? "",
    tags: o.tags ?? [],
    images: [], // added later from the admin (the shop shows a soft placeholder until then)
    attributes: o.attrs ?? {},
    variants,
    ratings: { average: 0, count: int(0) },
    createdAt,
    updatedAt: createdAt,
  };
};

// -----------------------------------------------------------------------------
// Categories (the five departments)
// -----------------------------------------------------------------------------
const categories = [
  { name: "Skincare", slug: "skincare", displayOrder: int(1), image: null, accent: "#e4ebe3",
    description: "Cleanse, treat and protect, matched to your skin type.",
    subCategories: [{ slug: "cleansers", name: "Cleansers" }, { slug: "serums", name: "Serums" },
      { slug: "moisturisers", name: "Moisturisers" }, { slug: "sun-care", name: "Sun Care" }, { slug: "masks", name: "Masks" }] },
  { name: "Haircare", slug: "haircare", displayOrder: int(2), image: null, accent: "#f2e5da",
    description: "Wash, condition and style for straight to coily hair.",
    subCategories: [{ slug: "shampoo", name: "Shampoo" }, { slug: "conditioner", name: "Conditioner" },
      { slug: "treatments", name: "Treatments" }, { slug: "styling", name: "Styling" }] },
  { name: "Body & Bath", slug: "body-bath", displayOrder: int(3), image: null, accent: "#f5eee2",
    description: "Everyday rituals for soft, nourished skin from head to toe.",
    subCategories: [{ slug: "body-wash", name: "Body Wash" }, { slug: "lotions", name: "Lotions & Butters" },
      { slug: "scrubs", name: "Scrubs" }, { slug: "hand-care", name: "Hand Care" }] },
  { name: "Fragrance", slug: "fragrance", displayOrder: int(4), image: null, accent: "#ebe3ec",
    description: "Perfumes, body mists and scents for the home.",
    subCategories: [{ slug: "eau-de-parfum", name: "Eau de Parfum" }, { slug: "body-mists", name: "Body Mists" },
      { slug: "home-scents", name: "Home Scents" }] },
  { name: "Men's Grooming", slug: "mens-grooming", displayOrder: int(5), image: null, accent: "#e2e6e8",
    description: "Shave, beard and face care that keeps it simple.",
    subCategories: [{ slug: "shaving", name: "Shaving" }, { slug: "beard-care", name: "Beard Care" }, { slug: "face-care", name: "Face Care" }] },
];

// -----------------------------------------------------------------------------
// Products: 26 (8 Skincare, 5 Haircare, 5 Body & Bath, 4 Fragrance, 4 Men's Grooming)
// -----------------------------------------------------------------------------
const products = [
  // ---- Skincare ---------------------------------------------------------------
  P(101, "skincare", "cleansers", "Oat Milk Gentle Cleanser", "A soft, milky wash for skin that hates being stripped",
    "A creamy, low-foam cleanser with colloidal oat that lifts away sunscreen and the day's dust while leaving skin calm and comfortable.",
    [[150, "ml", 1450, 40], [300, "ml", 2400, 18]],
    { best: false, days: 260, skin: ["dry", "sensitive", "normal"], concerns: ["sensitivity", "dryness"],
      ingredients: ["Colloidal oat", "Glycerin", "Allantoin"], flags: ["vegan", "cruelty-free", "fragrance-free", "dermatologist-tested"],
      use: "Massage onto damp skin morning and night, then rinse with lukewarm water.",
      tags: ["gentle", "daily", "low-foam"], attrs: { Texture: "Milky cream", "pH": "5.5", Scent: "Unscented" } }),
  P(102, "skincare", "cleansers", "Green Tea Clarifying Gel Cleanser", "A fresh gel wash that keeps shine and breakouts in check",
    "A clear gel with green tea and 0.5% salicylic acid that clears pores and controls oil without leaving skin tight.",
    [[150, "ml", 1350, 36]],
    { days: 200, skin: ["oily", "combination"], concerns: ["acne", "oiliness", "large-pores"],
      ingredients: ["Green tea extract", "Salicylic acid 0.5%", "Zinc PCA"], flags: ["vegan", "cruelty-free", "sulfate-free"],
      use: "Use morning and night on wet skin. Rinse well.", tags: ["clarifying", "gel"], attrs: { Texture: "Clear gel", Scent: "Light green tea" } }),
  P(103, "skincare", "serums", "Niacinamide 10% Clarity Serum", "Fewer blemishes, smaller-looking pores, a more even tone",
    "A lightweight water serum with 10% niacinamide and 1% zinc that calms blemishes, balances oil and fades post-breakout marks.",
    [[30, "ml", 1900, 55], [60, "ml", 3200, 20]],
    { best: true, days: 310, skin: ["oily", "combination", "normal"], concerns: ["blemishes", "acne", "large-pores", "uneven-tone"],
      ingredients: ["Niacinamide 10%", "Zinc PCA 1%"], flags: ["vegan", "cruelty-free", "fragrance-free"],
      use: "Apply 3–4 drops after cleansing, before moisturiser. Morning and night.", tags: ["serum", "blemish"],
      attrs: { Texture: "Water-light serum", Finish: "Matte" } }),
  P(104, "skincare", "serums", "Hyaluronic Dew Drops", "Plumping hydration that sinks in fast",
    "Three weights of hyaluronic acid with panthenol pull water into the skin for a bouncy, dewy look that lasts all day.",
    [[30, "ml", 2100, 42]],
    { isNew: true, days: 12, skin: ALL_SKIN, concerns: ["hydration", "dullness", "fine-lines"],
      ingredients: ["Hyaluronic acid (3 weights)", "Panthenol (B5)", "Aloe vera"], flags: ["vegan", "cruelty-free", "fragrance-free"],
      use: "Pat 2–3 drops onto damp skin, then seal with moisturiser.", tags: ["hydrating", "dewy"], attrs: { Texture: "Fluid gel", Finish: "Dewy" } }),
  P(105, "skincare", "serums", "Vitamin C Glow Serum", "15% vitamin C for brighter skin and fading dark spots",
    "A stable 15% vitamin C serum with ferulic acid and vitamin E that brightens dull skin and helps fade dark spots over time.",
    [[30, "ml", 2800, 30]],
    { days: 150, skin: ["normal", "combination", "dry", "oily"], concerns: ["dark-spots", "dullness", "uneven-tone"],
      ingredients: ["Vitamin C 15%", "Ferulic acid", "Vitamin E"], flags: ["vegan", "cruelty-free"],
      use: "Apply 3 drops in the morning, before sunscreen.", tags: ["brightening", "antioxidant"], attrs: { Texture: "Light serum", Finish: "Natural" } }),
  P(106, "skincare", "moisturisers", "Ceramide Barrier Cream", "Rich comfort for dry, tight or easily irritated skin",
    "A rich but non-greasy cream with three ceramides and shea butter that rebuilds the skin barrier and locks in moisture for 24 hours.",
    [[50, "ml", 2200, 48], [100, "ml", 3600, 22]],
    { best: true, days: 290, skin: ["dry", "sensitive", "normal"], concerns: ["dryness", "sensitivity", "hydration"],
      ingredients: ["Ceramides NP, AP, EOP", "Shea butter", "Squalane"], flags: ["cruelty-free", "fragrance-free", "dermatologist-tested"],
      use: "Smooth over face and neck morning and night.", tags: ["barrier", "rich"], attrs: { Texture: "Rich cream", Finish: "Satin" } }),
  P(107, "skincare", "sun-care", "Daily Shield Sunscreen SPF 50", "Invisible broad-spectrum protection, no white cast",
    "A weightless SPF 50 PA++++ fluid that disappears on every skin tone and sits perfectly under make-up.",
    [[50, "ml", 1800, 60]],
    { best: true, days: 240, skin: ALL_SKIN, concerns: ["sun-protection", "dark-spots"],
      ingredients: ["Broad-spectrum UV filters", "Niacinamide", "Vitamin E"], flags: ["cruelty-free", "fragrance-free"],
      use: "Apply generously as the last step every morning. Reapply every 2 hours outdoors.", tags: ["spf", "daily"],
      attrs: { SPF: "50", PA: "PA++++", Finish: "Invisible" } }),
  P(108, "skincare", "masks", "Kaolin Clay Detox Mask", "A 10-minute reset for congested skin",
    "Kaolin and bentonite clays with charcoal draw out oil and impurities, while aloe keeps skin soft afterwards.",
    [[75, "ml", 1650, 28]],
    { isNew: true, days: 20, skin: ["oily", "combination"], concerns: ["oiliness", "large-pores", "acne"],
      ingredients: ["Kaolin clay", "Bentonite clay", "Activated charcoal", "Aloe vera"], flags: ["vegan", "cruelty-free"],
      use: "Apply a thin layer 1–2 times a week. Leave for 10 minutes, then rinse.", tags: ["clay", "weekly"], attrs: { Texture: "Thick paste" } }),

  // ---- Haircare ---------------------------------------------------------------
  P(201, "haircare", "shampoo", "Argan Repair Shampoo", "Gentle cleansing that restores dry, damaged hair",
    "A sulfate-free shampoo with argan oil and keratin amino acids that cleans without stripping and leaves hair soft and shiny.",
    [[250, "ml", 1200, 50], [500, "ml", 2000, 24]],
    { best: true, days: 280, hair: ["wavy", "curly", "coily"], concerns: ["dryness", "damage", "breakage"],
      ingredients: ["Argan oil", "Keratin amino acids", "Aloe vera"], flags: ["cruelty-free", "sulfate-free", "paraben-free"],
      use: "Massage into wet hair and scalp, rinse. Follow with conditioner.", tags: ["repair", "sulfate-free"], attrs: { Scent: "Warm almond" } }),
  P(202, "haircare", "shampoo", "Tea Tree Scalp Shampoo", "A fresh, tingly clean for oily or flaky scalps",
    "Tea tree and peppermint oils with piroctone olamine clear flakes and excess oil, leaving the scalp cool and fresh.",
    [[250, "ml", 1100, 38]],
    { days: 180, hair: ["straight", "wavy", "curly"], concerns: ["dandruff", "oily-scalp", "itchy-scalp"],
      ingredients: ["Tea tree oil", "Peppermint oil", "Piroctone olamine"], flags: ["vegan", "cruelty-free"],
      use: "Massage into the scalp for 1 minute, then rinse. Use 2–3 times a week.", tags: ["scalp", "fresh"], attrs: { Scent: "Mint and tea tree" } }),
  P(203, "haircare", "conditioner", "Shea Curl Conditioner", "Slip, softness and defined curls without the weight",
    "A creamy conditioner with shea butter and flaxseed that detangles in seconds and helps curls and coils clump and shine.",
    [[250, "ml", 1300, 34], [500, "ml", 2200, 15]],
    { isNew: true, days: 15, hair: ["curly", "coily"], concerns: ["frizz", "dryness", "tangles"],
      ingredients: ["Shea butter", "Flaxseed extract", "Coconut oil"], flags: ["vegan", "cruelty-free", "sulfate-free"],
      use: "Apply to wet hair after shampoo, detangle with fingers, leave 3 minutes, rinse.", tags: ["curls", "detangling"], attrs: { Scent: "Coconut vanilla" } }),
  P(204, "haircare", "treatments", "Rosemary Root Scalp Oil", "A nightly scalp ritual for thicker-looking hair",
    "Rosemary, peppermint and castor oils massaged into the scalp support stronger roots and fuller-looking hair over time.",
    [[50, "ml", 1500, 44]],
    { best: true, days: 220, hair: ALL_HAIR, concerns: ["thinning", "breakage", "scalp-care"],
      ingredients: ["Rosemary oil", "Castor oil", "Peppermint oil", "Biotin"], flags: ["vegan", "cruelty-free"],
      use: "Massage a few drops into the scalp 3–4 nights a week. Wash out the next morning.", tags: ["growth", "scalp"], attrs: { Texture: "Light oil" } }),
  P(205, "haircare", "styling", "Featherlight Curl Cream", "Soft hold and bounce, never crunchy",
    "A light leave-in cream with aloe and marula oil that defines curls, fights humidity frizz and dries soft.",
    [[200, "ml", 1400, 30]],
    { days: 130, hair: ["wavy", "curly", "coily"], concerns: ["frizz", "definition"],
      ingredients: ["Aloe vera", "Marula oil", "Glycerin"], flags: ["vegan", "cruelty-free", "sulfate-free"],
      use: "Rake through wet hair in sections, scrunch, then air dry or diffuse.", tags: ["curls", "leave-in"], attrs: { Hold: "Soft", Scent: "Fresh citrus" } }),

  // ---- Body & Bath ------------------------------------------------------------
  P(301, "body-bath", "body-wash", "Coconut Cream Body Wash", "A rich, creamy lather that never leaves skin tight",
    "A gentle cream wash with coconut milk and glycerin that cleans softly and leaves skin smelling warm and sweet.",
    [[400, "ml", 950, 70]],
    { days: 200, skin: ["dry", "normal", "sensitive"], concerns: ["dryness"],
      ingredients: ["Coconut milk", "Glycerin", "Vitamin E"], flags: ["vegan", "cruelty-free", "sulfate-free"],
      use: "Lather onto wet skin in the shower and rinse.", tags: ["shower", "creamy"], attrs: { Scent: "Coconut cream" } }),
  P(302, "body-bath", "lotions", "Cocoa Butter Body Lotion", "All-day moisture with a soft, even glow",
    "A fast-absorbing lotion with cocoa butter, shea and niacinamide that softens dry skin and helps even out tone.",
    [[200, "ml", 800, 40], [400, "ml", 1250, 55]],
    { best: true, days: 300, skin: ["dry", "normal"], concerns: ["dryness", "uneven-tone", "dark-spots"],
      ingredients: ["Cocoa butter", "Shea butter", "Niacinamide"], flags: ["cruelty-free", "paraben-free"],
      use: "Smooth over clean skin after bathing, daily.", tags: ["moisturising", "glow"], attrs: { Texture: "Light lotion", Scent: "Warm cocoa" } }),
  P(303, "body-bath", "scrubs", "Brown Sugar Body Polish", "Buff away dullness for smooth, glowing skin",
    "Fine brown sugar in a blend of jojoba and sweet almond oils polishes away dry, flaky skin and leaves a soft oil veil.",
    [[250, "g", 1350, 26]],
    { isNew: true, days: 10, skin: ["dry", "normal", "combination"], concerns: ["dullness", "rough-texture"],
      ingredients: ["Brown sugar", "Jojoba oil", "Sweet almond oil"], flags: ["vegan", "cruelty-free"],
      use: "Massage onto damp skin 2–3 times a week, rinse.", tags: ["exfoliating", "scrub"], attrs: { Texture: "Fine scrub", Scent: "Caramel vanilla" } }),
  P(304, "body-bath", "hand-care", "Lavender Hand Balm", "Fast relief for dry, hard-working hands",
    "A non-greasy balm with shea butter, lavender and glycerin that soothes dry hands and cuticles in seconds.",
    [[75, "ml", 750, 60]],
    { days: 160, skin: ALL_SKIN, concerns: ["dryness"],
      ingredients: ["Shea butter", "Lavender oil", "Glycerin"], flags: ["cruelty-free"],
      use: "Massage into hands and cuticles whenever they feel dry.", tags: ["hands", "travel-size"], attrs: { Scent: "Lavender" } }),
  P(305, "body-bath", "lotions", "Whipped Shea Body Butter", "Deep nourishment for very dry skin",
    "Raw shea butter whipped with mango butter and argan oil into a cloud-soft cream for elbows, knees and very dry skin.",
    [[200, "ml", 1600, 32]],
    { days: 90, skin: ["dry", "sensitive"], concerns: ["dryness", "rough-texture"],
      ingredients: ["Shea butter", "Mango butter", "Argan oil"], flags: ["vegan", "cruelty-free", "fragrance-free"],
      use: "Warm a little between your hands and press into dry areas, especially after bathing.", tags: ["rich", "butter"], attrs: { Texture: "Whipped butter" } }),

  // ---- Fragrance --------------------------------------------------------------
  P(401, "fragrance", "eau-de-parfum", "Sandalwood Dusk Eau de Parfum", "Warm sandalwood, amber and a whisper of vanilla",
    "A soft, woody evening scent: creamy sandalwood over amber and vanilla, with a bright cardamom opening.",
    [[50, "ml", 6500, 18], [100, "ml", 9800, 10]],
    { best: true, days: 330, concerns: [], ingredients: ["Sandalwood", "Amber", "Vanilla", "Cardamom"], flags: ["vegan", "cruelty-free"],
      use: "Spray onto pulse points: wrists, neck and behind the ears.", tags: ["woody", "evening", "unisex"],
      attrs: { Family: "Woody amber", "Top notes": "Cardamom, bergamot", "Heart notes": "Sandalwood, iris", "Base notes": "Amber, vanilla", Longevity: "8+ hours" } }),
  P(402, "fragrance", "eau-de-parfum", "Neroli Bloom Eau de Parfum", "Sunny orange blossom with a clean musk finish",
    "A fresh floral for daytime: neroli and orange blossom over a soft white musk, light enough for the office.",
    [[50, "ml", 6200, 22]],
    { isNew: true, days: 8, ingredients: ["Neroli", "Orange blossom", "White musk"], flags: ["vegan", "cruelty-free"],
      use: "Spray onto pulse points.", tags: ["floral", "citrus", "daytime"],
      attrs: { Family: "Citrus floral", "Top notes": "Neroli, mandarin", "Heart notes": "Orange blossom, jasmine", "Base notes": "White musk", Longevity: "6 hours" } }),
  P(403, "fragrance", "body-mists", "Vanilla Fig Body Mist", "A light, sweet layer of scent for every day",
    "A refreshing body mist with ripe fig and soft vanilla, with aloe so it never dries the skin.",
    [[200, "ml", 1800, 45]],
    { days: 140, ingredients: ["Fig", "Vanilla", "Aloe vera"], flags: ["vegan", "cruelty-free"],
      use: "Mist over body and hair after showering. Reapply any time.", tags: ["sweet", "everyday"],
      attrs: { Family: "Gourmand", Longevity: "2–3 hours" } }),
  P(404, "fragrance", "home-scents", "Cedar & Sage Reed Diffuser", "Calm, green scent for a whole room",
    "Cedarwood and clary sage in a rattan-reed diffuser that scents a room gently for up to 10 weeks.",
    [[100, "ml", 2900, 20]],
    { days: 110, ingredients: ["Cedarwood", "Clary sage", "Bergamot"], flags: ["vegan", "cruelty-free"],
      use: "Place the reeds in the bottle and flip them once a week.", tags: ["home", "calming"],
      attrs: { Family: "Green woody", Lasts: "Up to 10 weeks" } }),

  // ---- Men's Grooming ---------------------------------------------------------
  P(501, "mens-grooming", "shaving", "Smooth Glide Shave Cream", "A close shave without the burn",
    "A cushioning shave cream with aloe and menthol that helps the razor glide and calms skin afterwards.",
    [[150, "ml", 1100, 40]],
    { days: 190, skin: ["normal", "sensitive", "dry"], concerns: ["razor-burn", "sensitivity"],
      ingredients: ["Aloe vera", "Menthol", "Glycerin"], flags: ["cruelty-free"],
      use: "Work into a lather on wet skin, shave with the grain, rinse with cool water.", tags: ["shave", "cooling"], attrs: { Scent: "Cool mint" } }),
  P(502, "mens-grooming", "beard-care", "Cedarwood Beard Oil", "Softer beard, no itch, a subtle woody scent",
    "Jojoba, argan and cedarwood oils soften coarse beard hair and soothe the skin underneath.",
    [[30, "ml", 1350, 46]],
    { best: true, days: 270, concerns: ["beard-itch", "dryness"],
      ingredients: ["Jojoba oil", "Argan oil", "Cedarwood oil"], flags: ["vegan", "cruelty-free"],
      use: "Rub 3–4 drops between your palms and work through the beard down to the skin.", tags: ["beard", "woody"], attrs: { Scent: "Cedarwood" } }),
  P(503, "mens-grooming", "face-care", "Charcoal Face Wash for Men", "Deep clean for oily, breakout-prone skin",
    "A foaming wash with activated charcoal and salicylic acid that clears oil and sweat after the gym or a long day.",
    [[150, "ml", 1050, 50]],
    { days: 170, skin: ["oily", "combination"], concerns: ["acne", "oiliness"],
      ingredients: ["Activated charcoal", "Salicylic acid", "Tea tree oil"], flags: ["cruelty-free"],
      use: "Lather on wet skin morning and night, rinse well.", tags: ["face-wash", "deep-clean"], attrs: { Texture: "Foaming gel" } }),
  P(504, "mens-grooming", "face-care", "Matte Hydrating Moisturiser for Men", "Hydration with zero shine",
    "A fast-absorbing gel-cream with niacinamide and hyaluronic acid that hydrates and keeps shine down all day.",
    [[75, "ml", 1700, 34]],
    { isNew: true, days: 18, skin: ["oily", "combination", "normal"], concerns: ["oiliness", "hydration"],
      ingredients: ["Niacinamide", "Hyaluronic acid", "Green tea extract"], flags: ["vegan", "cruelty-free", "fragrance-free"],
      use: "Apply after washing your face, morning and night.", tags: ["moisturiser", "matte"], attrs: { Texture: "Gel-cream", Finish: "Matte" } }),
];

// -----------------------------------------------------------------------------
// Reviews (userId = MySQL users.id: 2 Wanjiru, combination skin; 3 Aisha, dry skin)
// -----------------------------------------------------------------------------
const R = (code, userId, userName, skinType, rating, title, comment, iso) => ({
  productId: id(code), userId: int(userId), userName, skinType, rating: int(rating), title, comment,
  verifiedPurchase: false, createdAt: day(iso),
});
const reviews = [
  R(103, 2, "Wanjiru K.", "combination", 5, "My breakouts calmed down", "Two weeks in and my chin is so much clearer. No stickiness at all.", "2026-09-12T18:00:00Z"),
  R(107, 2, "Wanjiru K.", "combination", 5, "Finally, no white cast", "Disappears on my skin and doesn't pill under make-up.", "2026-10-02T09:30:00Z"),
  R(201, 2, "Wanjiru K.", "combination", 4, "Soft curls", "Lovely and gentle. I wish the big bottle came with a pump.", "2026-08-20T20:10:00Z"),
  R(106, 3, "Aisha O.", "dry", 5, "Saved my winter skin", "My cheeks used to flake every evening. Not any more.", "2026-07-15T21:00:00Z"),
  R(302, 3, "Aisha O.", "dry", 5, "Smells like a hug", "Sinks in fast and my legs stay soft all day.", "2026-08-03T19:45:00Z"),
  R(401, 3, "Aisha O.", "dry", 4, "Gorgeous evening scent", "Warm and soft, lasts the whole night. Pricey but worth it.", "2026-09-20T22:00:00Z"),
  R(204, 3, "Aisha O.", "dry", 5, "Edges are coming back", "Using it 4 nights a week and I can see the difference.", "2026-09-25T21:30:00Z"),
];

// -----------------------------------------------------------------------------
// Clickstream: a few browsing sessions for the demo customers (no purchases yet)
// -----------------------------------------------------------------------------
const PAGE = Object.fromEntries(products.map((p) => [p._id.toHexString(), `/products/${p.slug}`]));
const CAT = Object.fromEntries(products.map((p) => [p._id.toHexString(), p.category]));
const ev = (userId, sessionId, type, device, iso, extra = {}) => ({
  userId: int(userId), sessionId, type, device, timestamp: day(iso),
  productId: null, category: null, query: null, orderId: null, page: "/", ...extra,
});
const onProduct = (code) => {
  const pid = id(code);
  return { productId: pid, category: CAT[pid.toHexString()], page: PAGE[pid.toHexString()] };
};
const clickstream = [
  ev(2, "sess-wanjiru-20261020", "SEARCH", "MOBILE", "2026-10-20T19:40:00Z", { query: "niacinamide", page: "/search" }),
  ev(2, "sess-wanjiru-20261020", "VIEW", "MOBILE", "2026-10-20T19:41:10Z", onProduct(103)),
  ev(2, "sess-wanjiru-20261020", "VIEW", "MOBILE", "2026-10-20T19:44:00Z", onProduct(105)),
  ev(2, "sess-wanjiru-20261020", "WISHLIST", "MOBILE", "2026-10-20T19:44:40Z", onProduct(105)),
  ev(2, "sess-wanjiru-20261117", "VIEW", "DESKTOP", "2026-11-17T20:05:00Z", onProduct(204)),
  ev(2, "sess-wanjiru-20261117", "WISHLIST", "DESKTOP", "2026-11-17T20:06:00Z", onProduct(204)),
  ev(2, "sess-wanjiru-20261117", "VIEW", "DESKTOP", "2026-11-17T20:08:00Z", onProduct(203)),
  ev(3, "sess-aisha-20260928", "VIEW", "MOBILE", "2026-09-28T20:50:00Z", { category: "body-bath", page: "/shop/body-bath" }),
  ev(3, "sess-aisha-20260928", "VIEW", "MOBILE", "2026-09-28T20:51:00Z", onProduct(302)),
  ev(3, "sess-aisha-20260928", "ADD_TO_CART", "MOBILE", "2026-09-28T20:52:30Z", onProduct(302)),
  ev(3, "sess-aisha-20260928", "VIEW", "MOBILE", "2026-09-28T20:57:00Z", onProduct(401)),
  ev(3, "sess-aisha-20260928", "WISHLIST", "MOBILE", "2026-09-28T20:58:10Z", onProduct(401)),
];

// -----------------------------------------------------------------------------
// Write everything
// -----------------------------------------------------------------------------
print(`\nSeeding MongoDB database "${dbName}"\n`);
for (const [name, docs] of [
  ["categories", categories],
  ["products", products],
  ["reviews", reviews],
  ["clickstream_events", clickstream],
]) {
  target.getCollection(name).deleteMany({});
  const res = target.getCollection(name).insertMany(docs);
  print(`  ✓ ${name.padEnd(20)} ${Object.keys(res.insertedIds).length} documents`);
}

// Keep each product's ratings summary in sync with its reviews
const summaries = target.reviews.aggregate([
  { $group: { _id: "$productId", average: { $avg: "$rating" }, count: { $sum: 1 } } },
]).toArray();
for (const s of summaries) {
  target.products.updateOne(
    { _id: s._id },
    { $set: { ratings: { average: Math.round(s.average * 10) / 10, count: NumberInt(s.count) } } },
  );
}
print(`  ✓ ratings summary updated on ${summaries.length} products\n`);
