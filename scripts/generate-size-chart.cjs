/* Draws the popup size chart shown in guides/popup-size-design.html.

   Every rectangle is to scale and every number comes from
   assets/data/popup-sizes.csv, so run scripts/measure-popup-sizes.cjs first:
     node scripts/generate-size-chart.cjs
   Writes assets/guides/popup-size-chart.webp, -600.webp and .jpg (social card).
   Needs a local Chrome or Edge (set POPUPLOOM_BROWSER to override). */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const puppeteer = require("puppeteer-core");
const { root } = require("./lib/catalog.cjs");
const { LAYOUTS, readRows, summarise } = require("./lib/popup-sizes.cjs");

const browserPath = process.env.POPUPLOOM_BROWSER || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].find((candidate) => fs.existsSync(candidate));
if (!browserPath) throw new Error("No Chrome or Edge binary found; set POPUPLOOM_BROWSER");

const DESKTOP = { w: 1366, h: 768, scale: 200 / 1366 };
const PHONE = { w: 390, h: 844, scale: 196 / 844 };

const rows = readRows();
const ranges = summarise();
const median = (values) => {
  const v = values.slice().sort((a, b) => a - b), m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

function drawing(layout, s) {
  const group = rows.filter((r) => r.layout === layout && +r.screen_width === s.w && +r.screen_height === s.h);
  const w = +group[0].popup_width, h = median(group.map((r) => +r.popup_height));
  const k = s.scale, W = s.w * k, H = s.h * k;
  const dim = layout === "Corner popup" || layout === "Bar" ? "" : `<rect width="${W}" height="${H}" rx="5" fill="#1C2026" opacity=".34"/>`;
  const x = layout === "Corner popup" ? s.w - w - Math.min(22, (s.w - w) / 2) : (s.w - w) / 2;
  const y = layout === "Corner popup" ? s.h - h - 22 : layout === "Bar" ? 0 : (s.h - h) / 2;
  const side = layout === "Image beside text";
  const stacked = side && s === PHONE;
  const image = side ? `<rect x="${x * k}" y="${y * k}" width="${(stacked ? w : w / 2) * k}" height="${(stacked ? h * 0.33 : h) * k}" rx="3" fill="#B8430B"/>` : "";
  const line = (yy, ww, op) => `<rect x="${24 * k}" y="${yy * k}" width="${ww * k}" height="${Math.max(2.2, 16 * k)}" rx="1.2" fill="#AEB4BE" opacity="${op}"/>`;
  const page = s === PHONE
    ? [110, 150, 190, 270, 310, 350, 390, 470, 510, 550, 630, 670, 710, 750].map((yy, i) => line(yy, i % 4 === 3 ? 210 : 340, 0.55)).join("")
    : [120, 170, 220, 320, 370, 420, 520, 570, 620, 680].map((yy, i) => line(yy, i % 3 === 2 ? 760 : 1290, 0.5)).join("");
  return `<svg width="${W + 4}" height="${H + 4}" viewBox="-2 -2 ${W + 4} ${H + 4}"><rect width="${W}" height="${H}" rx="5" fill="#fff" stroke="#1C2026" stroke-width="2"/>${page}${dim}<rect x="${x * k}" y="${y * k}" width="${w * k}" height="${h * k}" rx="3" fill="#FF6A1F"/>${image}<rect width="${W}" height="${H}" rx="5" fill="none" stroke="#1C2026" stroke-width="2"/></svg>`;
}

function numbers(layout, s) {
  const r = ranges.find((x) => x.layout === layout && x.screen === s.w + "x" + s.h);
  const width = layout === "Bar" ? "Full width" : r.width + " wide";
  return `<b>${width}</b><span>${r.height} tall</span><i>${r.covered} of the screen</i>`;
}

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${fs.readFileSync(path.join(root, "ui.css"), "utf8").match(/@font-face\s*\{[^}]*\}/g).join("\n").replace(/url\((["']?)(?:\.\/|\/)?assets\/fonts\/([^"')]+)\1\)/g, (m, q, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, "assets", "fonts", f)).toString("base64")})`)}
*{box-sizing:border-box}body{margin:0;width:1200px;height:750px;background:#FBF7F1;color:#1C2026;font-family:Geist,system-ui,sans-serif;padding:30px 40px;position:relative}
h1{font:700 38px/1.1 "Bricolage Grotesque",Geist,sans-serif;letter-spacing:-.02em;margin:0}
.sub{margin:8px 0 0;font-size:17px;color:#565C67}
.grid{display:grid;grid-template-columns:repeat(5,1fr);gap:20px;margin-top:20px}
h2{font-size:21px;line-height:1.2;margin:0 0 10px;font-weight:700}
.shot{display:flex;align-items:flex-end}.d{height:118px}.p{height:202px;margin-top:16px}
.n{margin-top:8px;font-size:18px;line-height:1.28;white-space:nowrap}.n b,.n span,.n i{display:block;font-style:normal}.n i{color:#B8430B;font-weight:600}
.foot{position:absolute;left:40px;right:40px;bottom:18px;margin:0;font-size:15px;color:#565C67;display:flex;justify-content:space-between}
</style></head><body><h1>Website popup size chart</h1>
<p class="sub">Drawn to scale on a ${DESKTOP.w} × ${DESKTOP.h} laptop and a ${PHONE.w} × ${PHONE.h} phone. Measured on ${new Set(rows.map((r) => r.template_id)).size} PopupLoom templates.</p>
<div class="grid">${LAYOUTS.map((l) => `<section><h2>${l}</h2><div class="shot d">${drawing(l, DESKTOP)}</div><div class="n">${numbers(l, DESKTOP)}</div><div class="shot p">${drawing(l, PHONE)}</div><div class="n">${numbers(l, PHONE)}</div></section>`).join("")}</div>
<p class="foot"><span>Grey is the page dimmed behind the popup. Each block is drawn at the middle height of its group.</span><b>popuploom.com</b></p></body></html>`;

(async () => {
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 750, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    if (overflow > 0) throw new Error("The chart is " + overflow + "px too tall for its canvas");
    const png = await page.screenshot({ type: "png" });
    const out = path.join(root, "assets", "guides", "popup-size-chart");
    await sharp(png).resize(1200, 750).webp({ quality: 88 }).toFile(out + ".webp");
    await sharp(png).resize(600, 375).webp({ quality: 88 }).toFile(out + "-600.webp");
    await sharp(png).resize(1200, 750).jpeg({ quality: 86, mozjpeg: true }).toFile(out + ".jpg");
  } finally {
    await browser.close();
  }
  console.log("wrote assets/guides/popup-size-chart (.webp, -600.webp, .jpg)");
})().catch((e) => { console.error(e); process.exit(1); });
