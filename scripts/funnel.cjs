#!/usr/bin/env node
/* scripts/funnel.cjs — weekly product funnel from D1, counts only.

   Run:   npm run funnel            (production D1, needs `wrangler login`)
          npm run funnel -- --local (the local wrangler D1, for a dry run)

   It runs one read-only SELECT of aggregate counts and prints them. It never
   reads or prints an email, a lead's fields or any other row data, and it
   writes nothing. The repository is public: keep the numbers out of commits.

   Funnel, per ISO week (UTC):
     signups → made a popup → popup shown at least once → captured a lead
   plus adoption of webhooks, new-lead alerts and the optional credit. */
"use strict";
const { execFileSync } = require("child_process");
const path = require("path");

const local = process.argv.includes("--local");
const days = (n) => `datetime('now','-${n} days')`;
const sql = `
SELECT
  (SELECT COUNT(*) FROM users) AS users_total,
  (SELECT COUNT(*) FROM users WHERE created_at >= ${days(7)}) AS users_7d,
  (SELECT COUNT(*) FROM users WHERE created_at >= ${days(14)} AND created_at < ${days(7)}) AS users_prev_7d,
  (SELECT COUNT(DISTINCT user_id) FROM widgets) AS users_with_popup,
  (SELECT COUNT(DISTINCT w.user_id) FROM widgets w WHERE w.view_count > 0) AS users_with_views,
  (SELECT COUNT(DISTINCT w.user_id) FROM widgets w WHERE EXISTS (SELECT 1 FROM submissions s WHERE s.widget_id = w.id)) AS users_with_leads,
  (SELECT COUNT(*) FROM users u WHERE u.created_at >= ${days(7)} AND EXISTS (SELECT 1 FROM widgets w WHERE w.user_id = u.id)) AS new_users_with_popup_7d,
  (SELECT COUNT(*) FROM widgets) AS popups_total,
  (SELECT COUNT(*) FROM widgets WHERE created_at >= ${days(7)}) AS popups_7d,
  (SELECT COUNT(*) FROM widgets WHERE view_count > 0) AS popups_shown,
  (SELECT COALESCE(SUM(view_count), 0) FROM widgets) AS views_total,
  (SELECT COUNT(*) FROM submissions WHERE created_at >= ${days(7)}) AS leads_7d,
  (SELECT COUNT(*) FROM submissions WHERE created_at >= ${days(14)} AND created_at < ${days(7)}) AS leads_prev_7d,
  (SELECT COUNT(DISTINCT widget_id) FROM submissions WHERE created_at >= ${days(7)}) AS popups_with_leads_7d,
  (SELECT COUNT(*) FROM webhook_endpoints WHERE enabled = 1) AS webhooks_enabled,
  (SELECT COUNT(*) FROM webhook_deliveries WHERE test = 0 AND created_at >= ${days(7)} AND status = 'success') AS webhook_ok_7d,
  (SELECT COUNT(*) FROM webhook_deliveries WHERE test = 0 AND created_at >= ${days(7)} AND status = 'failed') AS webhook_failed_7d,
  (SELECT COUNT(*) FROM widgets WHERE json_extract(config, '$.notify.newLead') = 1) AS alerts_on,
  (SELECT COUNT(*) FROM widgets WHERE json_extract(config, '$.credit') = 1) AS credit_on
`.replace(/\s+/g, " ").trim();

const wrangler = path.join(__dirname, "..", "node_modules", "wrangler", "bin", "wrangler.js");
let raw;
try {
  raw = execFileSync(process.execPath, [wrangler, "d1", "execute", "DB", local ? "--local" : "--remote", "--json", "--command", sql], {
    cwd: path.join(__dirname, ".."), encoding: "utf8", stdio: ["ignore", "pipe", "pipe"]
  });
} catch (e) {
  console.error("wrangler failed. For production, run `npx wrangler login` first.\n" + String(e.stderr || e.message).slice(0, 800));
  process.exit(1);
}
const parsed = JSON.parse(raw);
const row = (Array.isArray(parsed) ? parsed[0] : parsed).results[0];

const pct = (a, b) => (b ? Math.round((a / b) * 100) + "%" : "n/a");
const delta = (now, before) => before ? (now >= before ? "+" : "") + Math.round(((now - before) / before) * 100) + "% vs previous 7 days" : "previous 7 days: 0";
const lines = [
  ["Signups, last 7 days", row.users_7d, delta(row.users_7d, row.users_prev_7d)],
  ["  of those, made a popup", row.new_users_with_popup_7d, pct(row.new_users_with_popup_7d, row.users_7d)],
  ["Accounts, all time", row.users_total, ""],
  ["  made a popup", row.users_with_popup, pct(row.users_with_popup, row.users_total)],
  ["  popup shown on a site", row.users_with_views, pct(row.users_with_views, row.users_total)],
  ["  captured a lead", row.users_with_leads, pct(row.users_with_leads, row.users_total)],
  ["Popups, all time", row.popups_total, row.popups_7d + " new in 7 days"],
  ["  shown at least once", row.popups_shown, pct(row.popups_shown, row.popups_total)],
  ["Views, all time (deduplicated hourly)", row.views_total, ""],
  ["Leads, last 7 days", row.leads_7d, delta(row.leads_7d, row.leads_prev_7d)],
  ["  popups that captured them", row.popups_with_leads_7d, ""],
  ["Webhooks enabled", row.webhooks_enabled, row.webhook_ok_7d + " delivered, " + row.webhook_failed_7d + " failed in 7 days"],
  ["New-lead alerts on", row.alerts_on, ""],
  ["Credit link on", row.credit_on, pct(row.credit_on, row.popups_total) + " of popups"]
];
const width = Math.max(...lines.map(l => l[0].length));
console.log("PopupLoom funnel (" + (local ? "local" : "production") + " D1, " + new Date().toISOString().slice(0, 10) + ", UTC)\n");
for (const [label, value, note] of lines) console.log(label.padEnd(width + 2) + String(value).padStart(7) + (note ? "   " + note : ""));
console.log("\nCounts include any test accounts you created yourself.");
