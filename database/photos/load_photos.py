"""
Loads product photos in bulk, instead of one product at a time on the admin page.

    1. Put photos in database/photos/inbox/, named after the product's slug:
           oat-milk-gentle-cleanser.jpg      the cover
           oat-milk-gentle-cleanser-2.jpg    more photos: -2, -3 ... (up to 8 in all)
       See every expected name with:   pnpm photos:load --names
    2. Run:   pnpm photos:load

Each photo is opened to make sure it really is a picture, shrunk to at most 1600 px on the long
side, saved as WebP in apps/api/uploads/products/ (git-ignored, served at /photos/products/...) and
set on the product in MongoDB, replacing the photos it had. Products with no file are left alone,
so you can do a few at a time. Works whether the API is running or not.
"""
import argparse
import re
import sys
import uuid
from pathlib import Path

from PIL import Image, UnidentifiedImageError

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ml"))
from src.data_loader import _mongo  # noqa: E402  (reads .env for the database address)

INBOX = Path(__file__).resolve().parent / "inbox"
SAVED = ROOT / "apps/api/uploads/products"
URL = "/photos/products/"
KINDS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_PHOTOS = 8


def order(path: Path) -> tuple[str, int]:
    """'serum-3.jpg' -> ('serum', 3); 'serum.jpg' -> ('serum', 1)."""
    m = re.fullmatch(r"(.+?)-(\d)", path.stem.lower())
    return (m[1], int(m[2])) if m else (path.stem.lower(), 1)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--names", action="store_true", help="list the file name each product expects")
    args = parser.parse_args()

    db = _mongo()
    products = {p["slug"]: p for p in db.products.find({}, {"slug": 1, "name": 1, "category": 1, "images": 1}).sort("category", 1)}
    if args.names:
        for slug, p in products.items():
            have = f"  ({len(p.get('images') or [])} photos now)" if p.get("images") else ""
            print(f"{p['category']:14} {slug}.jpg{have}")
        return

    INBOX.mkdir(exist_ok=True)
    files = sorted((f for f in INBOX.iterdir() if f.suffix.lower() in KINDS), key=order)
    if not files:
        sys.exit(f"No photos in {INBOX}. Name them after the products (see: pnpm photos:load --names) and run again.")

    by_product: dict[str, list[Path]] = {}
    for f in files:
        slug, _ = order(f)
        if slug not in products:
            print(f"  skip  {f.name}: no product with the slug '{slug}'")
            continue
        by_product.setdefault(slug, []).append(f)

    SAVED.mkdir(parents=True, exist_ok=True)
    for slug, photos in by_product.items():
        p = products[slug]
        urls = []
        for f in photos[:MAX_PHOTOS]:
            try:
                with Image.open(f) as im:
                    im = im.convert("RGB")
                    im.thumbnail((1600, 1600))
                    name = f"{p['_id']}-{uuid.uuid4().hex[:8]}.webp"
                    im.save(SAVED / name, "WEBP", quality=85)
                    urls.append(URL + name)
            except (UnidentifiedImageError, OSError) as e:
                print(f"  skip  {f.name}: not a readable picture ({e})")
        if not urls:
            continue
        for old in p.get("images") or []:                      # the photos it replaces
            if old.startswith(URL):
                (SAVED / old[len(URL):]).unlink(missing_ok=True)
        db.products.update_one({"_id": p["_id"]}, {"$set": {"images": urls}})
        print(f"  ok    {p['name']}: {len(urls)} photo{'s' if len(urls) > 1 else ''}")

    missing = [p["name"] for s, p in products.items() if s not in by_product and not p.get("images")]
    print(f"\nDone. {len(by_product)} products updated." + (f" Still without photos: {len(missing)}." if missing else " Every product has a photo."))


if __name__ == "__main__":
    main()
