/* tools/notice-kit.js — shared by the closure, disclaimer and leaving-site
   generators. The preview runs the same functions whose source goes into the
   snippet, so what you see is what the copied code does. No network calls. */
(function () {
  "use strict";

  /* ---------- goes into the snippet, so it must not use anything outside itself ---------- */

  function noticeBox(c) {
    // A shadow root keeps the site's styles out of the popup, and the popup's out of the site.
    var host = document.createElement("div");
    var root = host.attachShadow({ mode: "open" });
    function add(parent, tag, text, name) {
      var el = document.createElement(tag);
      if (text) el.textContent = text;
      if (name) el.className = name;
      parent.appendChild(el);
      return el;
    }
    add(root, "style",
      "*{box-sizing:border-box}" +
      "dialog{width:480px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;margin:auto;padding:26px;border:0;border-radius:16px;background:" + c.background + ";color:" + c.color + ";font:16px/1.55 system-ui,sans-serif;text-align:left}" +
      "dialog::backdrop{background:" + (c.hidePage ? c.background : "rgba(10,12,18,.72)") + "}" +
      "h2{margin:0 0 10px;font-size:22px;line-height:1.25}" +
      "p{margin:0 0 16px;white-space:pre-line;overflow-wrap:anywhere}" +
      "p:empty{display:none}" +
      "label{display:flex;gap:10px;align-items:flex-start;margin:0 0 16px;cursor:pointer}" +
      "input{flex:none;width:20px;height:20px;margin:2px 0 0;accent-color:" + c.accent + "}" +
      ".row{display:flex;flex-wrap:wrap;gap:10px}" +
      ".btn{flex:1 1 150px;min-height:46px;padding:11px 16px;border:1px solid currentColor;border-radius:10px;background:transparent;color:inherit;font:600 15px/1.4 system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}" +
      ".main{border-color:" + c.accent + ";background:" + c.accent + ";color:" + c.accentText + "}" +
      ".btn:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid " + c.accent + ";outline-offset:3px}");
    var box = add(root, "dialog");
    add(box, "h2", c.title).id = "title";
    add(box, "p", c.text).id = "text";
    box.setAttribute("aria-labelledby", "title");
    box.setAttribute("aria-describedby", "text");
    document.body.appendChild(host);
    // The page behind does not scroll while the popup is open.
    var page = document.documentElement, overflow = page.style.overflow;
    page.style.overflow = "hidden";
    return {
      box: box,
      add: add,
      remove: function () {
        page.style.overflow = overflow;
        if (box.open) box.close();
        host.remove();
      }
    };
  }

  /* ---------- page helpers ---------- */

  function $(id) { return document.getElementById(id); }
  function hex(id, fallback) {
    var v = String($(id).value || "");
    return /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback;
  }
  function safeHref(v) {
    v = String(v || "").trim();
    return /^(https?:\/\/|\/(?!\/))/i.test(v) ? v : "";
  }
  // Black or white, whichever reads better on the chosen colour (WCAG contrast).
  function inkOn(color) {
    var l = [1, 3, 5].map(function (i) {
      var v = parseInt(color.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] > 0.179 ? "#111111" : "#ffffff";
  }
  function look(prefix) {
    var dark = $(prefix + "-theme").value === "dark";
    var accent = hex(prefix + "-accent", "#1d4ed8");
    return { background: dark ? "#15171e" : "#ffffff", color: dark ? "#f3f4f6" : "#15171e", accent: accent, accentText: inkOn(accent) };
  }
  // Settings first, in plain JSON, so they can be changed later without this page.
  function snippet(comment, settings, functions, start) {
    var json = JSON.stringify(settings, null, 2)
      .replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029").replace(/\n/g, "\n  ");
    return ["<script>", "/* " + comment + " Change the settings; the rest can stay as it is. */", "(function () {",
      "  var settings = " + json + ";", "",
      functions.map(function (f) { return "  " + f.toString().replace(/\r\n/g, "\n"); }).join("\n\n"), "",
      "  function start() { " + start + " }",
      '  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);',
      "})();", "</" + "script>"].join("\n");
  }
  function copy(text, status, done) {
    var fail = function () { status.textContent = "Copy failed. Select the text and copy it by hand."; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { status.textContent = done; }, fail);
    else fail();
  }
  /* Wires one generator page. read() returns the settings, or {error} when the
     form cannot produce working code yet. */
  function wire(prefix, page) {
    var form = $(prefix + "-form"), status = $(prefix + "-status"), output = $(prefix + "-output"), code = "";
    function render() {
      var settings = page.read();
      code = settings.error ? "" : page.code(settings);
      output.textContent = code || settings.error;
      if (settings.error) status.textContent = settings.error;
      else if (status.textContent) status.textContent = "";
      if (page.after) page.after(settings);
    }
    form.addEventListener("input", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); });
    $(prefix + "-copy").addEventListener("click", function () {
      if (code) copy(code, status, "Copied. Paste it before the closing body tag.");
    });
    $(prefix + "-try").addEventListener("click", function () {
      var settings = page.read();
      if (settings.error) return;
      if (typeof HTMLDialogElement === "undefined") { status.textContent = "This browser is too old to show the preview."; return; }
      page.preview(settings);
    });
    $(prefix + "-reset").addEventListener("click", function () {
      form.reset();
      if (page.reset) page.reset();
      render();
    });
    render();
  }

  window.NoticeKit = { $: $, noticeBox: noticeBox, safeHref: safeHref, look: look, snippet: snippet, copy: copy, wire: wire };
})();
