"""
A photocopy of both Dewlane databases for the submission:   pnpm db:export

  mysql/dewlane-schema.sql         every table, key and constraint (mysqldump --no-data)
  mysql/dewlane-data.sql           every row (users carry BCrypt hashes only)
  mongodb/schemas.json             each collection's $jsonSchema validator and indexes, read from the live database
  mongodb/<collection>.jsonl(.gz)  every document as MongoDB Extended JSON, one per line (big files are gzipped)

Restore with database/export/restore.ps1 (see README.md next to this file).
Refuses any database not called "dewlane" (the same guard as the data generator).
"""
import gzip
import json
import os
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from bson import json_util
from bson.json_util import CANONICAL_JSON_OPTIONS

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "ml"))
from data_generation.config import DATABASE_NAME  # noqa: E402
from data_generation.db import mongo  # noqa: E402  (also loads the root .env)

GZIP_OVER = 5 * 1024 * 1024  # gzip a collection file bigger than 5 MB


def find_mysqldump() -> str:
    for base in sorted(Path(os.environ.get("ProgramFiles", r"C:\Program Files"), "MySQL").glob("MySQL Server */bin"), reverse=True):
        exe = base / "mysqldump.exe"
        if exe.exists():
            return str(exe)
    sys.exit("mysqldump.exe not found. Is MySQL Server installed?")


def dump_mysql() -> None:
    db = os.getenv("MYSQL_DATABASE", DATABASE_NAME)
    if db != DATABASE_NAME:
        sys.exit(f"Refusing to export MySQL database '{db}': only '{DATABASE_NAME}' is allowed.")
    out = HERE / "mysql"
    out.mkdir(exist_ok=True)
    base = [find_mysqldump(), f"--user={os.environ['MYSQL_USER']}", f"--host={os.getenv('MYSQL_HOST', 'localhost')}",
            f"--port={os.getenv('MYSQL_PORT', '3306')}", "--protocol=TCP", "--default-character-set=utf8mb4",
            "--single-transaction", "--no-tablespaces", "--skip-dump-date", "--set-gtid-purged=OFF"]
    env = {**os.environ, "MYSQL_PWD": os.environ["MYSQL_PASSWORD"]}  # never on the command line
    jobs = {
        "dewlane-schema.sql": base + ["--no-data", db],
        "dewlane-data.sql": base + ["--no-create-info", "--skip-triggers", db],
    }
    for name, cmd in jobs.items():
        result = subprocess.run(cmd, env=env, capture_output=True)
        if result.returncode != 0:
            sys.exit(f"mysqldump failed for {name}: {result.stderr.decode(errors='replace')}")
        (out / name).write_bytes(result.stdout.replace(b"\r\n", b"\n"))
        print(f"  mysql/{name:30} {len(result.stdout) / 1024:8.0f} KB")


def dump_mongo() -> None:
    out = HERE / "mongodb"
    out.mkdir(exist_ok=True)
    db = mongo()  # refuses anything but "dewlane"
    schemas = {}
    for name in sorted(db.list_collection_names()):
        info = db.command("listCollections", filter={"name": name})["cursor"]["firstBatch"][0]
        schemas[name] = {"options": info.get("options", {}),
                         "indexes": [ix for ix in db[name].list_indexes() if ix["name"] != "_id_"]}
        lines = [json_util.dumps(doc, json_options=CANONICAL_JSON_OPTIONS) for doc in db[name].find().sort("_id", 1)]
        data = ("\n".join(lines) + "\n").encode("utf-8")
        for old in out.glob(f"{name}.jsonl*"):
            old.unlink()
        if len(data) > GZIP_OVER:
            path = out / f"{name}.jsonl.gz"
            path.write_bytes(gzip.compress(data, mtime=0))
        else:
            path = out / f"{name}.jsonl"
            path.write_bytes(data)
        print(f"  mongodb/{path.name:28} {path.stat().st_size / 1024:8.0f} KB  ({len(lines)} documents)")
    (out / "schemas.json").write_text(json_util.dumps(schemas, indent=2, json_options=CANONICAL_JSON_OPTIONS) + "\n", encoding="utf-8")
    print("  mongodb/schemas.json                 validators + indexes")


if __name__ == "__main__":
    print(f"Exporting the dewlane databases ({datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC)")
    dump_mysql()
    dump_mongo()
    (HERE / "EXPORTED_AT.txt").write_text(json.dumps({"exported_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}) + "\n")
    print("Done. Restore with: pnpm db:restore")
