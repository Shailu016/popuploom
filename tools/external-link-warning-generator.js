/* tools/external-link-warning-generator.js — a "you are leaving our website"
   warning on links to other sites. Shared parts are in notice-kit.js. */
(function () {
  "use strict";
  var kit = window.NoticeKit, $ = kit && kit.$;
  if (!kit || !$("lw-form")) return;
  var noticeBox = kit.noticeBox;

  function leavingPopup(c, link, newTab) {
    var ui = noticeBox({
      title: c.title, text: c.text.split("{site}").join(link.hostname),
      background: c.background, color: c.color, accent: c.accent, accentText: c.accentText
    });
    if (c.showAddress) ui.add(ui.box, "p", link.href).style.opacity = ".8";
    var row = ui.add(ui.box, "div", "", "row");
    var go = ui.add(row, "a", c.leave, "btn main");
    go.href = link.href;
    if (newTab) go.target = "_blank";
    go.rel = "noopener";
    ui.add(row, "button", c.stay, "btn").onclick = ui.remove;
    go.addEventListener("click", function () { setTimeout(ui.remove, 0); });
    ui.box.addEventListener("close", ui.remove);
    ui.box.showModal();
  }

  function leavingWarning(c) {
    if (typeof HTMLDialogElement === "undefined") return;
    function isOtherSite(link) {
      if (!/^https?:$/.test(link.protocol)) return false;
      var host = link.hostname.toLowerCase();
      return ![location.hostname].concat(c.trustedSites).some(function (site) {
        site = site.toLowerCase().replace(/^www\./, "");
        return host === site || host.slice(-site.length - 1) === "." + site;
      });
    }
    document.addEventListener("click", function (event) {
      var link = event.target.closest ? event.target.closest("a[href]") : null;
      if (!link || event.defaultPrevented || link.classList.contains("no-warning") || !isOtherSite(link)) return;
      event.preventDefault();
      leavingPopup(c, link, link.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey);
    });
  }

  function hosts(v) {
    return String(v || "").split(/[\s,]+/).map(function (s) {
      return s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#:].*$/, "").replace(/^www\./, "");
    }).filter(function (s, i, all) { return /^[^\s]+\.[^\s.]+$/.test(s) && all.indexOf(s) === i; });
  }

  function read() {
    var look = kit.look("lw");
    return {
      title: $("lw-title").value || "You are leaving our website",
      text: $("lw-text").value,
      showAddress: $("lw-address").checked,
      leave: $("lw-go").value || "Continue",
      stay: $("lw-stay").value || "Stay here",
      trustedSites: hosts($("lw-trusted").value),
      background: look.background, color: look.color, accent: look.accent, accentText: look.accentText
    };
  }

  document.querySelectorAll("[data-lw-example]").forEach(function (button) {
    button.addEventListener("click", function () {
      $("lw-text").value = $(button.getAttribute("data-lw-example")).textContent;
      $("lw-text").dispatchEvent(new Event("input", { bubbles: true }));
      $("lw-text").focus();
    });
  });

  kit.wire("lw", {
    read: read,
    code: function (settings) { return kit.snippet("Leaving-site warning.", settings, [noticeBox, leavingPopup, leavingWarning], "leavingWarning(settings);"); },
    preview: function (settings) {
      var link = document.createElement("a");
      link.href = "https://www.example.com/partner-page";
      leavingPopup(settings, link, true);
    }
  });
})();
