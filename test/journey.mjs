// The SPII assessment journey, end to end, in Chromium: one infrastructure (as a service) through
// 2B (describe, map), 1B (principles, the Word report at any moment) and 3B (interoperability), and back.
// Every tool keeps its own overview. The sites are served from local checkouts next to this repository:
//
//   node test/journey.mjs
//   (CATALOGUE_DIR, B1_DIR, B3_DIR and DS_DIR override ../eosc-services-catalog, ../spii-1b-principles-alignment-tool,
//    ../spii-3b-toolbox-shared-tools and ../spii-design-system; the SURF design system and the 2A taxonomy come from the web)
//
// The service's own site (Research Drive's web page, which 3B checks) is answered here, so the check is the same every time.
// LIVE=1 node test/journey.mjs runs it against the published sites and the service's real site instead.
import { readFileSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";
import { writeFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = fileURLToPath(new URL("..", import.meta.url));
const dir = (env, name) => path.resolve(process.env[env] || path.join(HERE, "..", name)) + "/";
const SITES = {
  "spii-2b-infrastructure-mapping": HERE,
  "eosc-services-catalog": dir("CATALOGUE_DIR", "eosc-services-catalog"),
  "spii-1b-principles-alignment-tool": dir("B1_DIR", "spii-1b-principles-alignment-tool"),
  "spii-3b-toolbox-shared-tools": dir("B3_DIR", "spii-3b-toolbox-shared-tools"),
  "spii-design-system": dir("DS_DIR", "spii-design-system"),
};
const GH = "https://surf-ori.github.io/";
const T2B = GH + "spii-2b-infrastructure-mapping/", T1B = GH + "spii-1b-principles-alignment-tool/", T3B = GH + "spii-3b-toolbox-shared-tools/";
const SERVICE_SITE = "https://www.surf.nl/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jsonld": "application/ld+json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures++; console.log((ok ? "PASS  " : "FAIL  ") + name + (ok ? "" : "  -> " + detail)); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const serve = (route) => {
  const u = new URL(route.request().url());
  if (u.origin + "/" === GH && !process.env.LIVE) { // LIVE=1: the published sites themselves
    const [, site, ...rest] = u.pathname.split("/");
    if (SITES[site]) {
      let f = path.join(SITES[site], decodeURIComponent(rest.join("/")));
      if (!f.startsWith(SITES[site])) return route.fulfill({ status: 404, body: "" });
      if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
      return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
    }
  }
  if (u.origin + "/" === SERVICE_SITE && !process.env.LIVE) // the service's site: a page without machine interfaces, readable from the browser
    return route.fulfill({ status: u.pathname.endsWith("/research-drive") ? 200 : 404, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>Research Drive</title>" });
  if (/^(services\.eosc\.nl|eosc\.nl)$/.test(u.hostname)) return route.abort(); // the catalogue API is not online yet
  return route.continue();
};
await ctx.route("**/*", serve);
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(page.url().split("#")[0] + ": " + e.message));
const bar = () => page.locator("#journey");
const shot = (name) => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name + ".png") }) : null; // SHOTS=<dir>: screenshots on the way
// the export menu (spii-export.js): open it at a button, choose a format, get the download
const exportFrom = async (button, kind) => { const dl = page.waitForEvent("download"); await button.click(); await page.locator(`#spii-export-menu [data-export="${kind}"]`).click(); const f = await dl; return { name: f.suggestedFilename(), bytes: readFileSync(await f.path()) }; };
const menuItems = async (button) => { await button.click(); const items = (await page.locator("#spii-export-menu [data-export]").allInnerTexts()).map((x) => x.split("\n")[0]); await page.keyboard.press("Escape"); return items; };
const barButton = (label) => bar().locator(".spii-journey__actions button", { hasText: label });
const doneSteps = () => bar().locator("li.is-done .spii-journey__label").allInnerTexts();
const current = () => bar().locator('a[aria-current="step"] .spii-journey__label').allInnerTexts();

// ---- 2B: a service's detail starts the journey
await page.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
check("2B: no journey yet, so no bar", await bar().isHidden());
await page.locator('#d-body [data-act="journey"]').click();
await page.waitForTimeout(300);
check("2B: the bar shows the service being assessed", (await bar().isVisible()) && (await bar().innerText()).includes("Research Drive"));
check("2B: Describe and Map are done (it has a description, a web page and stages)", JSON.stringify(await doneSteps()) === '["Describe","Map"]', JSON.stringify(await doneSteps()));
check("2B: the overview of the other services stays", (await page.locator("#cards article").count()) >= 16);
await shot("1-2b");

// ---- Map: the form, at the stages
await bar().locator("a", { hasText: "Map" }).click();
await page.waitForTimeout(500);
check("2B Map: the form with this service, at the stages", location(page) === "#add-map" && (await page.locator("#a-name").inputValue()) === "Research Drive" && (await page.locator('#a-stages input[value="store"]').isChecked()), location(page));
check("2B Map: Map is the current step", JSON.stringify(await current()) === '["Map"]', JSON.stringify(await current()));

// ---- 1B: Principles
await bar().locator("a", { hasText: "Principles" }).click();
await page.waitForSelector("#view > *"); await page.waitForTimeout(800);
const infras = () => page.evaluate(() => JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras);
let inf = await infras();
check("1B: the infrastructure is there once, with the service id and the stages from 2B", inf.length === 1 && inf[0].serviceId === "surf-node:servicebundle:research-drive" && JSON.stringify(inf[0].landscape) === '["store","preserve","plan","share"]', JSON.stringify(inf.map((i) => [i.name, i.serviceId, i.landscape])));
check("1B: Principles is the current step", JSON.stringify(await current()) === '["Principles"]', JSON.stringify(await current()));
// the Word report at any moment, before any answer too
let w = await exportFrom(barButton("Export"), "word");
check("1B: the Word report downloads at any moment (before answering): Export, Word", w.name.endsWith(".docx") && w.bytes.subarray(0, 2).toString() === "PK", w.name);
await page.locator(".lvl").first().click();
await page.waitForTimeout(300);
check("1B: one answer marks Principles done", (await doneSteps()).includes("Principles"), JSON.stringify(await doneSteps()));
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200); await shot("2-1b");
w = await exportFrom(barButton("Export"), "word");
check("1B: the Word report again, now with the answer in it", w.bytes.subarray(0, 2).toString() === "PK" && w.bytes.includes(Buffer.from("3. Principles")) && w.bytes.includes(Buffer.from("POSI")), String(w.bytes.length));
check("1B: the overview with the other infrastructures stays (tabs)", (await page.locator("#tabs").count()) === 1);

// ---- 3B: Interoperability
await bar().locator("a", { hasText: "Interoperability" }).click();
await page.waitForTimeout(800);
check("3B: the address of the service is filled in, the check waits for a click", (await page.locator("#live-url").inputValue()) === "https://www.surf.nl/en/services/storage-data-management/research-drive" && !(await page.locator("#detail").isVisible()), await page.locator("#live-url").inputValue());
check("3B: the table of the other services stays", (await page.locator("#rows tr").count()) >= 16);
await page.locator("#live button").first().click();
await page.waitForFunction(() => /Checked in your browser just now/.test(document.querySelector("#detail").textContent), null, { timeout: 30000 });
await page.evaluate(() => window.scrollTo(0, 0)); await shot("3-3b");
check("3B: the result carries the service's name; Interoperability is done", (await page.locator("#detail h2").innerText()) === "Research Drive" && (await doneSteps()).includes("Interoperability"), await page.locator("#detail h2").innerText());
check("3B: the check is kept in this browser's table, marked and selected", (await page.locator("#rows tr:has(.mine-tag)").count()) === 1 && (await page.locator("#rows tr.sel .name").innerText()) === "Research Drive" && new URL(page.url()).hash === "#mine-research-drive", page.url());

// ---- 3B's assessment form: the checks fill in the answers, a person answers the rest; 1B stays on the principles
await page.locator("#detail [data-fill]").click();
await page.locator('#detail [data-ans="F1"]').selectOption("progress");
await page.locator('#detail [data-note="F1"]').fill("DOIs for datasets, not yet for software");
await page.locator('#detail [data-note="F1"]').dispatchEvent("change");
const ans3b = await page.evaluate(() => ((JSON.parse(localStorage.getItem("spii-3b.answers.v1")) || {})["surf-node:servicebundle:research-drive"] || {}).answers || {});
check("3B: the form is filled in from the check, and a person's answer is kept", Object.values(ans3b).some((x) => x.by === "check" && x.level) && ans3b.F1 && ans3b.F1.by === "person" && ans3b.F1.level === "progress", JSON.stringify(ans3b).slice(0, 300));
check("3B: no link sends the guidelines to 1B any more", (await page.locator('#detail a[href*="spii-1b-principles-alignment-tool"]').count()) === 0);
const answer = JSON.stringify(inf = (await infras())[0].alignments.posi);

// ---- back in 2B: all four done; the bar is text, whatever the name
await page.goto(T2B, { waitUntil: "networkidle" });
check("2B: all four steps done", JSON.stringify(await doneSteps()) === '["Describe","Map","Principles","Interoperability"]', JSON.stringify(await doneSteps()));

// ---- the joint summary: the same Export in every tool, in four formats
const SID = "surf-node:servicebundle:research-drive";
const items2b = await menuItems(barButton("Export"));
let x = await exportFrom(barButton("Export"), "json");
const dossier = JSON.parse(x.bytes.toString());
check("Summary (2B, JSON): description, stages, principles and interoperability of the service", dossier.format === "spii-dossier/1" && dossier.service.id === SID && dossier.description.bundle.service.name === "Research Drive" && dossier.description.stages.map((s) => s.id).join() === "store,preserve,plan,share" && dossier.description.stages[0].label !== "store" && dossier.principles.frameworks.some((f) => f.id === "posi" && f.answered === 1) && dossier.interoperability.source === "browser", x.name + " " + JSON.stringify(Object.keys(dossier)));
await page.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
const itemsDetail = await menuItems(page.locator('#d-body [data-act="export"]'));
x = await exportFrom(page.locator('#d-body [data-act="export"]'), "markdown");
const mdText = x.bytes.toString();
check("Summary (2B detail, Markdown): the four parts, with tables", x.name.endsWith(".md") && ["## 1. Description", "## 2. Place on the research landscape", "## 3. Principles", "## 4. Interoperability", "| Principle | Answer | Notes |"].every((s) => mdText.includes(s)), mdText.slice(0, 300));
const part3 = mdText.slice(mdText.indexOf("## 3. Principles"), mdText.indexOf("## 4. Interoperability")), part4 = mdText.slice(mdText.indexOf("## 4. Interoperability"));
check("Summary: interoperability is one part (3B's check and a person's answer in 3B per recommendation), not also under Principles", !/SPII Interoperability/.test(part3) && /POSI/.test(part3) && part4.includes("| Recommendation | Checked automatically (3B) | Assessed by a person (3B) | Observed, or notes |") && part4.includes("for a person") && /\| G1\.1 /.test(part4) && /\| F1 [^|]*\| for a person \| \*\*Making progress\*\* \| DOIs for datasets, not yet for software \|/.test(part4), part3.slice(0, 200) + " ... " + part4.slice(0, 300));
await page.evaluate(() => document.querySelector("#detail").close());
await page.goto(T1B, { waitUntil: "load" }); await page.waitForSelector("#view > *"); await page.waitForTimeout(600);
const items1b = await menuItems(barButton("Export"));
await barButton("Export").click(); await page.locator('#spii-export-menu [data-export="print"]').click();
await page.waitForSelector("iframe.spii-print-frame", { state: "attached" });
const printed = await page.evaluate(() => document.querySelector("iframe.spii-print-frame").srcdoc);
if (process.env.SHOTS) { writeFileSync(path.join(process.env.SHOTS, "summary.html"), printed); writeFileSync(path.join(process.env.SHOTS, "summary.docx"), w.bytes); writeFileSync(path.join(process.env.SHOTS, "summary.md"), mdText); }
check("Summary (1B, print or PDF): a print page with the four parts, in a frame (the page stays as it is)", (printed.match(/<h2>/g) || []).length === 4 && printed.includes("<h1>Research Drive</h1>") && (await page.locator("#view > *").count()) > 0);
await page.goto(T3B, { waitUntil: "networkidle" });
const items3b = await menuItems(barButton("Export"));
await page.locator('#rows tr:has(.mine-tag) a.name').click(); await page.waitForTimeout(500);
const items3bDetail = await menuItems(page.locator("#detail [data-export-summary]"));
check("Export: the same menu in 2B, 1B and 3B, in the bar and in the details (Word, PDF, JSON, Markdown)", [items1b, items3b, itemsDetail, items3bDetail].every((i) => JSON.stringify(i) === JSON.stringify(items2b)) && items2b.length === 4 && /Word/.test(items2b[0]), JSON.stringify([items2b, items1b, items3b, itemsDetail, items3bDetail]));

// ---- Import: the summary in a fresh browser; each part goes back to its tool
const dossierFile = path.join(os.tmpdir(), "spii-summary-test.json");
writeFileSync(dossierFile, JSON.stringify(dossier));
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx2.route("**/*", serve);
const p2 = await ctx2.newPage();
p2.on("pageerror", (e) => errors.push("fresh browser " + p2.url().split("#")[0] + ": " + e.message));
await p2.goto(T1B, { waitUntil: "load" }); await p2.waitForSelector("#view > *"); await p2.waitForTimeout(600);
await p2.click("#btn-import");
await p2.setInputFiles("#drop-input", dossierFile);
await p2.waitForTimeout(800);
const inf2 = await p2.evaluate(() => JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras);
check("Import (1B's own Import): the principles come back, with the service id and the answer", inf2.length === 1 && inf2[0].serviceId === SID && Object.entries(JSON.parse(answer)).every(([pid, x]) => (inf2[0].alignments.posi[pid] || {}).level === x.level), JSON.stringify(inf2.map((i) => [i.name, i.serviceId, i.alignments.posi])) + " expected " + answer);
check("Import: the journey continues with the service", (await p2.locator("#journey").isVisible()) && (await p2.locator("#journey").innerText()).includes("Research Drive"));
await p2.goto(T3B, { waitUntil: "networkidle" });
check("Import: the interoperability check is in 3B's table, as a check in this browser", (await p2.locator("#rows tr:has(.mine-tag)").count()) === 1 && (await p2.locator("#rows tr:has(.mine-tag) .name").innerText()) === "Research Drive");
const ans2 = await p2.evaluate(() => ((JSON.parse(localStorage.getItem("spii-3b.answers.v1")) || {})["surf-node:servicebundle:research-drive"] || {}).answers || {});
check("Import: the answers of 3B's form come back too", ans2.F1 && ans2.F1.level === "progress" && ans2.F1.by === "person" && /not yet for software/.test(ans2.F1.note), JSON.stringify(ans2).slice(0, 200));
await p2.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
const pendingLeft = await p2.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("spii-dossier.pending.v1") || "{}")));
check("Import: the description is the published one (no copy); nothing waits any more", (await p2.locator("#d-title").innerText()) === "Research Drive" && pendingLeft === "{}" && (await p2.evaluate(() => (JSON.parse(localStorage.getItem("eosc-catalogue.mine.v1")) || []).length)) === 0, pendingLeft);

// ---- a hostile summary: imported through the bar, shown and exported as text only
const X = `"'><img src=x onerror="window.__x=1"><svg onload="window.__x=2">`;
const evil = JSON.parse(JSON.stringify(dossier));
evil.service.name = X; evil.description.bundle.service.name = X; evil.description.bundle.service.description = X; evil.description.bundle.service.tagline = X;
evil.description.bundle.service.webpage = "javascript:window.__x=3"; evil.description.bundle.catalogue.provider = X;
evil.principles.frameworks[0].title = X; evil.principles.frameworks[0].sections[0].rows[0].title = X; evil.principles.frameworks[0].sections[0].rows[0].note = X; evil.principles.frameworks[0].sections[0].rows[0].color = "000000\" onload=\"x";
evil.interoperability.answers = { F1: { level: "compliant", note: X, by: "person", title: X }, ["F2" + X]: { level: "compliant", note: X }, F3: { level: X, note: "x" } };
evil.interoperability.report.name = X; Object.values(evil.interoperability.report.guidelinesResults).forEach((g) => { g.title = X; (g.checks || []).forEach((c) => { c.observed = X; }); });
writeFileSync(dossierFile, JSON.stringify(evil));
await p2.goto(T3B, { waitUntil: "networkidle" });
await p2.locator("#journey .spii-journey__actions button", { hasText: "Import" }).click();
await p2.setInputFiles("#spii-import input[type=file]", dossierFile);
await p2.waitForTimeout(800);
await p2.reload({ waitUntil: "networkidle" });
await p2.locator("#rows tr:has(.mine-tag) a.name").first().click(); await p2.waitForSelector('#detail [data-note="F1"]');
const form3b = await p2.evaluate(() => ({ x: window.__x, img: document.querySelectorAll("#detail img").length, f1: document.querySelector('#detail [data-note="F1"]').value, f3: document.querySelector('#detail [data-ans="F3"]').value }));
check("Hostile summary in 3B's form: the person's own answer stays, a bad level or id is dropped, nothing runs", form3b.x === undefined && !form3b.img && /not yet for software/.test(form3b.f1) && form3b.f3 === "", JSON.stringify(form3b));
await p2.locator("#journey .spii-journey__actions button", { hasText: "Export" }).click(); await p2.locator('#spii-export-menu [data-export="print"]').click();
await p2.waitForSelector("iframe.spii-print-frame", { state: "attached" });
const evilPrint = await p2.evaluate(() => document.querySelector("iframe.spii-print-frame").srcdoc);
const frameScripts = await p2.evaluate(() => { const d = document.querySelector("iframe.spii-print-frame").contentDocument; return d ? d.querySelectorAll("img, svg, script, [onload], [onerror]").length : -1; });
await p2.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
await p2.waitForTimeout(500);
const scan2 = await p2.evaluate(() => ({ x: window.__x, on: [...document.querySelectorAll("*")].some((e) => [...e.attributes].some((a) => /^on/i.test(a.name))), js: [...document.querySelectorAll("a[href]")].some((a) => /^\s*javascript:/i.test(a.getAttribute("href"))) }));
check("Hostile summary: imported and printed as text only (no element, no handler, no javascript: link)", !evilPrint.includes("<img") && evilPrint.includes("&lt;img") && frameScripts === 0 && scan2.x === undefined && !scan2.on && !scan2.js, JSON.stringify({ frameScripts, scan2 }));
await ctx2.close();
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("spii-journey.v1")); s.service.name = '<img src=x onerror="window.__x=1">'; s.service.webpage = "javascript:window.__x=2"; localStorage.setItem("spii-journey.v1", JSON.stringify(s)); });
await page.reload({ waitUntil: "networkidle" });
const hostile = await page.evaluate(() => ({ x: window.__x, img: document.querySelectorAll("#journey img").length, js: [...document.querySelectorAll("#journey a")].some((a) => /^\s*javascript:/i.test(a.getAttribute("href"))) }));
check("2B: a hostile name or link in the stored journey is shown as text only", hostile.x === undefined && !hostile.img && !hostile.js, JSON.stringify(hostile));
await bar().locator(".spii-journey__stop").click();
check("2B: stopping hides the bar; the work in 1B stays", (await bar().isHidden()) && (await infras()).length === 1);
check("no page errors", errors.length === 0, JSON.stringify(errors));

await browser.close();
console.log(failures ? failures + " failed" : "all passed");
process.exit(failures ? 1 : 0);

function location(p) { return new URL(p.url()).hash; }
