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
await ctx.route("**/*", (route) => {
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
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(page.url().split("#")[0] + ": " + e.message));
const bar = () => page.locator("#journey");
const shot = (name) => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, name + ".png") }) : null; // SHOTS=<dir>: screenshots on the way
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
let dl = page.waitForEvent("download");
await bar().locator("button", { hasText: "Word" }).click();
let file = await dl;
let bytes = readFileSync(await file.path());
check("1B: the Word report downloads at any moment (before answering)", file.suggestedFilename().endsWith(".docx") && bytes.subarray(0, 2).toString() === "PK", file.suggestedFilename());
await page.locator(".lvl").first().click();
await page.waitForTimeout(300);
check("1B: one answer marks Principles done", (await doneSteps()).includes("Principles"), JSON.stringify(await doneSteps()));
await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200); await shot("2-1b");
dl = page.waitForEvent("download");
await bar().locator("button", { hasText: "Word" }).click();
file = await dl;
bytes = readFileSync(await file.path());
check("1B: the Word report again, now with the answer", bytes.subarray(0, 2).toString() === "PK" && bytes.length > 2000, String(bytes.length));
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

// ---- back in 1B: the 3B result joins the same infrastructure, the person's answer stays
const answer = JSON.stringify(inf = (await infras())[0].alignments.posi);
await page.locator("#detail a", { hasText: "Open in the 1B alignment tool" }).click();
await page.waitForSelector("#view > *"); await page.waitForTimeout(800);
const now = await infras();
check("1B: no copy, the interoperability answers are added to the same infrastructure", now.length === 1 && Object.keys(now[0].alignments["spii-interop"] || {}).length > 5, JSON.stringify(now.map((i) => Object.keys(i.alignments))));
check("1B: the answer given before stays as it was", JSON.stringify(now[0].alignments.posi) === answer);

// ---- back in 2B: all four done; the bar is text, whatever the name
await page.goto(T2B, { waitUntil: "networkidle" });
check("2B: all four steps done", JSON.stringify(await doneSteps()) === '["Describe","Map","Principles","Interoperability"]', JSON.stringify(await doneSteps()));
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
