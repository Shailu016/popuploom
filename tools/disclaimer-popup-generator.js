/* tools/disclaimer-popup-generator.js — a popup visitors must accept before
   they can use the page. Shared parts are in notice-kit.js. */
(function () {
  "use strict";
  var kit = window.NoticeKit, $ = kit && kit.$;
  if (!kit || !$("dp-form")) return;
  var noticeBox = kit.noticeBox;

  function disclaimerPopup(c) {
    if (typeof HTMLDialogElement === "undefined") return;
    var key = "disclaimer-" + c.version;
    function store() { return c.rememberDays ? localStorage : sessionStorage; }
    try { if (Number(store().getItem(key)) > Date.now()) return; } catch (e) {}

    var ui = noticeBox(c), box = ui.box, accepted = false, tick = null;
    if (c.linkUrl) {
      var link = ui.add(ui.add(box, "p"), "a", c.linkText || c.linkUrl);
      link.href = c.linkUrl;
      link.target = "_blank";
      link.rel = "noopener";
      link.style.color = "inherit";
    }
    if (c.checkbox) {
      var label = ui.add(box, "label");
      tick = ui.add(label, "input");
      tick.type = "checkbox";
      ui.add(label, "span", c.checkbox);
    }
    var row = ui.add(box, "div", "", "row");
    var yes = ui.add(row, "button", c.accept, "btn main");
    var no = ui.add(row, "button", c.decline, "btn");
    var message = ui.add(box, "p");
    message.setAttribute("role", "alert");
    message.style.margin = "14px 0 0";

    yes.onclick = function () {
      if (tick && !tick.checked) {
        message.textContent = c.tickFirst;
        tick.focus();
        return;
      }
      accepted = true;
      try { store().setItem(key, String(Date.now() + (c.rememberDays || 1) * 86400000)); } catch (e) {}
      ui.remove();
    };
    no.onclick = function () {
      if (c.declineUrl) location.href = c.declineUrl;
      else message.textContent = c.declined;
    };
    // Escape must not count as accepting.
    box.addEventListener("cancel", function (event) { event.preventDefault(); });
    box.addEventListener("close", function () { if (!accepted) box.showModal(); });
    box.showModal();
  }

  function read() {
    var look = kit.look("dp");
    return {
      version: 1,
      title: $("dp-title").value || "Before you continue",
      text: $("dp-text").value,
      linkText: $("dp-link").value,
      linkUrl: kit.safeHref($("dp-href").value),
      checkbox: $("dp-check").checked ? $("dp-tick").value || "I have read and understood this" : "",
      tickFirst: "Please tick the box first.",
      accept: $("dp-yes").value || "I agree",
      decline: $("dp-no").value || "I do not agree",
      declineUrl: kit.safeHref($("dp-away").value),
      declined: "You need to agree before you can use this website.",
      rememberDays: Number($("dp-days").value) || 0,
      hidePage: $("dp-hide").checked,
      background: look.background, color: look.color, accent: look.accent, accentText: look.accentText
    };
  }

  // The examples further down the page fill the form.
  document.querySelectorAll("[data-dp-example]").forEach(function (button) {
    button.addEventListener("click", function () {
      var block = $(button.getAttribute("data-dp-example"));
      $("dp-title").value = block.querySelector("[data-title]").textContent;
      $("dp-text").value = block.querySelector("[data-text]").textContent;
      $("dp-title").dispatchEvent(new Event("input", { bubbles: true }));
      $("dp-title").focus();
    });
  });

  kit.wire("dp", {
    read: read,
    code: function (settings) { return kit.snippet("Disclaimer popup.", settings, [noticeBox, disclaimerPopup], "disclaimerPopup(settings);"); },
    after: function () { $("dp-tick-field").hidden = !$("dp-check").checked; },
    preview: function (settings) {
      try { sessionStorage.removeItem("disclaimer-preview"); } catch (e) {}
      disclaimerPopup(Object.assign({}, settings, {
        version: "preview", rememberDays: 0, declineUrl: "",
        declined: settings.declineUrl ? "On your website this button opens " + settings.declineUrl : settings.declined
      }));
    }
  });
})();
