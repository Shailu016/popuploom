/* tools/popup-size-checker.js — the size checker on guides/popup-size-design.html.
   Works out whether a popup fits a screen and how much of it the popup covers.
   Everything runs in the page: no network calls, nothing stored. */
(function () {
  "use strict";

  var form = document.getElementById("ps-form");
  if (!form) return;

  function $(id) { return document.getElementById(id); }
  /* 0 means there is no usable number in the field yet. */
  function size(id) {
    var n = Math.round(Number($(id).value));
    return isFinite(n) && n > 0 ? n : 0;
  }
  /* The same limits as the CSS on the page: 92% of the width, 88% of the height. */
  var MAX_W = 0.92, MAX_H = 0.88;

  function read() {
    var screen = $("ps-screen").value.split("x").map(Number);
    return { w: size("ps-w"), h: size("ps-h"), sw: screen[0], sh: screen[1] };
  }

  function verdict(c) {
    if (c.w > c.sw) return "Too wide. The popup is " + (c.w - c.sw) + "px wider than this screen, so part of it is cut off.";
    if (c.h > c.sh) return "Too tall. The popup is " + (c.h - c.sh) + "px taller than this screen, so the close button or the main button can end up out of reach.";
    // A full-width bar is meant to touch both sides, so only its height matters.
    var bar = c.w === c.sw && c.h <= c.sh * 0.25;
    if (c.w > c.sw * MAX_W && !bar) return "It fits, but it almost touches the sides. Leave some of the page visible around it.";
    if (c.h > c.sh * MAX_H) return "It fits, but only just. Browser bars take part of the screen, so shorten the text or drop the image.";
    return "It fits this screen.";
  }

  function covered(c) {
    return 100 * Math.min(c.w, c.sw) * Math.min(c.h, c.sh) / (c.sw * c.sh);
  }

  function draw(c) {
    var stage = $("ps-stage"), box = $("ps-box"), k = Math.min(260 / c.sw, 220 / c.sh);
    stage.style.width = Math.round(c.sw * k) + "px";
    stage.style.height = Math.round(c.sh * k) + "px";
    box.style.width = Math.round(Math.min(c.w, 4000) * k) + "px";
    box.style.height = Math.round(Math.min(c.h, 4000) * k) + "px";
  }

  function render() {
    var c = read(), pct = covered(c);
    draw(c);
    if (!c.w || !c.h) {
      $("ps-verdict").textContent = "Enter a width and a height in pixels.";
      $("ps-cover").textContent = $("ps-space").textContent = "-";
      return;
    }
    $("ps-verdict").textContent = verdict(c);
    $("ps-cover").textContent = (pct < 10 ? pct.toFixed(1) : Math.round(pct)) + "% of the screen";
    $("ps-space").textContent = c.w > c.sw ? "none" : Math.floor((c.sw - c.w) / 2) + "px on each side";
    $("ps-css").textContent = ".popup {\n  width: min(" + c.w + "px, 92vw);\n  max-height: 88vh;\n  overflow: auto;\n}";
  }

  form.addEventListener("input", render);
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  render();
})();
