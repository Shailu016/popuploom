/* The popup size data set: which screens are measured, how a template maps to a
   layout, and the per-layout ranges read back from assets/data/popup-sizes.csv.
   Shared by scripts/measure-popup-sizes.cjs and the test that keeps the size
   guide in step with the data. */
const fs = require("fs");
const path = require("path");

const FILE = path.join(path.resolve(__dirname, "..", ".."), "assets", "data", "popup-sizes.csv");

/* The space a page gets, in CSS pixels. 360 x 640 stands for a small phone with
   the browser's own bars showing. */
const SCREENS = [
  { kind: "desktop", w: 1920, h: 1080 },
  { kind: "desktop", w: 1440, h: 900 },
  { kind: "desktop", w: 1366, h: 768 },
  { kind: "tablet", w: 768, h: 1024 },
  { kind: "phone", w: 414, h: 896 },
  { kind: "phone", w: 390, h: 844 },
  { kind: "phone", w: 360, h: 800 },
  { kind: "phone", w: 360, h: 640 }
];

const LAYOUTS = ["Centred popup", "Image beside text", "Corner popup", "Bar", "Full screen"];

function layoutOf(template) {
  const cfg = template.cfg, placement = String(cfg.placement || "modal");
  if (placement === "topbar" || placement === "bottombar") return "Bar";
  if (placement === "fullscreen") return "Full screen";
  if (placement.indexOf("slide:") === 0) return "Corner popup";
  return /^split/.test((cfg.theme && cfg.theme.layout) || "") ? "Image beside text" : "Centred popup";
}

function readRows() {
  const lines = fs.readFileSync(FILE, "utf8").trim().split(/\r?\n/);
  const names = lines.shift().split(",");
  return lines.map((line) => {
    const cells = Array.from(line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)).map((m) => m[1].replace(/^"|"$/g, "").replace(/""/g, '"'));
    return Object.fromEntries(names.map((name, i) => [name, cells[i]]));
  });
}

const range = (values, unit) => {
  const min = Math.min(...values), max = Math.max(...values);
  return (min === max ? String(min) : min + " to " + max) + unit;
};

/* One row per layout and screen: the ranges a reader sees in the guide. */
function summarise() {
  const rows = readRows(), out = [];
  for (const layout of LAYOUTS) {
    for (const s of SCREENS) {
      const group = rows.filter((r) => r.layout === layout && +r.screen_width === s.w && +r.screen_height === s.h);
      if (!group.length) continue;
      out.push({
        layout, screen: s.w + "x" + s.h, count: group.length,
        width: range(group.map((r) => +r.popup_width), "px"),
        height: range(group.map((r) => +r.popup_height), "px"),
        covered: range(group.map((r) => Math.round(+r.screen_covered_percent)), "%"),
        tooTall: group.filter((r) => +r.popup_height > s.h).length
      });
    }
  }
  return out;
}

module.exports = { FILE, SCREENS, LAYOUTS, layoutOf, readRows, summarise };
