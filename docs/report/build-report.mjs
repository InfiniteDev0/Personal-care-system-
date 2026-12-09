// Builds the eProject report (Word) from the project's Markdown documents + the report-only chapters below.
//   pnpm docs:report   -> docs/report/Dewlane-eProject-Report.docx (+ .pdf, via finish.ps1 and Microsoft Word)
// The guides, diagrams, rationale and test cases are read from docs/ every time, so the report never drifts
// from the documentation. Diagrams come from docs/diagrams/img (pnpm docs:diagrams).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, NumberFormat,
  Packer, PageBreak, PageNumber, PageOrientation, Paragraph, ShadingType, Table, TableCell, TableOfContents,
  TableRow, TabStopType, TextRun, WidthType,
} from "docx";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUT = path.join(ROOT, "docs/report/Dewlane-eProject-Report.docx");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/\r\n/g, "\n");

// ---------------------------------------------------------------- page geometry (A4, DXA: 1440 = 1 inch)
const A4 = { w: 11906, h: 16838 };
const PORTRAIT = { size: { width: A4.w, height: A4.h }, margin: { top: 1440, bottom: 1300, left: 1800, right: 1300, header: 600, footer: 600 } };
const LANDSCAPE = { size: { width: A4.w, height: A4.h, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1600, bottom: 1100, left: 1300, right: 1300, header: 600, footer: 500 } };
const textWidth = (geo) => (geo === LANDSCAPE ? A4.h - 2600 : A4.w - 3100); // DXA
const DPI = 96;
const dxaToPx = (d) => Math.floor((d / 1440) * DPI);

// ---------------------------------------------------------------- look
const FONT = "Calibri", HEAD = "Cambria", MONO = "Consolas";
const INK = "1F2421", SAGE = "2F4A3A", STONE = "6F756E", RULE = "C9D3CC", HEAD_FILL = "E4ECE6", CODE_FILL = "F4F2EE";

let figure = 0;
let listInstance = 0;
let geo = PORTRAIT; // the geometry of the section being written (images size themselves to it)

// ---------------------------------------------------------------- inline Markdown -> runs
const EMOJI = { "🔓": "open", "🔑": "login", "👑": "admin" };
function runs(text, base = {}) {
  text = text.replace(/[🔓🔑👑]/gu, (e) => EMOJI[e]).replace(/<br\s*\/?>/g, " ").replace(/&apos;/g, "'");
  const out = [];
  const re = /(\*\*(.+?)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))|((?<![\w*])\*(?!\s)([^*]+?)\*(?![\w*]))|((?<![A-Za-z0-9_])_(?!\s)([^_]+?)_(?![A-Za-z0-9_]))/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    if (m[1]) out.push(...runs(m[2], { ...base, bold: true }));
    else if (m[3]) out.push(new TextRun({ text: m[4], ...base, font: MONO, size: Math.round((base.size ?? 22) * 0.9), color: base.color ?? "3A4A40" }));
    else if (m[5]) out.push(...runs(m[6], base));
    else if (m[8]) out.push(...runs(m[9], { ...base, italics: true }));
    else if (m[10]) out.push(...runs(m[11], { ...base, italics: true }));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
}

// ---------------------------------------------------------------- building blocks
const P = (text, opts = {}) => new Paragraph({ children: typeof text === "string" ? runs(text, opts.run) : text, spacing: { after: 120, line: 276 }, ...opts.para });
const H = (level, text, opts = {}) => new Paragraph({
  heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4][level],
  children: runs(text.replace(/`/g, "")), pageBreakBefore: !!opts.newPage,
});
const caption = (text) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 60, after: 240 },
  children: [new TextRun({ text: `Figure ${++figure}: `, bold: true, size: 18, color: STONE }), ...runs(text, { size: 18, color: STONE, italics: true })],
});
const spacer = (after = 200) => new Paragraph({ spacing: { after }, children: [] });

function pngSize(buf) { return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }
function image(file, captionText, { maxHeightIn } = {}) {
  const buf = fs.readFileSync(file);
  const { w, h } = pngSize(buf);
  const maxW = dxaToPx(textWidth(geo));
  const maxH = Math.round((maxHeightIn ?? (geo === LANDSCAPE ? 4.9 : 8.0)) * DPI);
  const scale = Math.min(maxW / w, maxH / h, 1);
  const out = [new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120, after: 40 }, keepNext: true,
    children: [new ImageRun({ type: "png", data: buf, transformation: { width: Math.round(w * scale), height: Math.round(h * scale) },
      altText: { title: captionText ?? path.basename(file), description: captionText ?? path.basename(file), name: path.basename(file) } })],
  })];
  if (captionText) out.push(caption(captionText));
  return out;
}

function table(rows, { header = true, widths, fontSize = 18 } = {}) {
  const total = textWidth(geo);
  const cols = Math.max(...rows.map((r) => r.length));
  rows = rows.map((r) => [...r, ...Array(cols - r.length).fill("")]);
  if (!widths) {
    const len = Array.from({ length: cols }, (_, c) => Math.max(...rows.map((r) => r[c].replace(/[`*]/g, "").length)));
    const weight = len.map((l) => Math.min(Math.max(l, 4), 60) ** 0.85);
    const sum = weight.reduce((a, b) => a + b, 0);
    widths = weight.map((x) => Math.max(800, Math.round((x / sum) * total)));
  }
  const scale = total / widths.reduce((a, b) => a + b, 0);
  widths = widths.map((x) => Math.floor(x * scale));
  widths[widths.length - 1] += total - widths.reduce((a, b) => a + b, 0);
  const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  return new Table({
    width: { size: total, type: WidthType.DXA }, columnWidths: widths,
    borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border },
    rows: rows.map((r, i) => new TableRow({
      tableHeader: header && i === 0, cantSplit: true,
      children: r.map((cell, c) => new TableCell({
        width: { size: widths[c], type: WidthType.DXA },
        shading: header && i === 0 ? { fill: HEAD_FILL, type: ShadingType.CLEAR, color: "auto" } : undefined,
        margins: { top: 50, bottom: 50, left: 90, right: 90 },
        children: [new Paragraph({ spacing: { after: 0, line: 252 }, children: runs(cell, { size: fontSize, bold: header && i === 0 ? true : undefined }) })],
      })),
    })),
  });
}

const code = (lines) => lines.map((l, i) => new Paragraph({
  spacing: { after: 0, before: i === 0 ? 80 : 0, line: 240 }, shading: { fill: CODE_FILL, type: ShadingType.CLEAR, color: "auto" },
  indent: { left: 120, right: 120 }, keepLines: true, keepNext: i < lines.length - 1,
  children: [new TextRun({ text: l.length ? l : " ", font: MONO, size: 16, color: "2B2B2B" })],
})).concat(spacer(120));

const bullet = (text, level = 0) => new Paragraph({ numbering: { reference: "bullets", level }, spacing: { after: 60, line: 264 }, children: runs(text) });
const numbered = (text, level, instance) => new Paragraph({ numbering: { reference: "ordered", level, instance }, spacing: { after: 60, line: 264 }, children: runs(text) });

// ---------------------------------------------------------------- Markdown document -> blocks
/**
 * dropTitle: skip the file's "# Title" (the report supplies the chapter heading).
 * shift: added to the Markdown heading level ("##" = level 2 + shift).
 * diagrams: "er-diagram" -> ```mermaid blocks become docs/diagrams/img/er-diagram-<n>.png
 */
const FIRST_CAPTION = { "use-case": "Use case diagram: guests, customers, the administrator and the system actors", architecture: "Three-tier architecture and who talks to whom" };

/** Every entity of a Mermaid erDiagram as a "Column | Type | Key | Notes" table (the data dictionary). */
function dataDictionary(er) {
  const out = [new Paragraph({ spacing: { before: 120, after: 120 }, keepNext: true, children: runs("**Data dictionary.** Every column of every entity, from the same diagram source:") })];
  for (const m of er.matchAll(/^[ \t]*(\w+)[ \t]*\{[ \t]*\n([^}]*)\}/gm)) {
    const rows = [["Column", "Type", "Key", "Notes"]];
    for (const l of m[2].split("\n").map((x) => x.trim()).filter(Boolean)) {
      const a = l.match(/^(\S+)\s+(\S+)(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"([^"]*)")?$/);
      if (a) rows.push([`\`${a[2]}\``, a[1], a[3] ?? "", a[4] ?? ""]);
    }
    out.push(new Paragraph({ spacing: { before: 160, after: 60 }, keepNext: true, children: runs(`\`${m[1]}\``, { bold: true }) }));
    out.push(table(rows, { widths: [2600, 1500, 900, 4100], fontSize: 17 }));
  }
  out.push(spacer(120));
  return out;
}

function markdown(md, { baseDir = "docs", shift = 0, diagrams, dropTitle = true, skipHeadings = [], chapter } = {}) {
  const lines = md.split("\n");
  const out = [];
  let para = [], list = null, mermaidN = 0, lastHeading = "", n1 = 0, n2 = 0;
  const flushPara = () => { if (para.length) out.push(P(para.join(" "))); para = []; };
  const flushList = () => { list = null; };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i], line = raw.trim();
    // fenced code (possibly indented inside a list)
    if (line.startsWith("```")) {
      flushPara();
      const lang = line.slice(3).trim(), indent = raw.indexOf("```");
      const body = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) body.push(lines[i].slice(Math.min(indent, lines[i].search(/\S|$/))));
      if (lang === "mermaid" && diagrams) {
        mermaidN++;
        const img = (suffix) => path.join(ROOT, "docs/diagrams/img", `${diagrams}-${mermaidN}${suffix}.png`);
        if (/^\s*erDiagram/.test(body.join("\n")) && fs.existsSync(img("-overview"))) {
          // Too many columns to read on paper: a key-only overview, then every entity as a table
          out.push(...image(img("-overview"), `${lastHeading || diagrams}: entities and relationships`, { maxHeightIn: 8.6 }));
          out.push(...dataDictionary(body.join("\n")));
        } else out.push(...image(img(""), lastHeading || FIRST_CAPTION[diagrams] || diagrams));
      } else out.push(...code(body));
      continue;
    }
    if (!line) { flushPara(); if (!/^\s*([-*]|\d+\.)\s/.test(lines[i + 1] ?? "") && !/^\s{2,}\S/.test(lines[i + 1] ?? "")) flushList(); continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara(); flushList();
      if (h[1].length === 1 && dropTitle) continue;
      if (skipHeadings.some((s) => h[2].startsWith(s))) continue;
      let text = h[2];
      if (chapter) {                                   // "## 3. Testing" in chapter 9 -> "9.3 Testing"
        const bare = text.replace(/^\d+(\.\d+)*\.?\s+/, "");
        if (h[1].length === 2) { n1++; n2 = 0; text = `${chapter}.${n1} ${bare}`; }
        else if (h[1].length === 3 && n1 && h[1].length + shift <= 3) { n2++; text = `${chapter}.${n1}.${n2} ${bare}`; }
        else text = bare;
      }
      lastHeading = text.replace(/[`*]/g, "");
      out.push(H(Math.min(4, h[1].length + shift), text));
      continue;
    }
    if (/^---+$/.test(line)) { flushPara(); continue; }
    if (line.startsWith("|")) {
      flushPara();
      const rows = [];
      for (; i < lines.length && lines[i].trim().startsWith("|"); i++) {
        const r = lines[i].trim().replace(/\\\|/g, "\u0001");
        if (/^\|[\s:|-]+\|$/.test(r)) continue;
        rows.push(r.slice(1, -1).split("|").map((c) => c.trim().replace(/\u0001/g, "|")));
      }
      i--;
      out.push(table(rows), spacer(120));
      continue;
    }
    const img = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (img) { flushPara(); out.push(...image(path.join(ROOT, baseDir, img[2]), img[1])); continue; }
    if (line.startsWith(">")) {
      flushPara();
      const q = [];
      for (; i < lines.length && lines[i].trim().startsWith(">"); i++) q.push(lines[i].trim().replace(/^>\s?/, ""));
      i--;
      out.push(new Paragraph({ children: runs(q.join(" "), { italics: true, color: "3A4A40" }), indent: { left: 360 },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: "8FAF9A", space: 8 } }, spacing: { after: 160 } }));
      continue;
    }
    const li = raw.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    if (li) {
      flushPara();
      const level = Math.min(2, Math.floor(li[1].length / 2));
      const ordered = /\d/.test(li[2]);
      if (ordered && (!list || !list.ordered || level === 0 && list.level !== 0 && !list.ordered)) list = { ordered: true, instance: ++listInstance, level };
      if (!ordered && !list) list = { ordered: false, level };
      let text = li[3];
      while (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1]) && !/^\s*([-*]|\d+\.)\s/.test(lines[i + 1]) && !lines[i + 1].trim().startsWith("```") && !lines[i + 1].trim().startsWith("|")) text += " " + lines[++i].trim();
      out.push(ordered ? numbered(text, level, list.instance) : bullet(text, level));
      continue;
    }
    if (list && /^\s{2,}/.test(raw)) { out.push(P(line, { para: { indent: { left: 720 } } })); continue; }
    flushList();
    para.push(line);
  }
  flushPara();
  return out;
}
const section = (md, start, end) => { const a = md.indexOf(start); const b = end ? md.indexOf(end, a + start.length) : -1; return md.slice(a, b === -1 ? undefined : b); };

// ---------------------------------------------------------------- report-only content
const STUDENT = "Abdimalik Mohammed", FACULTY = "Kenneth Mathiu";
const line = (label, value) => new Paragraph({
  spacing: { after: 140 }, tabStops: [{ type: TabStopType.LEFT, position: 2700 }],
  children: [new TextRun({ text: label, color: STONE, size: 22 }), new TextRun({ text: "\t" }), new TextRun({ text: value, size: 22, bold: value !== "________________________" })],
});

function cover() {
  return [
    spacer(600),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [new TextRun({ text: "APTECH COMPUTER EDUCATION", font: HEAD, size: 24, color: STONE, characterSpacing: 40 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new TextRun({ text: "eProject Report · Semester 4", size: 22, color: STONE })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: "Personal Care eCommerce System", font: HEAD, size: 52, bold: true, color: SAGE })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 700 }, children: [new TextRun({ text: "E-Commerce Intelligent Analytics & Personalization Suite", font: HEAD, size: 28, italics: true, color: INK })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: "D E W L A N E", font: HEAD, size: 44, color: SAGE })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 900 }, children: [new TextRun({ text: "Care, made personal.", font: HEAD, size: 24, italics: true, color: STONE })] }),
    line("Submitted by", STUDENT),
    line("Enrolment number", "________________________"),
    line("Batch code", "________________________"),
    line("Centre", "________________________"),
    line("Faculty", FACULTY),
    line("Project duration", "9 November 2026 – 13 December 2026"),
    line("Date of submission", "________________________"),
  ];
}

function certificate() {
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 400, after: 600 }, children: [new TextRun({ text: "Certificate", font: HEAD, size: 40, bold: true, color: SAGE })] }),
    P(`This is to certify that **${STUDENT}**, enrolment number ____________________, a student of the Advanced Diploma in Software Engineering (Semester 4), has completed the eProject titled **"Personal Care eCommerce System"** (*E-Commerce Intelligent Analytics & Personalization Suite*) between 9 November 2026 and 13 December 2026, under the guidance of **${FACULTY}**.`, { para: { spacing: { after: 240, line: 360 } } }),
    P("The work presented in this report, together with the working application, its source code and its compiled code, was carried out by the student as part of the eProject programme.", { para: { spacing: { after: 1400, line: 360 } } }),
    ...[["______________________________", "______________________________"], [FACULTY, "Centre Academic Head"], ["Faculty", "Aptech Computer Education"]].map(([a, b], i) => new Paragraph({
      spacing: { after: 60 }, tabStops: [{ type: TabStopType.LEFT, position: 5200 }],
      children: [new TextRun({ text: a, bold: i === 1, color: i === 2 ? STONE : INK }), new TextRun({ text: "\t" }), new TextRun({ text: b, bold: i === 1, color: i === 2 ? STONE : INK })],
    })),
    spacer(300),
    P("Date: ____________________          Centre stamp:", { run: { color: STONE } }),
  ];
}

function acknowledgement() {
  return [
    H(1, "Acknowledgement"),
    P(`I would like to thank my faculty, **${FACULTY}**, for the eProject specification and for the guidance given while the project was built. The phased way of working described in the specification, from the database to the AI service and finally to the live demo, shaped every chapter of this report.`),
    P("I also thank Aptech Computer Education for the laboratory sessions and course material on Java web application development and on artificial intelligence and machine learning, which this project puts into practice."),
    P("Finally, I thank my classmates, friends and family for their patience and encouragement during the project weeks."),
    spacer(400),
    P(`**${STUDENT}**`, { para: { alignment: AlignmentType.RIGHT } }),
  ];
}

function synopsis() {
  return [
    H(1, "Synopsis"),
    P("**Dewlane** is a full-stack online store for personal care products (skincare, haircare, body & bath, fragrance and men's grooming) built for the eProject *E-Commerce Intelligent Analytics & Personalization Suite*. It addresses the two problems the specification names: **sales conversion**, through personal product recommendations, and **customer retention**, through churn prediction and targeted discount codes."),
    P("The system has three tiers. A **Next.js** web server renders the customer shop and the administrator portal. A **Java 17 / Spring Boot** REST API holds every business rule (accounts, prices, stock, checkout, orders, roles) and is secured with BCrypt password hashing, JSON Web Tokens and role-based access control. A **Python FastAPI** micro-service hosts two scikit-learn models saved as .pkl files. Transactional data (users, orders, payments) lives in **MySQL**; the product catalogue, reviews and clickstream live in **MongoDB**."),
    P("A data generator creates a year of believable history for 500 practice customers (about 3,600 orders and 65,000 clicks). On a hidden test set the **churn model** (Logistic Regression) reaches an accuracy of 0.78 and a ROC-AUC of 0.85, and the customers it labels *High risk* really churned 76% of the time against 15% for *Low risk*. The **hybrid recommender** (collaborative filtering + content similarity + the customer's skin and hair profile + popularity) reaches a Precision@5 of 0.17 against 0.12 for best sellers, and 89% of customers find a product they really went on to buy in their top ten."),
    P("Customers register with a care profile, browse and filter the catalogue, receive a *Recommended for you* carousel and *You may also like* suggestions, and check out with simulated M-Pesa, card or cash on delivery. The administrator sees sales, active users and the real churn rate, the churn risk of every customer with the reasons behind it, sends retention discount codes to at-risk customers, manages products and stock, and monitors the models' accuracy, precision, recall, ROC-AUC and Precision@K."),
    P("The application is covered by 15 Java tests, 50 Python tests and 40 end-to-end test cases, all passing. The shop keeps working when the AI service is switched off: it falls back to best sellers within three seconds."),
  ];
}

function introduction() {
  return [
    H(1, "1. Introduction", { newPage: true }),
    H(2, "1.1 Problem statement"),
    P("Online shops lose most of their revenue in two quiet ways. Shoppers leave without buying because the catalogue does not show them what suits them, and existing customers stop coming back without anyone noticing until it is too late. A personal care shop feels both problems strongly: the right serum depends on skin type, the right shampoo on hair type, and bottles run out on a rhythm, so a customer who is *three refills overdue* has probably moved to another shop."),
    P("The eProject specification asks for an enterprise web application that tackles both problems with machine learning: **churn prediction** for retention and **product recommendations** for conversion, inside a complete customer portal and administrator portal."),
    H(2, "1.2 Objectives"),
    bullet("Build a secure customer portal: registration with a care profile, catalogue browsing and search, product details, cart, simulated checkout and order history."),
    bullet("Build an administrator portal: business dashboard, product and inventory management, order management, customer churn monitoring and model health."),
    bullet("Train and serve two models: a churn classifier (High / Medium / Low risk with reasons) and a hybrid recommender, each compared against a simple baseline."),
    bullet("Connect Java and Python safely over internal REST, and keep the shop working if the AI service is unavailable."),
    bullet("Deliver the source and compiled code, the database dump and schemas, this report with its guides, and a live demonstration."),
    H(2, "1.3 Scope"),
    table([
      ["In scope", "Out of scope (simulated or left for later)"],
      ["Customer and administrator web portals, REST API with JWT and roles", "Real payment gateways: M-Pesa, card and cash on delivery are simulated"],
      ["MySQL + MongoDB with validators, indexes and an export", "Sending e-mails or SMS: retention codes appear in the shop as a banner"],
      ["Churn model, recommender, similar items, model metrics", "Real customer data: a generator creates 500 practice customers"],
      ["Automated and end-to-end tests, User Guide, Developer's Guide", "Cloud deployment and a mobile app (the site is responsive instead)"],
    ]),
    spacer(),
    H(2, "1.4 The store: Dewlane"),
    P("Dewlane is an invented Nairobi personal care brand with the tagline *\"Care, made personal.\"* It sells 26 products in five departments, each product in one or more sizes with its own price (in Kenyan shillings) and stock. Every product lists the skin types, hair types and concerns it suits, its key ingredients and flags such as vegan or fragrance-free; these drive the filters, the recommender and the profile matching. Delivery costs KES 250 and is free from KES 3,000."),
    H(2, "1.5 How this report is organised"),
    P("Chapter 2 maps every requirement of the specification to the feature that meets it. Chapters 3 to 6 present the system design: use cases, architecture, database design and sequence diagrams. Chapter 7 explains the choice of algorithms with their measured results. Chapter 8 walks through the finished application in screenshots, Chapter 9 lists the test cases and their results, and Chapters 10 and 11 are the User Guide and the Developer's Guide. Chapter 12 concludes; the appendices hold the REST API reference, the task sheet and the live demo script."),
  ];
}

function requirements() {
  return [
    H(1, "2. Requirements and traceability", { newPage: true }),
    P("Each requirement of the specification (SRS), how Dewlane meets it, where to find it and which tests prove it. JT = Java test, TC = end-to-end test case (Chapter 9)."),
    H(2, "2.1 End-user portal"),
    table([
      ["SRS requirement", "How Dewlane meets it", "Where", "Tested by"],
      ["Secure registration and login (password hashing, JWT)", "BCrypt ($2a$10$) hashes; a signed JWT (24 h) kept in an http-only cookie by the web server", "/register, /login · AuthController", "TC-01–05, TC-39 · JT-02, 03, 08"],
      ["Profile: demographics, tenure, devices, preferred categories", "Gender, birth date, city, phone; skin type, hair type, concerns, favourite departments; \"Member for …\"; devices recorded at each sign-in", "/account · UserController", "TC-21 · JT-08"],
      ["Browse by category, price range and tags", "5 departments and sub-categories; min/max price; skin type, hair type, concern; tags (vegan, fragrance-free…); sorting; search", "/shop, /shop/[department], /search", "TC-07–09 · JT-05"],
      ["Product detail: specifications, stock, ratings", "Every size with price and live stock, ingredients, how to use, specifications, star rating with breakdown, verified reviews", "/products/[slug]", "TC-10, TC-22"],
      ["\"Recommended For You\" carousel", "Hybrid recommender (collaborative + content + profile + popularity) from FastAPI /get-recommendations, with \"Because you liked …\"", "Home page · RecommendationService", "TC-11, TC-38 · JT-09"],
      ["Similar items", "AI similar-items, topped up with the same product type; never the product itself", "Product page · CatalogService", "TC-12 · JT-10"],
      ["Cart, simulated checkout, transaction log", "Bag per size; M-Pesa, card or cash (simulated); orders, lines and payments in MySQL in one transaction; PURCHASE clicks logged", "/bag, /checkout, /orders · CheckoutService", "TC-13–20 · JT-06, 07"],
    ], { widths: [2200, 3600, 1800, 1500] }),
    spacer(),
    H(2, "2.2 Administrator portal"),
    table([
      ["SRS requirement", "How Dewlane meets it", "Where", "Tested by"],
      ["Dashboard: total sales, active users, churn rate, top categories", "Sales, orders, active users (30 days) with trends; real churn rate (40%) next to the AI forecast; monthly sales chart; top departments", "/admin · DashboardService", "TC-26, 27"],
      ["Customers with churn risk High / Medium / Low", "Probability, level and three readable reasons per customer, refreshed every 6 hours or on demand", "/admin/churn, /admin/customers · ChurnService", "TC-32, 34, 35 · JT-11, 13, 14"],
      ["Filter at-risk customers, trigger retention workflow", "Tick at-risk customers and send personal CARE- discount codes; banner in the shop; code prefilled and redeemed at checkout; expiry job", "/admin/churn · RetentionService", "TC-33, 37, 23 · JT-12"],
      ["Inventory management in MongoDB/SQL", "Add and edit products and sizes, prices, discounts, status (draft/live), stock per size, low-stock list; orders: status, cancel, refund", "/admin/products, /admin/inventory, /admin/orders", "TC-28–31 · JT-06"],
      ["Model metrics: Accuracy, Precision, Recall, ROC-AUC; Precision@K / RMSE", "Model Health page: all four churn metrics with cross-validation, confusion matrix, calibration; Precision@5/10, Recall@10, hit rate for the recommender", "/admin/models · ModelHealthService", "TC-36 · Python test_api"],
    ], { widths: [2200, 3600, 1800, 1500] }),
    spacer(),
    H(2, "2.3 Non-functional requirements"),
    table([
      ["Requirement", "How it is met", "Evidence"],
      ["Performance: prompt recommendations, fast pages", "Recommendations ≈ 0.15–0.5 s; the API waits at most 1 s to connect and 2 s to answer, then shows best sellers; pages are server-rendered", "TC-38: fallback page in 2.6 s with the AI off"],
      ["Security: RBAC", "Roles CUSTOMER and ADMIN; /api/admin/** needs ADMIN; separate shop and admin logins", "TC-24, 25 · JT-04"],
      ["Security: Java ↔ Python over internal REST", "FastAPI listens on 127.0.0.1 only and accepts only requests signed with ML_API_KEY (X-Dewlane-Auth HMAC, expires after 5 minutes; the key never travels); only one Java class (MlClient) calls it", "TC-40 · Python test_api"],
      ["Clean MVC in Java", "controller → service → repository, entities/documents, DTOs, one error handler", "Developer's Guide §4"],
      ["Modular Python", "Separate modules for data loading, feature engineering, training, evaluation and serving", "Developer's Guide §6"],
    ], { widths: [2300, 4500, 2300] }),
    spacer(),
    H(2, "2.4 A note on the presentation layer"),
    P("The specification suggests JSP/Thymeleaf pages rendered by Spring Boot. Dewlane keeps that architecture's intent (pages are rendered on the server, and Java remains the application server for all data, rules and security) but renders the pages with **Next.js**. The browser never calls Java directly: the Next.js server calls the Spring Boot REST API with the user's JWT. This gives a modern, responsive interface while the Java tier stays a clean, fully tested MVC REST application that any client could use (its endpoints are documented in Swagger and in Appendix A)."),
    H(2, "2.5 Hardware and software"),
    table([
      ["Item", "Specification asks", "Used for Dewlane"],
      ["Processor / memory", "Core i5 9th gen or better · 12 GB RAM or better", "Windows 11 Pro laptop · 16 GB RAM"],
      ["Editor / notebooks", "VS Code / NetBeans / IntelliJ / Jupyter", "VS Code; Jupyter Lab for ml/notebooks"],
      ["Java", "Java SE 17 and above", "OpenJDK 17.0.16 · Spring Boot 4.1.2 · jjwt 0.13 · springdoc 3.2"],
      ["Web", "HTML5, CSS3, JavaScript", "Node.js 22 · pnpm 11 · Next.js 16.4 · React 19.3 · TypeScript 5 · Tailwind CSS 4.3"],
      ["Python", "Python, scikit-learn, pandas, NumPy, Flask/FastAPI", "Python 3.14 · scikit-learn 1.9 · pandas 3.1 · NumPy 2.5 · FastAPI 0.165"],
      ["Databases", "MySQL and MongoDB", "MySQL Community Server 9.3 · MongoDB 8.3"],
      ["Browser", "Responsive web browser", "Microsoft Edge, Chrome, Firefox (desktop and phone widths)"],
    ], { widths: [1800, 3300, 4000] }),
    spacer(),
    H(2, "2.6 Deliverables"),
    table([
      ["Deliverable", "Where it is"],
      ["Source code", "apps/web (Next.js), apps/api (Spring Boot), ml (Python), database (scripts)"],
      ["Compiled code", "apps/api/target/api-0.0.1-SNAPSHOT.jar · apps/web/.next (production build) · ml/models/*.pkl (trained models)"],
      ["Python notebooks / scripts", "ml/notebooks 01–04 (explore, features, churn model, recommender) · ml/src"],
      ["SQL dump files", "database/export/mysql/dewlane-schema.sql and dewlane-data.sql · database/mysql/schema.sql"],
      ["MongoDB collection schemas", "database/mongodb/schemas/*.json · database/export/mongodb/schemas.json (+ every document)"],
      ["Project report", "This document (docs/report), with the ER, use case and sequence diagrams, algorithm rationale, test cases, User Guide and Developer's Guide"],
      ["Live demo", "Appendix C (demo script)"],
    ], { widths: [2600, 6500] }),
  ];
}

const SHOTS = [
  ["shop-01-home", "Home page: the tagline, departments and best sellers"],
  ["shop-03-filters", "Browsing with filters: price, skin type, concern and tags, kept in the address"],
  ["shop-04-product", "Product page: sizes with price and stock, rating, ingredients"],
  ["shop-05-similar-items", "\"You may also like\": similar items chosen by the AI"],
  ["shop-06-register", "Registration with the personal care profile"],
  ["shop-08-recommended-for-you", "\"Recommended for you\" with the reason for each pick"],
  ["shop-10-bag", "The bag: per-size lines, delivery fee and the amount to free delivery"],
  ["shop-12-checkout", "Simulated checkout: M-Pesa, card or cash on delivery"],
  ["shop-13-order-confirmation", "Order confirmation with the masked M-Pesa number"],
  ["shop-15-account", "My account: tenure, orders, spend, skin and hair type"],
  ["shop-17-offer-banner", "A retention code from the store, shown as a banner"],
  ["shop-18-checkout-code", "The code is prefilled at checkout"],
  ["shop-19-ai-off-fallback", "With the AI service off, the shop shows \"Popular right now\""],
  ["admin-02-dashboard", "Admin dashboard: sales, orders, active users, churn rate and charts"],
  ["admin-03-products", "Product management"],
  ["admin-04-product-new", "Adding a product with its sizes, price and stock"],
  ["admin-05-inventory", "Inventory: stock per size, lowest first"],
  ["admin-07-order-detail", "An order: status steps, cancel and refund"],
  ["admin-09-customer-detail", "A customer: profile, orders, churn risk with reasons and codes"],
  ["admin-10-churn-risk", "Churn risk: every customer's probability and the reasons"],
  ["admin-12-codes-sent", "Retention codes sent to at-risk customers"],
  ["admin-13-model-health", "Model health: the churn model's scorecard"],
  ["admin-15-model-health-recommender", "Model health: the recommender's Precision@K and hit rate"],
  ["admin-16-rescore-ai-off", "Rescoring with the AI service off gives a clear message"],
];
function walkthrough() {
  const out = [H(1, "8. Application walkthrough", { newPage: true }),
    P("Screens of the finished application, taken during the end-to-end rehearsal on the compiled build (Chapter 9). The customer portal comes first, then the administrator portal. Two screens per page.")];
  SHOTS.forEach(([f, c], i) => {
    if (i === 13) out.push(H(2, "8.2 Administrator portal", { newPage: true }));
    else if (i === 0) out.push(H(2, "8.1 Customer portal"));
    out.push(...image(path.join(ROOT, "docs/screenshots", `${f}.png`), c, { maxHeightIn: 3.55 }));
  });
  return out;
}

function conclusion() {
  return [
    H(1, "12. Conclusion and future work", { newPage: true }),
    H(2, "12.1 What was achieved"),
    P("Every functional requirement of the specification is implemented, tested and documented (Chapter 2). The two models beat their baselines on data they never saw, their numbers are visible to the administrator, and the shop degrades gracefully when the AI service is unavailable. The database export lets the whole system be restored with one command, and the 40 end-to-end test cases double as the live demo."),
    H(2, "12.2 What the project taught"),
    bullet("Splitting data by its nature: strict, transactional records in MySQL; flexible, fast-growing documents in MongoDB, linked by checks in Java."),
    bullet("Treating machine learning as an experiment: define the target first, guard against data leakage, compare with a simple baseline, choose on cross-validation and report the hidden test honestly."),
    bullet("Designing for failure: every call to the AI has a time limit and a fallback, so a slow model never breaks a page."),
    bullet("Testing what users see: the browser rehearsal found two gaps that unit tests could not (devices missing on the account page, a second review form)."),
    H(2, "12.3 Limitations"),
    bullet("The customers are simulated. On real data the same pipeline must be retrained and re-checked."),
    bullet("With 26 products and 350 labelled customers, scores move by a few points between runs."),
    bullet("Payments, e-mails and SMS are simulated."),
    H(2, "12.4 Future enhancements"),
    bullet("Real M-Pesa payments through Safaricom's Daraja API, and card payments through a payment provider."),
    bullet("Send retention codes by e-mail or SMS, and run A/B tests to measure how many customers a code really brings back."),
    bullet("Retrain the models on a schedule and watch for drift; add product photos and a larger catalogue."),
    bullet("Package the three services with Docker and deploy them behind HTTPS."),
  ];
}

function taskSheet() {
  return [
    H(1, "Appendix B. Task sheet", { newPage: true }),
    P("The project was built in eight phases, each ending with a working, committed result (git history in the repository)."),
    table([
      ["#", "Phase", "Work done", "Completed"],
      ["0", "Planning", "Read the specification, chose the stack and the invented store, wrote the brand guide", "9–18 Nov 2026"],
      ["1", "The building", "Monorepo; Next.js, Spring Boot and FastAPI each answer a health check", "19 Nov 2026"],
      ["2", "The storage", "MySQL schema and seed; MongoDB validators, indexes and the 26-product catalogue", "20 Nov 2026"],
      ["3", "The kitchen", "REST API: BCrypt + JWT security, catalogue, bag, checkout, orders, admin endpoints, tests", "20 Nov 2026"],
      ["4", "The dining room", "Next.js shop and admin pages wired to the API", "21 Nov 2026"],
      ["5", "Practice guests", "Data generator: 500 customers, a year of orders, clicks and reviews", "22 Nov 2026"],
      ["6", "The smart waiter", "Churn model and hybrid recommender, notebooks, FastAPI service", "22 Nov 2026"],
      ["7", "Waiter meets kitchen", "Java calls Python: recommendations, churn scoring, retention codes, Model Health", "23 Nov 2026"],
      ["8", "Opening night", "Database export, diagrams, test cases, guides, end-to-end rehearsal, this report", "24 Nov 2026"],
    ], { widths: [400, 1700, 5300, 1700] }),
  ];
}

function demoScript() {
  return [
    H(1, "Appendix C. Live demo script", { newPage: true }),
    P("About ten minutes. Before the demo: `pnpm db:restore` (or `pnpm data:generate` + `pnpm ml:train` so the history ends today), then `pnpm dev`, and wait 40 seconds for the first churn scoring."),
    numbered("**Shop as a guest** (http://localhost:3001): departments, filters (skin type Dry, concern Hydration), a product page with sizes, stock, ratings and *You may also like*.", 0, ++listInstance),
    numbered("**A customer logs in** (wanjiru@dewlane.local): *Recommended for you, Wanjiru* with \"Because you liked …\".", 0, listInstance),
    numbered("**Add to bag and check out** with M-Pesa 0712 345 678: order DW-2026-…, masked phone, stock reduced.", 0, listInstance),
    numbered("**The administrator** (http://localhost:3001/admin, admin@dewlane.local): dashboard with sales, active users and the churn rate.", 0, listInstance),
    numbered("**Churn risk**: the High tab, the reasons, *Rescore now*; tick two customers and send a 15% code.", 0, listInstance),
    numbered("**Model health**: accuracy, precision, recall, ROC-AUC, the model contest, Precision@5.", 0, listInstance),
    numbered("**Back in the shop** as a customer who received a code: the banner and the prefilled code at checkout.", 0, listInstance),
    numbered("**Resilience**: stop the AI service; the home page shows *Popular right now* and the admin pages still work.", 0, listInstance),
  ];
}

// ---------------------------------------------------------------- assemble
const footer = (roman) => new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: STONE })] })] });
const header = new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE, space: 4 } },
  children: [new TextRun({ text: "Dewlane · Personal Care eCommerce System · eProject Report", size: 16, color: STONE })] })] });
const sec = (g, children, extra = {}) => { geo = g; const kids = typeof children === "function" ? children() : children; return { properties: { page: g, ...extra }, headers: { default: header }, footers: { default: footer() }, children: kids }; };

const md = {
  useCase: read("docs/diagrams/use-case.md"), arch: read("docs/diagrams/architecture.md"), er: read("docs/diagrams/er-diagram.md"),
  seq: read("docs/diagrams/sequence-diagrams.md"), churn: read("docs/churn-definition.md"), algo: read("docs/algorithm-rationale.md"),
  tests: read("docs/test-cases.md"), user: read("docs/user-guide.md"), dev: read("docs/developer-guide.md"),
  apiReadme: read("apps/api/README.md"), mlReadme: read("ml/README.md"), exportReadme: read("database/export/README.md"),
};

const sections = [];
geo = PORTRAIT;
sections.push({ properties: { page: PORTRAIT }, children: cover() });
sections.push(sec(PORTRAIT, () => [...certificate(), new Paragraph({ children: [new PageBreak()] }), ...acknowledgement(),
  new Paragraph({ children: [new PageBreak()] }), ...synopsis(),
  new Paragraph({ pageBreakBefore: true, spacing: { after: 240 }, children: [new TextRun({ text: "Contents", font: HEAD, size: 36, bold: true, color: SAGE })] }),
  new TableOfContents("Contents", { hyperlink: true, headingStyleRange: "1-2" })],
  { page: { ...PORTRAIT, pageNumbers: { start: 1, formatType: NumberFormat.LOWER_ROMAN } } }));
sections.push(sec(PORTRAIT, () => [...introduction(), ...requirements(),
  H(1, "3. Use case model", { newPage: true }), ...markdown(md.useCase, { diagrams: "use-case", chapter: "3" })],
  { page: { ...PORTRAIT, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } } }));
sections.push(sec(LANDSCAPE, () => [H(1, "4. System architecture"), ...markdown(md.arch, { diagrams: "architecture", chapter: "4" })]));
sections.push(sec(PORTRAIT, () => [H(1, "5. Database design"), ...markdown(md.er, { diagrams: "er-diagram", chapter: "5" }),
  H(2, "5.4 Database export (SQL dump and MongoDB schemas)", { newPage: true }), ...markdown(md.exportReadme, { shift: 1 })]));
sections.push(sec(LANDSCAPE, () => [H(1, "6. Sequence diagrams"), ...markdown(md.seq, { diagrams: "sequence-diagrams", chapter: "6" })]));
sections.push(sec(PORTRAIT, () => [
  H(1, "7. Algorithm selection rationale"),
  H(2, "7.1 What \"churn\" means here"), ...markdown(md.churn, { shift: 1, chapter: "7.1" }),
  H(2, "7.2 The models and why they were chosen", { newPage: true }), ...markdown(md.algo, { shift: 1, chapter: "7.2" }),
  ...walkthrough(),
  H(1, "9. Testing", { newPage: true }), ...markdown(md.tests, { chapter: "9" }),
  H(1, "10. User Guide", { newPage: true }), ...markdown(md.user, { chapter: "10" }),
  H(1, "11. Developer's Guide", { newPage: true }), ...markdown(md.dev, { chapter: "11" }),
  ...conclusion(),
  H(1, "Appendix A. REST API reference", { newPage: true }),
  P("Every endpoint of the Spring Boot API (open = no login, login = any signed-in user, admin = ADMIN role). Live and testable in Swagger at http://localhost:8082/swagger-ui.html."),
  ...markdown(section(md.apiReadme, "## REST API", "## Tests"), { shift: -1, dropTitle: false, skipHeadings: ["REST API"] }),
  H(2, "AI service endpoints (FastAPI, port 8002)"),
  ...markdown(section(md.mlReadme, "### The API", "### Who calls it"), { skipHeadings: ["The API"] }),
  ...taskSheet(), ...demoScript(),
]));

const doc = new Document({
  creator: STUDENT, title: "Personal Care eCommerce System: eProject Report", description: "Dewlane eProject report",
  styles: {
    default: { document: { run: { font: FONT, size: 22, color: INK } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: HEAD, size: 36, bold: true, color: SAGE }, paragraph: { spacing: { before: 0, after: 280 }, keepNext: true, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: HEAD, size: 28, bold: true, color: SAGE }, paragraph: { spacing: { before: 320, after: 140 }, keepNext: true, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: HEAD, size: 24, bold: true, color: INK }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 2 } },
      { id: "Heading4", name: "Heading 4", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 22, bold: true, color: INK }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 3 } },
    ],
  },
  numbering: {
    config: [
      { reference: "bullets", levels: [0, 1, 2].map((l) => ({ level: l, format: LevelFormat.BULLET, text: ["•", "–", "·"][l], alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 * (l + 1), hanging: 240 } } } })) },
      { reference: "ordered", levels: [0, 1, 2].map((l) => ({ level: l, format: l === 1 ? LevelFormat.LOWER_LETTER : LevelFormat.DECIMAL, text: `%${l + 1}.`, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360 * (l + 1), hanging: 300 } } } })) },
    ],
  },
  sections,
});

fs.writeFileSync(OUT, await Packer.toBuffer(doc));
console.log(`Wrote ${path.relative(ROOT, OUT)} (${figure} figures)`);
