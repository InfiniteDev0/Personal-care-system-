"""
Bundles Dewlane for handing in. Writes into submission/ (git-ignored):

    Dewlane-Source.zip                  every file git would publish, plus photos and trained models
    Dewlane-eProject-Report.docx/.pdf   from docs/report (build it first with pnpm docs:report)

    pnpm bundle          (or: ml\\.venv\\Scripts\\python scripts\\bundle.py)

The zip never holds node_modules, .venv, .env or build output: it starts from what git tracks. It adds
what git leaves out on purpose but a fresh copy needs: the product photos (apps/api/uploads) and the
trained models (ml/models/*.pkl). If you added photos, run `pnpm db:export` before this, so the
database export in database/export lists them too.
"""
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "submission"


def files_to_ship() -> list[Path]:
    names = subprocess.run(["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
                           cwd=ROOT, capture_output=True, check=True).stdout.decode("utf-8").split("\0")
    chosen = {ROOT / n for n in names if n}
    for folder in ("apps/api/uploads", "ml/models"):
        if (ROOT / folder).exists():
            chosen.update(p for p in (ROOT / folder).rglob("*"))
    return sorted(p for p in chosen if p.is_file() and p.name != ".env" and p.relative_to(ROOT).parts[0] != "submission")


def main() -> None:
    OUT.mkdir(exist_ok=True)
    ship = files_to_ship()
    zip_path = OUT / "Dewlane-Source.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for p in ship:
            z.write(p, "Dewlane/" + p.relative_to(ROOT).as_posix())
    print(f"{zip_path.relative_to(ROOT)}: {len(ship)} files, {zip_path.stat().st_size / 1e6:.1f} MB")
    for report in sorted((ROOT / "docs/report").glob("Dewlane-eProject-Report.*")):
        if report.suffix in (".docx", ".pdf"):
            (OUT / report.name).write_bytes(report.read_bytes())
            print(f"{(OUT / report.name).relative_to(ROOT)}")
    photos = ROOT / "apps/api/uploads/products"
    print(f"Product photos in the zip: {sum(1 for _ in photos.glob('*')) if photos.exists() else 0}")


if __name__ == "__main__":
    main()
