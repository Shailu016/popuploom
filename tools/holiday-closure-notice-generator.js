/* tools/holiday-closure-notice-generator.js — a closure notice that appears
   and disappears by date, plus matching email and sign wording. Shared parts
   are in notice-kit.js. */
(function () {
  "use strict";
  var kit = window.NoticeKit, $ = kit && kit.$;
  if (!kit || !$("cn-form")) return;
  var noticeBox = kit.noticeBox;

  function noticeBar(c, parent, closed) {
    var host = document.createElement("div");
    var root = host.attachShadow({ mode: "open" });
    var style = document.createElement("style");
    style.textContent =
      ".bar{box-sizing:border-box;" + (c.place === "bottom" ? "position:fixed;left:0;right:0;bottom:0;z-index:2147483000;" : "position:relative;") +
      "padding:12px 56px 12px 16px;background:" + c.accent + ";color:" + c.accentText + ";font:15px/1.5 system-ui,sans-serif;text-align:center}" +
      "strong{margin-right:8px}" +
      "button{position:absolute;right:6px;top:50%;width:44px;height:44px;margin-top:-22px;border:0;background:transparent;color:inherit;font-size:22px;cursor:pointer}" +
      "button:focus-visible{outline:3px solid currentColor;outline-offset:-4px}";
    var bar = document.createElement("div");
    bar.className = "bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Closure notice");
    var title = document.createElement("strong");
    title.textContent = c.title;
    var text = document.createElement("span");
    text.textContent = c.text;
    var x = document.createElement("button");
    x.type = "button";
    x.setAttribute("aria-label", "Close this notice");
    x.textContent = "\u00d7";
    x.onclick = function () { host.remove(); closed(); };
    bar.append(title, text, x);
    root.append(style, bar);
    parent.insertBefore(host, parent.firstChild);
  }

  function noticePopup(c, closed) {
    if (typeof HTMLDialogElement === "undefined") return;
    var ui = noticeBox(c);
    ui.add(ui.add(ui.box, "div", "", "row"), "button", c.button, "btn main").onclick = ui.remove;
    ui.box.addEventListener("close", function () { ui.remove(); closed(); });
    ui.box.showModal();
  }

  function closureNotice(c) {
    var now = Date.now();
    if (now < Date.parse(c.showFrom) || now >= Date.parse(c.showUntil)) return;
    var key = "closure-notice-" + c.showUntil;
    try { if (sessionStorage.getItem(key)) return; } catch (e) {}
    function closed() { try { sessionStorage.setItem(key, "1"); } catch (e) {} }
    if (c.place === "popup") noticePopup(c, closed);
    else noticeBar(c, document.body, closed);
  }

  /* ---------- dates and wording ---------- */
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function two(n) { return String(n).padStart(2, "0"); }
  function day(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    return m ? new Date(+m[1], m[2] - 1, +m[3]) : null;
  }
  function plus(d, days) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days); }
  function short(d) { return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function long(d) { return DAYS[d.getDay()] + " " + short(d); }
  function field(d) { return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
  // The owner's own offset stays readable in the code: 2026-12-24T09:00:00+05:30
  function stamp(d) {
    var o = -d.getTimezoneOffset(), a = Math.abs(o);
    return field(d) + "T" + two(d.getHours()) + ":" + two(d.getMinutes()) + ":00" + (o < 0 ? "-" : "+") + two(Math.floor(a / 60)) + ":" + two(a % 60);
  }
  var WHO = {
    office: { is: "Our office is closed", sign: "Closed", late: "We will reply after that." },
    shop: { is: "Our shop is closed", sign: "Closed", late: "We will reply after that." },
    support: { is: "Our support team is away", sign: "Support is closed", late: "We will answer every message after that." },
    orders: { is: "We are not sending orders", sign: "No deliveries", late: "Orders placed before then are sent after we return." }
  };

  function facts() {
    var from = day($("cn-from").value), open = day($("cn-open").value);
    if (!from || !open) return { error: "Pick the first closed day and the day you open again." };
    if (open <= from) return { error: "The day you open again must be after the first closed day." };
    var last = plus(open, -1), who = WHO[$("cn-who").value] || WHO.office;
    var why = $("cn-why").value.trim(), urgent = $("cn-urgent").value.trim(), time = /^\d{2}:\d{2}$/.test($("cn-time").value) ? $("cn-time").value : "";
    var one = +last === +from;
    var span = one ? "on " + long(from) : "from " + long(from) + " to " + long(last);
    var back = long(open) + " " + open.getFullYear() + (time ? " at " + time : "");
    return {
      who: who, why: why, urgent: urgent, one: one, from: from, last: last, open: open, time: time, back: back,
      title: who.sign + " " + (one ? "on " + short(from) : (from.getMonth() === last.getMonth() ? from.getDate() : short(from)) + " to " + short(last)),
      closed: who.is + (why ? " for " + why : "") + " " + span + "."
    };
  }

  var edited = false;
  function read() {
    var f = facts();
    if (f.error) return f;
    if (!edited) {
      $("cn-title").value = f.title;
      $("cn-text").value = f.closed + " We are back on " + f.back + "." + (f.urgent ? " " + f.urgent : "");
    }
    var look = kit.look("cn"), until = new Date(+f.open);
    if (f.time) until.setHours(+f.time.slice(0, 2), +f.time.slice(3));
    return {
      showFrom: stamp(plus(f.from, -(Number($("cn-before").value) || 0))),
      showUntil: stamp(until),
      place: $("cn-place").value,
      title: $("cn-title").value,
      text: $("cn-text").value,
      button: "OK",
      background: look.background, color: look.color, accent: look.accent, accentText: look.accentText
    };
  }
  function wording(settings) {
    var f = facts();
    var email = $("cn-email"), sign = $("cn-sign");
    if (settings.error) { email.textContent = sign.textContent = settings.error; return; }
    email.textContent = "Subject: " + f.title + "\n\nThank you for your message.\n\n" + f.closed + " We are back on " + f.back + ". " + f.who.late +
      (f.urgent ? "\n\n" + f.urgent : "") + "\n\nKind regards,\n[Your name]";
    sign.textContent = f.who.sign.toUpperCase() + (f.why ? "\nfor " + f.why : "") + "\n\n" + long(f.from) + (f.one ? "" : " to " + long(f.last)) +
      "\n\nBack on " + f.back + (f.urgent ? "\n\n" + f.urgent : "");
  }

  function dates() {
    edited = false;
    var today = new Date();
    $("cn-from").value = field(plus(today, 7));
    $("cn-open").value = field(plus(today, 10));
  }
  ["cn-title", "cn-text"].forEach(function (id) { $(id).addEventListener("input", function () { edited = true; }); });
  document.querySelectorAll("[data-cn-copy]").forEach(function (button) {
    button.addEventListener("click", function () {
      kit.copy($(button.getAttribute("data-cn-copy")).textContent, $(button.getAttribute("data-cn-copy") + "-status"), "Copied.");
    });
  });

  dates();
  kit.wire("cn", {
    read: read,
    code: function (settings) {
      var popup = settings.place === "popup";
      return kit.snippet("Closure notice: shows and hides itself by date.", settings,
        popup ? [noticeBox, noticePopup, closureNotice] : [noticeBar, closureNotice], "closureNotice(settings);");
    },
    after: wording,
    reset: dates,
    preview: function (settings) {
      var spot = $("cn-preview");
      spot.textContent = "";
      if (settings.place === "popup") noticePopup(settings, function () {});
      else noticeBar(Object.assign({}, settings, { place: "top" }), spot, function () {});
    }
  });
})();
