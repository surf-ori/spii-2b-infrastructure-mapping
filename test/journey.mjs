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
// the one app (1B's page, and 3B's jacket of it): each infrastructure has the three steps as its own tabs, and its Export
const appStep = () => page.locator('.i-step[aria-current="step"]').getAttribute("data-step");
const appDone = (st) => page.locator(`.i-step[data-step="${st}"].done`).count().then((n) => n === 1);
const appExport = () => page.locator("#btn-export"); // in an infrastructure of the catalogue: the joint summary

// ---- 2B: a service's detail starts the journey
await page.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
check("2B: no journey yet, so no bar", await bar().isHidden());
await page.locator('#d-body [data-act="journey"]').click();
await page.waitForTimeout(300);
check("2B: the bar shows the service being assessed", (await bar().isVisible()) && (await bar().innerText()).includes("Research Drive"));
check("2B: Describe is done (it has a description, a web page and stages); three steps, no separate Map", JSON.stringify(await doneSteps()) === '["Describe"]' && (await bar().locator(".spii-journey__steps li").count()) === 3, JSON.stringify(await doneSteps()));
check("2B: the bar offers the next step: Principles (1B)", /Next: Principles \(1B\)/.test(await bar().locator(".spii-journey__next").innerText()));
check("2B: the overview of the other services stays", (await page.locator("#cards article").count()) >= 16);
await shot("1-2b");

// ---- the landscape part of the description (#map=): part of the step Describe
await page.goto(T2B + "#map=research-drive"); await page.waitForTimeout(800);
check("2B: #map= opens the form at the stages, as part of Describe", location(page) === "#add-map" && (await page.locator("#a-name").inputValue()) === "Research Drive" && (await page.locator('#a-stages input[value="store"]').isChecked()) && JSON.stringify(await current()) === '["Describe"]', location(page) + JSON.stringify(await current()));
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300);
check("2B: the bar stays in view while scrolling down the form", await page.evaluate(() => { const r = document.querySelector("#journey").getBoundingClientRect(); return r.top >= 0 && r.top < 200 && r.height > 0; }));
await page.click("#a-save"); await page.waitForTimeout(300);
check("2B: after saving, the next steps for this infrastructure", (await page.locator("#a-next").isVisible()) && /Align it to the principles \(1B\)/.test(await page.locator("#a-next").innerText()) && /spii-1b-principles-alignment-tool\/#report=/.test(await page.locator("#a-next a").first().getAttribute("href")));

// the one app in expert mode: its Export is the joint summary's menu (in simple mode: Save to Word and Send to share)
await page.evaluate(() => { const k = "spii-alignment-poc.v1"; const d = JSON.parse(localStorage.getItem(k) || '{"infras":[]}'); d.settings = Object.assign({}, d.settings, { expert: true }); localStorage.setItem(k, JSON.stringify(d)); });
// ---- 1B: Principles
await bar().locator(".spii-journey__steps a", { hasText: "Principles" }).click();
await page.waitForSelector("#view > *"); await page.waitForTimeout(800);
const infras = () => page.evaluate(() => JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras);
let inf = await infras();
check("1B: the infrastructure is there once, with the service id and the stages from 2B", inf.length === 1 && inf[0].serviceId === "surf-node:servicebundle:research-drive" && JSON.stringify(inf[0].landscape) === '["store","preserve","plan","share"]', JSON.stringify(inf.map((i) => [i.name, i.serviceId, i.landscape])));
check("1B: the one app opens it on its Principles step, Describe done; no second journey bar", (await appStep()) === "principles" && (await appDone("describe")) && await bar().isHidden(), await page.locator(".i-stepbar").innerText());
// the Word report at any moment, before any answer too
let w = await exportFrom(appExport(), "word");
check("1B: the Word report downloads at any moment (before answering): Export, Word", w.name.endsWith(".docx") && w.bytes.subarray(0, 2).toString() === "PK", w.name);
await page.locator(".p-row .refl-chip").first().click(); // the principles: a reflection (the scale is off by default)
await page.locator(".p-row textarea.note").first().fill("Our board has members from the communities we serve.");
await page.waitForTimeout(300);
check("1B: one answer marks Principles done (the step, and the journey)", (await appDone("principles")) && (await page.evaluate(() => JSON.parse(localStorage.getItem("spii-journey.v1")).done.align)) === true);
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200); await shot("2-1b");
w = await exportFrom(appExport(), "word");
check("1B: the Word report again, now with the answer in it", w.bytes.subarray(0, 2).toString() === "PK" && w.bytes.includes(Buffer.from("3. Principles")) && w.bytes.includes(Buffer.from("POSI")), String(w.bytes.length));
check("1B: the overview with the other infrastructures stays (tabs)", (await page.locator("#tabs").count()) === 1);

// ---- Interoperability: the next step of the same infrastructure, in the same app
await page.click('.i-step[data-step="interop"]');
await page.waitForSelector("#i-check-run"); await page.waitForTimeout(500);
check("3B: the same infrastructure opens in the assessment tool, its address filled in, the check waits for a click", (await infras()).length === 1 && (await page.locator("#i-check-addr").inputValue()) === "https://www.surf.nl/en/services/storage-data-management/research-drive" && (await page.locator(".p-row").count()) === 36 && !(await doneSteps()).includes("Interoperability"), await page.locator("#i-check-addr").inputValue());
await page.click("#i-check-run");
await page.waitForFunction(() => /Checked (in your browser|by SPII 3B's checks API): /.test([...document.querySelectorAll(".toast")].map((t) => t.textContent).join(" ")), null, { timeout: 30000 });
await page.evaluate(() => window.scrollTo(0, 0)); await shot("3-3b");
check("3B: the checks fill in answers; Interoperability is done; the check is kept for the weekly page", (await appDone("interop")) && (await page.evaluate(() => JSON.parse(localStorage.getItem("spii-journey.v1")).done.check)) === true && (await page.evaluate(() => JSON.parse(localStorage.getItem("spii-3b.browser-checks.v1") || "[]").length)) === 1);
// a person answers F1 (the tool saves as it goes; here straight into its store, then a reload)
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem("spii-alignment-poc.v1")); d.infras[0].alignments["spii-interop"]["spii-f1"] = { level: "progress", note: "DOIs for datasets, not yet for software" }; localStorage.setItem("spii-alignment-poc.v1", JSON.stringify(d)); });
await page.reload({ waitUntil: "networkidle" }); await page.waitForSelector("#i-check-run");
const ans3b = await page.evaluate(() => ((JSON.parse(localStorage.getItem("spii-dossier.parts.v1")) || {})["surf-node:servicebundle:research-drive"] || {}).interoperability.answers);
check("3B: the answers go into the joint summary: from the checks, and the person's own", Object.values(ans3b).some((x) => x.by === "check" && x.level) && ans3b.F1 && ans3b.F1.by === "person" && ans3b.F1.level === "progress", JSON.stringify(ans3b).slice(0, 300));
const answer = JSON.stringify(inf = (await infras())[0].alignments.posi);

// ---- back in 2B: all three done; the bar is text, whatever the name
await page.goto(T2B + "?catalogue", { waitUntil: "networkidle" });
check("2B: all three steps done", JSON.stringify(await doneSteps()) === '["Describe","Principles","Interoperability"]' && /All three steps done/.test(await bar().innerText()), JSON.stringify(await doneSteps()));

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
check("Summary (2B detail, Markdown): the four parts, with tables", x.name.endsWith(".md") && ["## 1. Description", "## 2. Place on the research landscape", "## 3. Principles", "## 4. Interoperability"].every((s) => mdText.includes(s)) && /\| Principle \| (Level \| )?Reflection \|/.test(mdText) && /\d+ of \d+ principles done/.test(mdText) && !/\d%/.test(mdText.split("## 4.")[0]), mdText.slice(0, 300));
const part3 = mdText.slice(mdText.indexOf("## 3. Principles"), mdText.indexOf("## 4. Interoperability")), part4 = mdText.slice(mdText.indexOf("## 4. Interoperability"));
check("Summary: interoperability is one part (3B's check and a person's answer in 3B per recommendation), not also under Principles", !/SPII Interoperability/.test(part3) && /POSI/.test(part3) && part4.includes("| Recommendation | Checked automatically (3B) | Assessed by a person (3B) | Observed, or notes |") && part4.includes("for a person") && /\| G1\.1 /.test(part4) && /\| F1 [^|]*\| for a person \| \*\*Making progress\*\* \| DOIs for datasets, not yet for software \|/.test(part4), part3.slice(0, 200) + " ... " + part4.slice(0, 300));
await page.evaluate(() => document.querySelector("#detail").close());
await page.goto(T1B + "#research-drive/principles", { waitUntil: "load" }); await page.waitForSelector(".i-stepbar"); await page.waitForTimeout(600);
const items1b = await menuItems(appExport());
await appExport().click(); await page.locator('#spii-export-menu [data-export="print"]').click();
await page.waitForSelector("iframe.spii-print-frame", { state: "attached" });
const printed = await page.evaluate(() => document.querySelector("iframe.spii-print-frame").srcdoc);
if (process.env.SHOTS) { writeFileSync(path.join(process.env.SHOTS, "summary.html"), printed); writeFileSync(path.join(process.env.SHOTS, "summary.docx"), w.bytes); writeFileSync(path.join(process.env.SHOTS, "summary.md"), mdText); }
check("Summary (1B, print or PDF): a print page with the four parts, in a frame (the page stays as it is)", (printed.match(/<h2>/g) || []).length === 4 && printed.includes("<h1>Research Drive</h1>") && (await page.locator("#view > *").count()) > 0);
await page.goto(T3B + "#research-drive", { waitUntil: "networkidle" }); await page.waitForSelector(".i-stepbar");
check("3B's address opens the infrastructure on its Interoperability step", (await appStep()) === "interop");
const items3b = await menuItems(appExport());
await page.goto(T3B + "checks/", { waitUntil: "networkidle" });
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
if (!(await p2.locator("#btn-import").isVisible())) { await p2.click("#btn-settings"); await p2.check("#st-expert"); await p2.keyboard.press("Escape"); } // Import is expert mode's
await p2.click("#btn-import");
await p2.setInputFiles("#drop-input", dossierFile);
await p2.waitForTimeout(800);
const inf2 = await p2.evaluate(() => JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras);
check("Import (1B's own Import): the principles come back, with the service id and the answer", inf2.length === 1 && inf2[0].serviceId === SID && Object.entries(JSON.parse(answer)).every(([pid, x]) => ((inf2[0].alignments.posi[pid] || {}).level || null) === (x.level || null) && ((inf2[0].alignments.posi[pid] || {}).note || "") === (x.note || "")), JSON.stringify(inf2.map((i) => [i.name, i.serviceId, i.alignments.posi])) + " expected " + answer);
check("Import: the infrastructure is a tab of the one app, linked to the service", (await p2.locator(".tab", { hasText: "Research Drive" }).count()) === 1);
await p2.goto(T3B + "checks/", { waitUntil: "networkidle" });
check("Import: the interoperability check is in 3B's table, as a check in this browser", (await p2.locator("#rows tr:has(.mine-tag)").count()) === 1 && (await p2.locator("#rows tr:has(.mine-tag) .name").innerText()) === "Research Drive");
const ans2 = await p2.evaluate(() => (JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras[0].alignments["spii-interop"] || {}));
check("Import: a person's interoperability answers come back too (the checks run again in 3B)", ans2["spii-f1"] && ans2["spii-f1"].level === "progress" && /not yet for software/.test(ans2["spii-f1"].note) && !Object.values(ans2).some((x) => /^Checked automatically by SPII 3B\./.test(x.note || "")), JSON.stringify(ans2).slice(0, 200));
await p2.goto(T2B + "#research-drive", { waitUntil: "networkidle" });
const pendingLeft = await p2.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("spii-dossier.pending.v1") || "{}")));
check("Import: the description comes back as it was exported (here the copy saved in this browser in 2B); nothing waits any more", (await p2.locator("#d-title").innerText()) === "Research Drive" && pendingLeft === "{}" && (await p2.evaluate(() => (JSON.parse(localStorage.getItem("eosc-catalogue.mine.v1")) || []).filter((b) => b.id === "surf-node:servicebundle:research-drive").length)) === 1, pendingLeft);

// ---- a hostile summary: imported through the bar, shown and exported as text only
const X = `"'><img src=x onerror="window.__x=1"><svg onload="window.__x=2">`;
const evil = JSON.parse(JSON.stringify(dossier));
evil.service.name = X; evil.description.bundle.service.name = X; evil.description.bundle.service.description = X; evil.description.bundle.service.tagline = X;
evil.description.bundle.service.webpage = "javascript:window.__x=3"; evil.description.bundle.catalogue.provider = X;
evil.principles.frameworks[0].title = X; evil.principles.frameworks[0].sections[0].rows[0].title = X; evil.principles.frameworks[0].sections[0].rows[0].note = X; evil.principles.frameworks[0].sections[0].rows[0].color = "000000\" onload=\"x";
evil.interoperability.answers = { F1: { level: "compliant", note: X, by: "person", title: X }, ["F2" + X]: { level: "compliant", note: X }, F3: { level: X, note: "x" } };
evil.interoperability.report.name = X; Object.values(evil.interoperability.report.guidelinesResults).forEach((g) => { g.title = X; (g.checks || []).forEach((c) => { c.observed = X; }); });
writeFileSync(dossierFile, JSON.stringify(evil));
await p2.goto(T3B, { waitUntil: "networkidle" }); await p2.waitForSelector("#view > *");
if (!(await p2.locator("#btn-import").isVisible())) { await p2.click("#btn-settings"); await p2.check("#st-expert"); await p2.keyboard.press("Escape"); } // Import is expert mode's
await p2.click("#btn-import");
await p2.setInputFiles("#drop-input", dossierFile);
await p2.waitForTimeout(800);
await p2.goto(T3B + "#research-drive", { waitUntil: "networkidle" }); await p2.reload({ waitUntil: "networkidle" });
await p2.waitForSelector(".i-stepbar");
const form3b = await p2.evaluate(() => { const a = JSON.parse(localStorage.getItem("spii-alignment-poc.v1")).infras[0].alignments["spii-interop"]; return { x: window.__x, img: document.querySelectorAll("#view img[onerror], #view svg[onload]").length, f1: a["spii-f1"].note, f3: (a["spii-f3"] || {}).level || "", ids: Object.keys(a).filter((k) => !/^spii-[a-z]+\d+(-\d+)?$/.test(k)) }; });
check("Hostile summary in 3B's tool: the person's own answer stays, a bad level or id is dropped, nothing runs", form3b.x === undefined && !form3b.img && /not yet for software/.test(form3b.f1) && form3b.f3 === "" && !form3b.ids.length, JSON.stringify(form3b));
await p2.locator("#btn-export").click(); await p2.locator('#spii-export-menu [data-export="print"]').click();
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
