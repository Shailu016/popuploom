/* My popups. A page of its own so that no advertising loads beside account
   data: it is not on the allowlist in shared/ad-pages.js. */
(function () {
  "use strict";
  var toastEl = document.getElementById("toast");
  window.toast = function (msg, ok) {
    toastEl.textContent = msg;
    toastEl.className = "toast show" + (ok ? " ok" : "");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.className = "toast"; }, 2400);
  };

  /* ---------- dashboard ---------- */
  var dashRequest = 0;
  async function refreshDash() {
    var request = ++dashRequest;
    try {
    var list = (await PF.store.loadAll()).sort(function (a, b) { return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime(); });
    // fetch submission counts in parallel
    await Promise.all(list.map(async function (w) {
      if (!PF.auth.isAuthed()) {
        try { w.submissions = await PF.store.submissions(w.id); } catch (e) { w.submissions = []; }
      }
    }));
    if (request !== dashRequest) return;
    var empty = document.getElementById("dashEmpty");
    var table = document.getElementById("dashTable");
    var rows = document.getElementById("dashRows");
    if (!list.length) { empty.style.display = "block"; table.style.display = "none"; return; }
    empty.style.display = "none"; table.style.display = "table";
    rows.innerHTML = "";
    list.forEach(function (w) {
      var t = PF.templates.find(function (x) { return x.id === (w.cfg && w.cfg.template || "blank"); });
      var subs = PF.auth.isAuthed() ? Number(w.submissionCount) || 0 : (w.submissions || []).length;
      var tr = document.createElement("tr");
      tr.innerHTML =
        "<td><b>" + esc(w.name) + "</b>" + scheduleNote(w.cfg && w.cfg.schedule) + "</td>" +
        "<td>" + esc((t && t.name) || (w.cfg && w.cfg.template) || "custom") + "</td>" +
        "<td><span class='pill live'>" + (PF.auth.isAuthed() ? "cloud" : "local") + "</span></td>" +
        "<td><b>" + (Number(w.viewCount) || 0) + "</b></td>" +
        "<td>" + subs + "</td>" +
        "<td>" + new Date(w.updatedAt || 0).toLocaleDateString() + "</td>" +
        "<td style='text-align:right;white-space:nowrap'>" +
        "<button class='btn small' data-leads='" + esc(w.id) + "'>Leads</button> " +
        "<button class='btn small' data-edit='" + esc(w.id) + "'>Edit</button> " +
        "<button class='btn small' data-copy='" + esc(w.id) + "'>Install code</button> " +
        "<button class='btn small danger' data-del='" + esc(w.id) + "'>Delete</button></td>";
      rows.appendChild(tr);
    });
    } catch (e) { toast("Could not load your popups: " + e.message, false); }
  }
  document.getElementById("dashWrap").addEventListener("click", async function (e) {
    var ed = e.target.closest("[data-edit]");
    var cp = e.target.closest("[data-copy]");
    var dl = e.target.closest("[data-del]");
    var lead = e.target.closest("[data-leads]");
    if (lead) location.href = "/leads.html?id=" + encodeURIComponent(lead.getAttribute("data-leads"));
    if (ed) location.href = "/studio.html?id=" + ed.getAttribute("data-edit");
    if (cp) {
      if (!PF.auth.isAuthed()) {
        toast("Create a free account to get this popup's install code", false);
        if (window.openAuthModal) window.openAuthModal();
        return;
      }
      copyToClipboard(PF.snippet(cp.getAttribute("data-copy")));
      toast("Install code copied. Paste it once before </body>", true);
    }
    if (dl) {
      try {
      if (confirm("Delete this saved popup? This can't be undone.")) {
        await PF.store.remove(dl.getAttribute("data-del"));
        refreshDash();
        toast("Deleted", true);
      }
      } catch (err) { toast(err.message || "Delete failed", false); }
    }
  });
  document.getElementById("btnExportLeads").onclick = async function () {
    var btn = document.getElementById("btnExportLeads");
    var label = btn.textContent;
    if (!PF.auth.isAuthed()) { toast("Sign in to export captured leads", false); return; }
    btn.disabled = true;
    try {
      btn.textContent = "Preparing leads…";
      var rows = await PF.leads.all(function (count) {
        btn.textContent = "Preparing " + count + " leads…";
      });
      if (!rows.length) { toast("No leads captured yet", false); return; }
      var url = URL.createObjectURL(new Blob([PF.leads.csv(rows)], { type: "text/csv;charset=utf-8" }));
      var a = document.createElement("a");
      a.href = url;
      a.download = "popuploom-leads-all-" + new Date().toISOString().slice(0, 10) + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("Exported " + rows.length + " leads", true);
    } catch (err) {
      toast(err.message || "Could not export leads", false);
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  };
  document.getElementById("btnExportAll").onclick = async function () {
    var data = JSON.stringify(await PF.store.loadAll(), null, 2);
    var blob = new Blob([data], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "popuploom-widgets-backup.json";
    a.click();
    toast("Backup downloaded", true);
  };
  document.getElementById("btnImport").onclick = function () {
    var input = document.createElement("input");
    input.type = "file"; input.accept = ".json,application/json";
    input.onchange = async function () {
      var f = input.files[0]; if (!f) return;
      f.text().then(async function (txt) {
        try {
          var list = JSON.parse(txt);
          if (!Array.isArray(list) || list.length > 200) throw new Error("bad file");
          for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].cfg) {
              // A recovered backup creates copies; it must never overwrite a
              // newer draft or account-owned widget with a matching old ID.
              var imported = JSON.parse(JSON.stringify(list[i]));
              imported.id = PF.uid();
              await PF.store.save(imported);
            }
          }
          refreshDash();
          toast("Imported " + list.length + " widget(s)", true);
        } catch (err) { toast("Couldn't read that file", false); }
      });
    };
    input.click();
  };

  /* helpers */
  function scheduleNote(s) {
    if (!s || (!s.start && !s.end)) return "";
    var now = Date.now(), at = function (v) { return new Date(v).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }); };
    var text = s.end && now >= Date.parse(s.end) ? "Ended " + at(s.end)
      : s.start && now < Date.parse(s.start) ? "Starts " + at(s.start)
      : s.end ? "Ends " + at(s.end) : "";
    return text ? "<div class='mut' style='font-size:12px;margin-top:3px'>" + esc(text) + "</div>" : "";
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function copyToClipboard(text) {
    var fallback = function () {
      var ta = document.createElement("textarea");
      ta.value = text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand("copy"); } catch (e) {}
      ta.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(fallback);
    else fallback();
  }

  function updateDashNotice() {
    var n = document.getElementById("dashNotice");
    if (n) n.style.display = PF.auth.isAuthed() ? "none" : "flex";
  }
  PF.mountAuthUI({
    buttonId: "btnAuth",
    onAuthChange: function () {
      updateDashNotice();
      refreshDash();
    }
  });
  updateDashNotice();

  var siteNav = document.querySelector(".site-nav");
  var onScroll = function () { siteNav.classList.toggle("scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // if a stored token is expired or the account is gone, drop it and show guest state
  if (PF.auth.isAuthed()) {
    PF.auth.me().then(function (u) {
      if (!u) { updateAuthButton(); updateDashNotice(); refreshDash(); }
    }).catch(function (e) { toast(e.message || "Could not check your session", false); });
  }

  refreshDash();
})();
