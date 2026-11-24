// Draws every ```mermaid block in docs/diagrams/*.md as a PNG (2x) for the printed report.
//   pnpm docs:diagrams        -> docs/diagrams/img/<file>-<n>.png
// Uses Microsoft Edge (or Chrome) through puppeteer-core, so no browser is downloaded.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = path.join(ROOT, "docs/diagrams");
const OUT = path.join(SRC, "img");

const browsers = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const executablePath = browsers.find((b) => fs.existsSync(b));
if (!executablePath) throw new Error("Microsoft Edge or Google Chrome is needed to draw the diagrams.");

const mermaidJs = fs.readFileSync(require.resolve("mermaid/dist/mermaid.min.js"), "utf8");
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1000, deviceScaleFactor: 2 });
await page.setContent(`<html><body style="margin:0;background:#fff"><div id="c"></div></body></html>`);
await page.addScriptTag({ content: mermaidJs });
await page.evaluate(() => mermaid.initialize({
  startOnLoad: false, theme: "neutral", securityLevel: "strict",
  fontFamily: "Arial, Helvetica, sans-serif",
  flowchart: { htmlLabels: true, curve: "basis", useMaxWidth: false },
  sequence: { useMaxWidth: false }, er: { useMaxWidth: false },
}));

/** An ER diagram with each entity cut down to its primary key: readable on a printed page (the report adds a data dictionary). */
const overview = (code) => code.replace(/^[ \t]*(\w+)[ \t]*\{[ \t]*\n([^}]*)\}/gm, (_, name, body) => {
  const lines = body.split("\n").map((l) => l.trim()).filter(Boolean);
  const keep = lines.filter((l) => /\bPK\b/.test(l));
  return `${name} {\n        ${(keep.length ? keep : lines.slice(0, 1)).map((l) => l.replace(/\s+"[^"]*"$/, "")).join("\n        ")}\n    }`;
});

let failed = 0;
for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith(".md")).sort()) {
  const md = fs.readFileSync(path.join(SRC, file), "utf8").replace(/\r\n/g, "\n");
  const blocks = [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)].flatMap((m, i) => {
    const one = [[`${path.basename(file, ".md")}-${i + 1}.png`, m[1]]];
    if (/^\s*erDiagram/.test(m[1])) one.push([`${path.basename(file, ".md")}-${i + 1}-overview.png`, overview(m[1]).replace(/erDiagram\n/, "erDiagram\n    direction LR\n")]);
    return one;
  });
  for (let i = 0; i < blocks.length; i++) {
    const [name, src] = blocks[i];
    const res = await page.evaluate(async (id, code) => {
      try {
        const { svg } = await mermaid.render(id, code);
        document.getElementById("c").innerHTML = `<div id="w" style="display:inline-block;padding:16px;background:#fff">${svg}</div>`;
        document.querySelector("#w svg").style.maxWidth = "none";
        return "ok";
      } catch (e) { return String(e.message || e); }
    }, `d${i}${Date.now()}`, src);
    if (res !== "ok") { console.log(`FAIL ${name}: ${res.split("\n")[0]}`); failed++; continue; }
    await (await page.$("#w")).screenshot({ path: path.join(OUT, name) });
    console.log(`  docs/diagrams/img/${name}`);
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
