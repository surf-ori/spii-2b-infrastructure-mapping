// The providers' route (providers/): three steps, each with its GORC mini-card (the design system's mapping),
// linking to 2B, 1B and 3B; with an infrastructure on its way (the journey), the steps link to it and show
// what is done; a hostile stored journey stays text; no horizontal scroll on a phone.
//
//   node test/providers.mjs      (the sites from local checkouts next to this repository, as test/journey.mjs;
//                                  DS_DIR overrides ../spii-design-system; LIVE=1 uses the published sites)
import { readFileSync, existsSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = fileURLToPath(new URL("..", import.meta.url));
const SITES = { "spii-2b-infrastructure-mapping": HERE, "spii-design-system": path.resolve(process.env.DS_DIR || path.join(HERE, "..", "spii-design-system")) + "/" };
const GH = "https://surf-ori.github.io/", PAGE = GH + "spii-2b-infrastructure-mapping/providers/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
let failures = 0;
const check = (name, ok, detail = "") => { if (!ok) failures++; console.log((ok ? "PASS  " : "FAIL  ") + name + (ok ? "" : "  -> " + detail)); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.route("**/*", (route) => {
  const u = new URL(route.request().url());
  if (u.origin + "/" === GH && !process.env.LIVE) {
    const [, site, ...rest] = u.pathname.split("/");
    if (SITES[site]) {
      let f = path.join(SITES[site], decodeURIComponent(rest.join("/")));
      if (!f.startsWith(SITES[site])) return route.fulfill({ status: 404, body: "" });
      if (existsSync(f) && statSync(f).isDirectory()) f = path.join(f, "index.html");
      return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: TYPES[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
    }
  }
  return route.continue();
});
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.goto(PAGE, { waitUntil: "networkidle" });

const titles = await page.locator(".route h2").allInnerTexts();
check("three steps: describe, align, assess", titles.length === 3 && /Describe your infrastructure/.test(titles[0]) && /Align your infrastructure to POSI/.test(titles[1]) && /interoperability guidelines/.test(titles[2]), JSON.stringify(titles));
check("each with its goal", JSON.stringify(await page.locator(".route .goal").allInnerTexts()) === '["Make it visible in EOSC","Make it governed and sustainable","Make it frictionless"]');
const lit = await page.evaluate(() => [...document.querySelectorAll(".route")].map((r) => [[...r.querySelectorAll(".spii-gorc-cell.is-lit")].map((c) => c.dataset.gorc).sort().join(","), [...r.querySelectorAll(".spii-gorc-cell.is-half")].map((c) => c.dataset.gorc).sort().join(",")]));
check("GORC mini-cards: the elements of each step lit, from the design system", JSON.stringify(lit) === JSON.stringify([
  ["ict,research-objects,services", ""],
  ["engagement,governance,human-capacity,rules,sustainability", ""],
  ["interoperability,standards", "ict,research-objects,services"]]), JSON.stringify(lit));
const hrefs = await page.locator("[data-go]").evaluateAll((as) => as.map((a) => a.href));
check("without an infrastructure on its way: the tools themselves", JSON.stringify(hrefs) === JSON.stringify([GH + "spii-2b-infrastructure-mapping/#add", GH + "spii-1b-principles-alignment-tool/", GH + "spii-3b-toolbox-shared-tools/#check"]), JSON.stringify(hrefs));
check("back to the catalogue for those looking for services", (await page.locator('.back a[href="../"]').count()) === 1);

// an infrastructure on its way: the steps link to it, Describe is done
await page.evaluate(() => localStorage.setItem("spii-journey.v1", JSON.stringify({ service: { id: "surf-node:servicebundle:research-drive", name: "Research Drive", webpage: "https://www.surf.nl/en/services/storage-data-management/research-drive", address: "https://www.surf.nl/en/services/storage-data-management/research-drive" }, done: { describe: true, map: true } })));
await page.reload({ waitUntil: "networkidle" });
const j = await page.evaluate(() => ({ done: [...document.querySelectorAll(".route.is-done")].map((r) => r.dataset.step), go: [...document.querySelectorAll("[data-go]")].map((a) => a.href), bar: !document.querySelector("#journey").hidden }));
check("with a journey: Describe is done, the bar shows", JSON.stringify(j.done) === '["describe"]' && j.bar, JSON.stringify(j));
check("with a journey: Align and Assess open that infrastructure in 1B and 3B", /spii-1b-principles-alignment-tool\/#report=/.test(j.go[1]) && /spii-3b-toolbox-shared-tools\/#check=https/.test(j.go[2]) && /#edit=research-drive$/.test(j.go[0]), JSON.stringify(j.go));

// a hostile stored journey stays text
await page.evaluate(() => localStorage.setItem("spii-journey.v1", JSON.stringify({ service: { id: "surf-node:servicebundle:x", name: '<img src=x onerror="window.__x=1">', webpage: "javascript:window.__x=2", address: "javascript:window.__x=3" }, done: {} })));
await page.reload({ waitUntil: "networkidle" });
const bad = await page.evaluate(() => ({ x: window.__x, img: document.querySelectorAll("img[onerror], #journey img").length, js: [...document.querySelectorAll("a[href]")].some((a) => /^\s*javascript:/i.test(a.getAttribute("href"))) }));
check("a hostile stored journey: no script, no element, no javascript: link", bad.x === undefined && !bad.img && !bad.js, JSON.stringify(bad));

// a phone
await page.evaluate(() => localStorage.removeItem("spii-journey.v1"));
await page.setViewportSize({ width: 375, height: 800 }); await page.reload({ waitUntil: "networkidle" });
check("on a phone: no horizontal scroll", await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
if (process.env.SHOT) { await page.setViewportSize({ width: 1280, height: 900 }); await page.reload({ waitUntil: "networkidle" }); await page.screenshot({ path: process.env.SHOT, fullPage: true }); }
check("no page errors", errors.length === 0, errors.join(" | "));
await browser.close();
console.log(failures ? failures + " failed" : "all passed");
process.exit(failures ? 1 : 0);
