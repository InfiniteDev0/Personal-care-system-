// =============================================================================
//  Loads the MongoDB export (database/export/mongodb/*.jsonl, *.jsonl.gz) into "dewlane".
//  Run AFTER database/mongodb/init.js (which creates the collections, validators and indexes).
//  restore.ps1 runs both for you.
//
//    mongosh --quiet --file database/export/restore-mongo.js
// =============================================================================
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const dbName = process.env.MONGODB_DATABASE || "dewlane";
if (dbName !== "dewlane") throw new Error(`Refusing to restore into "${dbName}". Only the dewlane database is allowed.`);
const target = db.getSiblingDB(dbName);
const dir = path.join(__dirname, "mongodb");

for (const file of fs.readdirSync(dir).filter((f) => /\.jsonl(\.gz)?$/.test(f)).sort()) {
  const name = file.replace(/\.jsonl(\.gz)?$/, "");
  let text = fs.readFileSync(path.join(dir, file));
  if (file.endsWith(".gz")) text = zlib.gunzipSync(text);
  const docs = text.toString("utf8").split("\n").filter((l) => l.trim()).map((l) => EJSON.parse(l));
  const coll = target.getCollection(name);
  coll.deleteMany({});
  for (let i = 0; i < docs.length; i += 5000) coll.insertMany(docs.slice(i, i + 5000), { ordered: false });
  print(`  ${name.padEnd(20)} ${coll.countDocuments()} documents`);
}
print("MongoDB restored.");
