/* tools/popup-code-demos.js — "Try it" and "Copy" buttons on guides/popup-html-css-javascript.html.
   The demos use the same browser calls as the code printed on the page. Nothing is sent or stored. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var on = function (el, type, fn) { if (el) el.addEventListener(type, fn); };

  ["box", "form"].forEach(function (name) {
    var dialog = $("demo-" + name);
    if (!dialog || !dialog.showModal) return;
    on($("try-" + name), "click", function () { dialog.showModal(); });
    on(dialog.querySelector(".pd-close"), "click", function () { dialog.close(); });
    on(dialog, "click", function (event) { if (event.target === dialog) dialog.close(); });
  });

  var form = $("demo-form-fields"), status = $("demo-form-status");
  on(form, "submit", function (event) {
    event.preventDefault();
    form.hidden = true;
    status.textContent = "This is the thank-you message. The demo sent nothing.";
  });
  on($("demo-form"), "close", function () {
    form.reset();
    form.hidden = false;
    status.textContent = "";
  });

  on($("try-corner"), "click", function () {
    var corner = $("demo-corner");
    if (corner && !corner.open) corner.show();
  });

  on($("try-window"), "click", function () {
    var url = "/guides/popup-size-design.html";
    if (!window.open(url, "popup-size-guide", "popup,width=480,height=640")) location.href = url;
  });

  document.querySelectorAll("pre.pl-code").forEach(function (pre) {
    var box = pre.parentNode, button = document.createElement("button");
    if (!box.classList.contains("pl-codebox")) return;
    button.type = "button";
    button.className = "pl-copybtn";
    button.textContent = "Copy";
    button.setAttribute("aria-label", "Copy this code");
    button.addEventListener("click", function () {
      var say = function (text) {
        button.textContent = text;
        setTimeout(function () { button.textContent = "Copy"; }, 1800);
      };
      var select = function () {
        var range = document.createRange(), picked = getSelection();
        range.selectNodeContents(pre);
        picked.removeAllRanges();
        picked.addRange(range);
        say("Selected");
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(pre.textContent).then(function () { say("Copied"); }, select);
      } else select();
    });
    box.appendChild(button);
  });
})();
