/* Hero scenes for the top guides: a popup running on a realistic sample page.

   Each scene is a small original web page (store, grocery, blog, cart) built
   from project artwork, with the real runtime (popuploom.js) drawing a catalog
   template over it. Nothing here is a photograph, a stock image or someone
   else's product; the pages are plainly sample pages.

   The "phones" scene is different: two phone-sized pages side by side, one
   with a bar and one with an image popup, labelled with the share of the
   screen each covers (read from assets/data/popup-sizes.csv).

   Output: assets/guides/scene-<name>.webp (1200x750), -600.webp, and a .jpg
   for link previews and structured data.
   Run: node scripts/capture-guide-heroes.cjs [scene ...]   (needs local Chrome
   or Edge; no arguments = every scene) */
const fs = require("fs");
const path = require("path");
const http = require("http");
const sharp = require("sharp");
const puppeteer = require("puppeteer-core");

const { readRows } = require("./lib/popup-sizes.cjs");

const root = path.resolve(__dirname, "..");
const out = path.join(root, "assets", "guides");
fs.mkdirSync(out, { recursive: true });

const browserPath = process.env.POPUPLOOM_BROWSER || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
].find((p) => fs.existsSync(p));
if (!browserPath) throw new Error("No Chrome or Edge binary found; set POPUPLOOM_BROWSER");

const A = (n) => "/assets/art/" + n + ".jpg";
const CSS = `
  html, body { margin: 0; }
  #cap { position: relative !important; left: 0 !important; top: 0 !important; transform: none !important; width: 1280px !important; height: 800px !important; overflow: hidden; border-radius: 0 !important; box-shadow: none !important; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #1c2026; }
  #cap .pf-root, #cap .pf-root * { animation: none !important; transition: none !important; }
  #cap .pf-preview-tag { display: none !important; }
  .nav { height: 66px; display: flex; align-items: center; gap: 30px; padding: 0 48px; background: #fff; border-bottom: 1px solid #e6e8ec; }
  .brand { font-weight: 800; font-size: 21px; letter-spacing: -.03em; }
  .nav i { font-style: normal; font-size: 14px; color: #5b6472; }
  .nav .sp { margin-left: auto; display: flex; gap: 22px; align-items: center; }
  .pill { background: #1c2026; color: #fff; font-size: 13px; padding: 9px 16px; border-radius: 999px; }
  .hero { display: grid; grid-template-columns: 1.1fr 1fr; gap: 40px; padding: 48px; align-items: center; }
  .hero h2 { font-size: 46px; line-height: 1.02; letter-spacing: -.04em; margin: 0 0 14px; }
  .hero p { font-size: 17px; line-height: 1.5; color: #5b6472; margin: 0 0 22px; max-width: 34ch; }
  .btn { display: inline-block; background: #1c2026; color: #fff; padding: 13px 22px; border-radius: 10px; font-weight: 600; font-size: 15px; }
  .btn.o { background: #fff; color: #1c2026; border: 1px solid #cfd4db; margin-left: 10px; }
  .img { border-radius: 18px; background-size: cover; background-position: center; }
  .grid { display: grid; gap: 18px; padding: 0 48px; }
  .g4 { grid-template-columns: repeat(4, 1fr); }
  .g5 { grid-template-columns: repeat(5, 1fr); }
  .card { background: #fff; border: 1px solid #e6e8ec; border-radius: 14px; padding: 12px; }
  .card .img { height: 150px; border-radius: 10px; }
  .card b { display: block; margin: 12px 0 2px; font-size: 15px; }
  .card span { font-size: 13px; color: #5b6472; }
  .tile { background: #fff; border: 1px solid #e6e8ec; border-radius: 14px; padding: 14px; text-align: center; font-size: 14px; font-weight: 600; }
  .tile .img { height: 84px; margin-bottom: 10px; border-radius: 12px; }
  .row { display: flex; align-items: center; justify-content: space-between; padding: 0 48px; margin: 6px 0 16px; }
  .row h3 { margin: 0; font-size: 22px; letter-spacing: -.02em; }
  .row span { font-size: 14px; color: #5b6472; }
  .post { display: grid; grid-template-columns: 1fr 360px; gap: 48px; padding: 44px 64px; }
  .post h2 { font-size: 40px; line-height: 1.05; letter-spacing: -.04em; margin: 0 0 14px; }
  .line { height: 12px; border-radius: 6px; background: #dfe3e9; margin: 0 0 12px; }
  .cart { display: grid; grid-template-columns: 1fr 340px; gap: 28px; padding: 36px 48px; }
  .item { display: flex; gap: 16px; background: #fff; border: 1px solid #e6e8ec; border-radius: 14px; padding: 14px; margin-bottom: 14px; align-items: center; }
  .item .img { width: 88px; height: 88px; border-radius: 10px; flex: none; }
  .item b { display: block; font-size: 16px; margin-bottom: 4px; }
  .item span { font-size: 14px; color: #5b6472; }
  .sum { background: #fff; border: 1px solid #e6e8ec; border-radius: 14px; padding: 20px; height: fit-content; }
  .sum .btn { display: block; text-align: center; margin-top: 16px; }
  .sum div { display: flex; justify-content: space-between; font-size: 15px; padding: 8px 0; }
`;
const tiles = (arr) => arr.map(([n, a]) => `<div class="tile"><div class="img" style="background-image:url(${A(a)})"></div>${n}</div>`).join("");
const cards = (arr) => arr.map(([n, p, a]) => `<div class="card"><div class="img" style="background-image:url(${A(a)})"></div><b>${n}</b><span>${p}</span></div>`).join("");

const SCENES = {
  store: {
    tpl: "drop48",
    bg: "#f6f5f2",
    html: `<div class="nav"><span class="brand">Northfield</span><i>Shop</i><i>New in</i><i>Sale</i><div class="sp"><i>Search</i><span class="pill">Cart (2)</span></div></div>
      <div class="hero"><div><h2>Everyday pieces, made to last</h2><p>A sample storefront page used to show a popup in context.</p><span class="btn">Shop the range</span><span class="btn o">Our story</span></div><div class="img" style="height:300px;background-image:url(${A("amber-arch")})"></div></div>
      <div class="row"><h3>Popular this week</h3><span>View all</span></div>
      <div class="grid g4">${cards([["Canvas tote", "$38", "linen-arch"], ["Ceramic mug set", "$46", "morning-horizon"], ["Wool throw", "$92", "harvest-horizon"], ["Desk lamp", "$64", "sage-paper"]])}</div>`
  },
  grocery: {
    tpl: "barnews",
    cfg: { content: { title: "Sample notice: check if we deliver to your area", body: "Enter a postcode on the next page. Sample copy; the owner sets real delivery terms.", buttonText: "Check my area" } },
    bg: "#f4f8f5",
    html: `<div class="nav"><span class="brand" style="color:#0f7a4c">Freshly</span><i>Groceries</i><i>Dairy</i><i>Snacks</i><div class="sp"><i>Deliver to: Add address</i><span class="pill" style="background:#0f7a4c">Basket</span></div></div>
      <div class="hero" style="padding-top:34px"><div><h2>Groceries at your door, fast</h2><p>A sample grocery page. Delivery times depend on your address.</p><span class="btn" style="background:#0f7a4c">Start shopping</span></div><div class="img" style="height:250px;background-image:url(${A("frost-horizon")})"></div></div>
      <div class="row"><h3>Shop by aisle</h3><span>All categories</span></div>
      <div class="grid g5">${tiles([["Fruit", "frost-horizon"], ["Bakery", "morning-horizon"], ["Dairy", "sage-paper"], ["Pantry", "harvest-horizon"], ["Drinks", "lagoon-waves"]])}</div>`
  },
  blog: {
    tpl: "leadShelf",
    bg: "#fbf9f4",
    html: `<div class="nav"><span class="brand">The Field Guide</span><i>Articles</i><i>Guides</i><i>About</i><div class="sp"><span class="pill">Subscribe</span></div></div>
      <div class="post"><div><div class="img" style="height:210px;margin-bottom:26px;background-image:url(${A("ink-arch")})"></div><h2>How small teams plan a launch week</h2><div class="line" style="width:92%"></div><div class="line" style="width:86%"></div><div class="line" style="width:94%"></div><div class="line" style="width:70%"></div><div class="line" style="width:90%;margin-top:22px"></div><div class="line" style="width:84%"></div><div class="line" style="width:60%"></div></div>
      <div><div class="card" style="padding:18px"><b>Popular reads</b><div class="line" style="margin-top:14px;width:90%"></div><div class="line" style="width:78%"></div><div class="line" style="width:86%"></div></div></div></div>`
  },
  cart: {
    tpl: "cartRescue",
    bg: "#f6f5f2",
    html: `<div class="nav"><span class="brand">Northfield</span><i>Shop</i><i>Sale</i><div class="sp"><span class="pill">Cart (2)</span></div></div>
      <div class="cart"><div><h3 style="margin:0 0 16px;font-size:26px;letter-spacing:-.03em">Your cart</h3>
        <div class="item"><div class="img" style="background-image:url(${A("linen-arch")})"></div><div><b>Canvas tote</b><span>Natural, one size</span></div></div>
        <div class="item"><div class="img" style="background-image:url(${A("morning-horizon")})"></div><div><b>Ceramic mug set</b><span>Set of four</span></div></div></div>
        <div class="sum"><div><span>Subtotal</span><b>$84.00</b></div><div><span>Shipping</span><span>Calculated next</span></div><span class="btn">Checkout</span></div></div>`
  },
  welcome: {
    tpl: "firstCode",
    bg: "#f6f5f2",
    html: `<div class="nav"><span class="brand">Northfield</span><i>Shop</i><i>New in</i><i>Journal</i><div class="sp"><span class="pill">Cart (0)</span></div></div>
      <div class="hero"><div><h2>Quiet, well-made essentials</h2><p>A sample storefront page used to show a signup popup in context.</p><span class="btn">Browse the shop</span></div><div class="img" style="height:320px;background-image:url(${A("sage-paper")})"></div></div>
      <div class="grid g4">${cards([["Linen shirt", "$78", "linen-arch"], ["Stoneware bowl", "$34", "harvest-horizon"], ["Candle", "$28", "amber-arch"], ["Throw pillow", "$42", "rose-waves"]])}</div>`
  },
  portfolio: {
    tpl: "eventInvite",
    bg: "#f7f6f3",
    html: `<div class="nav"><span class="brand" style="font-family:Georgia,serif;font-weight:500">Alder Studio</span><div class="sp"><i>Work</i><i>Classes</i><i>About</i><i>Contact</i></div></div>
      <div class="hero" style="grid-template-columns:1fr 1.3fr;padding-bottom:26px"><div><h2 style="font-family:Georgia,serif;font-weight:500">Ceramics made by hand</h2><p>A sample portfolio page used to show a corner popup in context.</p><span class="btn">See the work</span></div><div class="img" style="height:310px;border-radius:4px;background-image:url(${A("sage-paper")})"></div></div>
      <div class="grid g4">${["linen-arch", "harvest-horizon", "amber-arch", "ink-arch"].map((a) => `<div class="img" style="height:230px;border-radius:4px;background-image:url(${A(a)})"></div>`).join("")}</div>`
  },
  cafe: {
    tpl: "cafeClub",
    bg: "#fbf6ee",
    html: `<div class="nav"><span class="brand" style="color:#7a3f1d">Harbour Cafe</span><i>Menu</i><i>Visit</i><i>Events</i><div class="sp"><span class="pill" style="background:#7a3f1d">Book a table</span></div></div>
      <div class="hero"><div><h2>Coffee and cake by the water</h2><p>A sample cafe page used to show a signup popup in context.</p><span class="btn" style="background:#7a3f1d">See the menu</span></div><div class="img" style="height:320px;background-image:url(${A("morning-horizon")})"></div></div>
      <div class="grid g4">${cards([["Flat white", "$4", "amber-arch"], ["Almond cake", "$6", "harvest-horizon"], ["Breakfast bowl", "$11", "gold-orb"], ["Iced tea", "$4", "lagoon-waves"]])}</div>`
  }
};

/* Two phones: the same page with a bar and with an image popup. */
const PHONE = { w: 390, h: 844 };
const PHONES = [
  { tpl: "welcomeBar", label: "Bar" },
  { tpl: "welcomeHero", label: "Popup with an image" }
];
const PHONE_PAGE = (origin) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
  body{margin:0;background:#fff;color:#1c2026;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
  .phone-nav{height:58px;display:flex;align-items:center;justify-content:space-between;padding:0 20px;border-bottom:1px solid #e6e8ec;font-weight:800;font-size:18px}
  .phone-menu{width:22px;height:14px;border-top:2px solid #1c2026;border-bottom:2px solid #1c2026}
  .phone-pic{height:210px;background:url(${origin}${A("harvest-horizon")}) center/cover}
  main{padding:22px 20px} h1{font-size:29px;line-height:1.12;letter-spacing:-.03em;margin:0 0 12px} p{font-size:17px;line-height:1.55;color:#3c4452;margin:0 0 14px}
  .pf-root,.pf-root *{animation:none!important;transition:none!important}
</style></head><body><div class="phone-nav">The Field Guide<span class="phone-menu"></span></div><div class="phone-pic"></div><main><h1>How to choose a tent for wet weather</h1><p>Look for a sewn-in groundsheet, taped seams and a porch deep enough for boots.</p><p>Pitch it once at home first. You will find the missing peg before the rain does.</p><p>Then check the weight. A tent you leave behind keeps nobody dry.</p></main></body></html>`;

async function capturePhones(browser, origin) {
  const runtime = fs.readFileSync(path.join(root, "popuploom.js"), "utf8");
  const { loadCatalog } = require("./lib/catalog.cjs");
  const byId = Object.fromEntries(loadCatalog().templates.map((t) => [t.id, t]));
  const rows = readRows();
  const shots = [];
  for (const phone of PHONES) {
    const page = await browser.newPage();
    await page.setBypassCSP(true);
    await page.setViewport({ width: PHONE.w, height: PHONE.h, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await page.goto(origin + "/robots.txt", { waitUntil: "domcontentloaded" });
    await page.setContent(PHONE_PAGE(origin), { waitUntil: "load" });
    await page.addScriptTag({ content: runtime });
    await page.evaluate(async (cfg, o) => {
      const local = (n) => { for (const k of Object.keys(n)) { if (typeof n[k] === "string" && n[k].startsWith("@assets/")) n[k] = o + "/assets/" + n[k].slice(8); else if (n[k] && typeof n[k] === "object") local(n[k]); } };
      local(cfg);
      cfg.sticky = { enabled: false };
      window.PopupLoom.show(cfg);
      await Promise.all(Array.from(document.images).map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; })));
      if (document.activeElement) document.activeElement.blur();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    }, JSON.parse(JSON.stringify(byId[phone.tpl].cfg)), origin);
    const png = await page.screenshot({ type: "png" });
    await page.close();
    const row = rows.find((r) => r.template_id === phone.tpl && +r.screen_width === PHONE.w && +r.screen_height === PHONE.h);
    if (!row) throw new Error("no measured size for " + phone.tpl + "; run scripts/measure-popup-sizes.cjs");
    shots.push({ label: phone.label, covered: Math.round(+row.screen_covered_percent), src: "data:image/png;base64," + Buffer.from(png).toString("base64") });
  }
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 750, deviceScaleFactor: 2 });
  await page.setContent(`<style>
    body{margin:0;width:1200px;height:750px;background:#f3efe6;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1c2026;display:grid;grid-template-columns:1fr 1fr;align-items:center}
    .side{display:flex;align-items:center;gap:34px;justify-content:center}
    .phone{width:300px;height:649px;border-radius:40px;border:9px solid #14171c;overflow:hidden;box-shadow:0 24px 60px rgba(28,32,38,.22);background:#fff;flex:none}
    .phone img{width:300px;height:649px;display:block}
    .note{width:178px}.note b{display:block;font-size:66px;line-height:1;letter-spacing:-.05em}.note span{display:block;font-size:20px;line-height:1.35;margin-top:10px;color:#3c4452}.note i{font-style:normal;display:block;font-size:22px;font-weight:700;margin-bottom:14px}
  </style>${shots.map((s) => `<div class="side"><div class="phone"><img src="${s.src}"></div><div class="note"><i>${s.label}</i><b>${s.covered}%</b><span>of the phone screen covered</span></div></div>`).join("")}`, { waitUntil: "load" });
  return page.screenshot({ type: "png" });
}

async function save(png, name) {
  await sharp(png).resize(1200, 750).webp({ quality: 84 }).toFile(path.join(out, "scene-" + name + ".webp"));
  await sharp(png).resize(600, 375).webp({ quality: 80 }).toFile(path.join(out, "scene-" + name + "-600.webp"));
  await sharp(png).resize(1200, 750).jpeg({ quality: 86, mozjpeg: true }).toFile(path.join(out, "scene-" + name + ".jpg"));
}

const only = process.argv.slice(2);
const unknown = only.filter((n) => n !== "phones" && !SCENES[n]);
if (unknown.length) throw new Error("Unknown scene: " + unknown.join(", "));
const wanted = (name) => !only.length || only.includes(name);

(async () => {
  process.env.NODE_ENV = process.env.NODE_ENV || "development";
  const app = require(path.join(root, "server", "index.js"));
  const server = await new Promise((r) => { const s = http.createServer(app).listen(0, "127.0.0.1", () => r(s)); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  let n = 0;
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1.5 });
    await page.goto(origin + "/studio.html?tpl=blank", { waitUntil: "networkidle0", timeout: 60000 });
    await page.evaluate((css) => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); }, CSS);
    for (const [name, sc] of Object.entries(SCENES)) {
      if (!wanted(name)) continue;
      await page.evaluate((scene) => {
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;overflow:hidden";
        const cap = document.createElement("div");
        cap.id = "cap";
        cap.className = "pf-stage tpl-canvas";
        cap.style.background = scene.bg;
        cap.innerHTML = scene.html;
        document.body.appendChild(cap);
        const cfg = PF.cfgFor(scene.tpl);
        if (scene.cfg && scene.cfg.content) Object.assign(cfg.content, scene.cfg.content);
        window.__inst = PopupLoom.preview(cap, cfg);
      }, sc);
      await page.evaluate(() => Promise.all(Array.from(document.images).concat([]).map((img) => img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
      await new Promise((r) => setTimeout(r, 700));
      const png = await (await page.$("#cap")).screenshot({ type: "png" });
      await save(png, name);
      n++;
    }
    if (wanted("phones")) { await save(await capturePhones(browser, origin), "phones"); n++; }
  } finally {
    await browser.close();
    server.close();
  }
  console.log("captured " + n + " guide hero scenes into assets/guides");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
