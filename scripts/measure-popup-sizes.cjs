/* Measures every catalog template on common screen sizes.

   Each template is opened by the real runtime (popuploom.js), at its real
   placement, in a browser window of each size below. The script writes one row
   per template and screen to:
     assets/data/popup-sizes.csv
   and prints the per-layout ranges quoted in guides/popup-size-design.html.
   tests/regression.test.cjs checks that the guide still matches the file.

   Run after changing app.js templates or popuploom.js styles:
     node scripts/measure-popup-sizes.cjs
   Needs a local Chrome or Edge (set POPUPLOOM_BROWSER to override). */
const fs = require("fs");
const path = require("path");
const http = require("http");
const puppeteer = require("puppeteer-core");
const { loadCatalog, root } = require("./lib/catalog.cjs");
const { SCREENS, layoutOf, summarise, FILE } = require("./lib/popup-sizes.cjs");

const browserPath = process.env.POPUPLOOM_BROWSER || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].find((candidate) => fs.existsSync(candidate));
if (!browserPath) throw new Error("No Chrome or Edge binary found; set POPUPLOOM_BROWSER");

const BLANK = '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>.pf-root,.pf-root *{animation:none!important;transition:none!important}</style></head><body style="margin:0"><p>page</p></body></html>';

/* Runs in the page: opens one popup, reads its box, removes it again. */
async function measureInPage(cfg, origin) {
  const local = (node) => {
    for (const key of Object.keys(node)) {
      if (typeof node[key] === "string" && node[key].startsWith("@assets/")) node[key] = origin + "/assets/" + node[key].slice(8);
      else if (node[key] && typeof node[key] === "object") local(node[key]);
    }
  };
  local(cfg);
  cfg.sticky = { enabled: false };
  document.querySelectorAll(".pf-holder").forEach((n) => n.remove());
  const popup = window.PopupLoom.show(cfg);
  await Promise.all(Array.from(document.images).map((img) => img.complete ? null : new Promise((done) => { img.onload = img.onerror = done; })));
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const card = document.querySelector(".pf-holder .pf-card");
  const box = card.getBoundingClientRect();
  const close = card.querySelector(".pf-close");
  const result = { w: Math.round(box.width), h: Math.round(box.height), close: close ? Math.round(close.getBoundingClientRect().width) : 0 };
  if (popup && popup.destroy) popup.destroy();
  return result;
}

(async () => {
  process.env.NODE_ENV = process.env.NODE_ENV || "development";
  const app = require(path.join(root, "server", "index.js"));
  const server = await new Promise((resolve) => { const s = http.createServer(app).listen(0, "127.0.0.1", () => resolve(s)); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const runtime = fs.readFileSync(path.join(root, "popuploom.js"), "utf8");
  const { templates } = loadCatalog();
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  let rows;
  try {
    rows = (await Promise.all(SCREENS.map(async (screen) => {
      // A context per screen keeps one tab's focus and storage away from the others.
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      const touch = screen.kind !== "desktop";
      await page.setBypassCSP(true);
      await page.setViewport({ width: screen.w, height: screen.h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
      await page.goto(origin + "/robots.txt", { waitUntil: "domcontentloaded" });
      await page.setContent(BLANK);
      await page.addScriptTag({ content: runtime });
      const out = [];
      for (const t of templates) {
        const r = await page.evaluate(measureInPage, JSON.parse(JSON.stringify(t.cfg)), origin);
        out.push({ id: t.id, name: t.name, layout: layoutOf(t), screen, ...r });
      }
      await context.close();
      return out;
    }))).flat();
  } finally {
    await browser.close();
    server.close();
  }
  const cell = (v) => /[",]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
  const lines = ["template_id,template_name,layout,device,screen_width,screen_height,popup_width,popup_height,screen_covered_percent,close_button_size"];
  for (const r of rows) {
    const covered = 100 * Math.min(r.w, r.screen.w) * Math.min(r.h, r.screen.h) / (r.screen.w * r.screen.h);
    lines.push([r.id, r.name, r.layout, r.screen.kind, r.screen.w, r.screen.h, r.w, r.h, covered.toFixed(1), r.close].map(cell).join(","));
  }
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, lines.join("\n") + "\n");
  console.log("wrote " + rows.length + " rows to " + path.relative(root, FILE));
  for (const row of summarise()) console.log(row.layout.padEnd(18), row.screen.padEnd(10), "n=" + row.count, "| width", row.width, "| height", row.height, "| covers", row.covered, "| taller than screen:", row.tooTall);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
