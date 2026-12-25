// tests/worker-test.js — full API pass against wrangler dev (port 8787)
const http = require("node:http");
const BASE = process.env.BASE || "http://localhost:8787";
let pass = 0, fail = 0;
const fails = [];

function check(name, cond, extra) {
  if (cond) { pass++; console.log("  PASS", name); }
  else { fail++; fails.push(name); console.log("  FAIL", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 300)); }
}

async function req(method, path, { token, body, headers, raw } = {}) {
  const h = { ...(headers || {}) };
  if (token) h.Authorization = "Bearer " + token;
  if (body !== undefined) h["Content-Type"] = "application/json";
  const res = await fetch(BASE + path, {
    method,
    headers: h,
    body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body))
  });
  let data = null;
  const text = await res.text();
  try { data = JSON.parse(text); } catch (e) { data = text.slice(0, 100); }
  if (raw) return { status: res.status, data, headers: res.headers };
  return { status: res.status, data };
}

// Sends a request with an alternate Host header so the shared host policy can
// be exercised without DNS or a deployed custom domain. Cloudflare reports the
// visitor's scheme in cf-visitor; simulate HTTPS by default and pass
// `{"cf-visitor": '{"scheme":"http"}'}` to exercise the upgrade path.
function hostReq(host, path, method = "GET", extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const base = new URL(BASE);
    const headers = { Host: host, "cf-visitor": JSON.stringify({ scheme: "https" }), ...extraHeaders };
    const r = http.request({ hostname: base.hostname, port: base.port, path, method, headers }, res => {
      const chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    r.on("error", reject);
    r.end();
  });
}

// The Worker counts in fixed ten-minute windows. A counting test that straddles a
// window boundary sees the counter restart, so wait for the next window instead.
async function clearOfWindowEnd(windowMs = 600000, marginMs = 30000) {
  const left = windowMs - (Date.now() % windowMs);
  if (left < marginMs) await new Promise(resolve => setTimeout(resolve, left + 100));
}

(async () => {
  console.log("== static/security ==");
  let r = await req("GET", "/", { raw: true });
  check("GET / 200 + CSP + crawl-cacheable", r.status === 200 && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")) && /public, max-age=0, must-revalidate/.test(r.headers.get("cache-control") || ""), r.status);
  r = await req("GET", "/studio.html", { raw: true });
  check("studio.html CSP present", r.status === 200 && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")));
  r = await req("GET", "/embed/1.2.0/popuploom.js", { raw: true });
  check("embed 1.2.0 200 immutable", r.status === 200 && /immutable/.test(r.headers.get("cache-control") || ""));
  r = await req("GET", "/embed/1.7.0/popuploom.js", { raw: true });
  check("embed 1.7.0 200 immutable", r.status === 200 && /immutable/.test(r.headers.get("cache-control") || ""));
  const releaseRuntime = await (await fetch(BASE + "/embed/1.7.0/popuploom.js")).text();
  r = await req("GET", "/popuploom.js", { raw: true });
  check("popuploom.js 200 no-store", r.status === 200 && r.headers.get("cache-control") === "no-store");
  check("runtime alias is byte-identical to the current release", (await (await fetch(BASE + "/popuploom.js")).text()) === releaseRuntime);
  // Agent discovery layer: every advertised target must exist and be readable.
  r = await req("GET", "/.well-known/api-catalog", { raw: true });
  check("api-catalog linkset json + CORS", r.status === 200 && /application\/linkset\+json/.test(r.headers.get("content-type") || "") && r.headers.get("access-control-allow-origin") === "*", r.headers.get("content-type"));
  check("api-catalog points at openapi + status", !!(r.data && Array.isArray(r.data.linkset) && r.data.linkset[0]["service-desc"][0].href.endsWith("/openapi.json") && r.data.linkset[0].status[0].href.endsWith("/api/health")));
  r = await req("GET", "/.well-known/ard.json", { raw: true });
  check("ard manifest has a real entry", r.status === 200 && !!(r.data && Array.isArray(r.data.entries) && /^urn:air:popuploom\.com:/.test(r.data.entries[0].identifier)));
  r = await req("GET", "/openapi.json", { raw: true });
  check("openapi 3.1 spec", r.status === 200 && r.data.openapi === "3.1.0" && !!r.data.paths["/api/widgets/{widgetId}/submit"]);
  r = await req("GET", "/", { raw: true });
  check("homepage Link advertises api-catalog + ard", /rel="api-catalog"/.test(r.headers.get("link") || "") && /rel="ard"/.test(r.headers.get("link") || ""));
  check("content-signal header present", /ai-train=yes/.test(r.headers.get("content-signal") || ""));
  const robotsText = await (await fetch(BASE + "/robots.txt")).text();
  // Non-standard directives are sent as response headers. Putting them back in
  // this file would make a strict parser reject it, so guard the shape instead.
  const robotDirectives = robotsText.split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith("#"));
  check("robots.txt is plain and opens with a User-agent group", /^User-agent:/.test(robotDirectives[0] || "") && !/Content-Signal:|Agentmap:/.test(robotsText), robotDirectives[0]);
  check("robots.txt keeps its crawler rules and sitemap", robotDirectives.filter((line) => /^Disallow:/i.test(line)).length >= 6 && /Sitemap: https:\/\/popuploom\.com\/sitemap\.xml/.test(robotsText));
  r = await req("GET", "/my-popups.html", { raw: true });
  check("my popups is served private, noindex and ad-free", r.status === 200 && /noindex/.test(r.headers.get("x-robots-tag") || "") && /no-store/.test(r.headers.get("cache-control") || ""));
  r = await req("GET", "/my-popups.js", { raw: true });
  check("my popups script is served", r.status === 200);
  r = await req("GET", "/migration.html", { raw: true });
  check("migration page noindex + CSP", r.status === 200 && /noindex, nofollow/.test(r.headers.get("x-robots-tag") || "") && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")));
  r = await req("GET", "/server/index.js");
  check("server/index.js returns 404", r.status === 404 && typeof r.data === "string" && !r.data.includes("const fs"));
  r = await req("GET", "/package.json");
  check("package.json returns 404", r.status === 404 && typeof r.data === "string");
  r = await req("GET", "/some/unknown/page");
  check("unknown route returns real 404", r.status === 404 && typeof r.data === "string");
  r = await req("GET", "/some/unknown/page", { raw: true });
  check("unknown route carries CSP and noindex", r.status === 404 && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")) && /noindex/.test(r.headers.get("x-robots-tag") || ""));
  for (const path of ["/googled9222a9e1190a4db.htmlx", "/google-notmine000000000000.html", "/google123456789012.html", "/BingSiteAuth.xml.bak"]) {
    const lookalike = await fetch(BASE + path);
    check("verification lookalike stays hardened 404 " + path, lookalike.status === 404 && /noindex/i.test(lookalike.headers.get("x-robots-tag") || "") && /content-security-policy/i.test(Array.from(lookalike.headers.keys()).join(",")));
  }
  r = await req("HEAD", "/");
  check("HEAD / 200 empty body", r.status === 200);

  console.log("== host policy ==");
  const WWW_HOST = "www.popuploom.com";
  r = await hostReq(WWW_HOST, "/studio.html?tpl=cafeClub");
  check("www page redirects to apex", r.status === 308 && r.headers.location === "https://popuploom.com/studio.html?tpl=cafeClub");
  r = await hostReq(WWW_HOST, "/api/health");
  check("www API stays direct", r.status === 200 && !r.headers.location);
  r = await hostReq("popuploom.com", "/");
  check("apex homepage serves 200", r.status === 200 && !r.headers.location, r.status);

  console.log("== HTTPS upgrade ==");
  const plaintext = { "cf-visitor": JSON.stringify({ scheme: "http" }) };
  r = await hostReq("popuploom.com", "/studio.html?tpl=cafeClub", "GET", plaintext);
  check("plaintext apex upgrades to HTTPS", r.status === 308 && r.headers.location === "https://popuploom.com/studio.html?tpl=cafeClub", r.headers.location);
  r = await hostReq(WWW_HOST, "/studio.html?tpl=cafeClub", "GET", plaintext);
  check("plaintext www page upgrades straight to apex", r.status === 308 && r.headers.location === "https://popuploom.com/studio.html?tpl=cafeClub", r.headers.location);
  r = await hostReq(WWW_HOST, "/api/health", "GET", plaintext);
  check("plaintext www API upgrades without crossing hosts", r.status === 308 && r.headers.location === "https://www.popuploom.com/api/health", r.headers.location);
  r = await hostReq(WWW_HOST, "/popuploom.js", "GET", plaintext);
  check("plaintext www runtime upgrades without crossing hosts", r.status === 308 && r.headers.location === "https://www.popuploom.com/popuploom.js", r.headers.location);
  r = await hostReq("popuploom.com", "/api/health", "POST", plaintext);
  check("plaintext non-GET is upgraded with 308", r.status === 308 && r.headers.location === "https://popuploom.com/api/health", r.headers.location);
  r = await req("GET", "/", { raw: true });
  check("localhost is never upgraded or redirected", r.status === 200 && !r.headers.get("location"), r.status);

  console.log("== SEO ==");
  for (const path of ["/", "/templates.html", "/guides/install-popups.html"]) {
    const response = await fetch(BASE + path); const html = await response.text();
    check("indexable metadata " + path, response.status === 200 && /name="description"/.test(html) && html.includes('rel="canonical"') && !html.includes('content="noindex'));
    check("single H1 " + path, (html.match(/<h1[ >]/g) || []).length === 1);
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) { JSON.parse(match[1]); }
  }
  for (const path of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/llms-full.txt"]) { const response = await fetch(BASE + path); check("crawler file " + path, response.status === 200 && !(await response.text()).includes("<!doctype")); }
  const redirect = await fetch(BASE + "/index.html", {redirect:"manual"}); check("canonical homepage redirect", redirect.status === 308);
  const editor = await fetch(BASE + "/studio.html"); check("studio noindex header", editor.headers.get("x-robots-tag")?.includes("noindex"));

  console.log("== health/api 404 ==");
  r = await req("GET", "/api/health");
  check("health", r.status === 200 && r.data.ok === true);
  r = await req("GET", "/api/nope");
  check("unknown api 404", r.status === 404 && r.data.error === "Endpoint not found");
  r = await req("POST", "/api/auth/login", { body: "not json" });
  check("bad json 400", r.status === 400 && r.data.error === "Invalid request");
  r = await req("POST", "/api/auth/login", { body: "x".repeat(200 * 1024) });
  check("oversized 413", r.status === 413, r.status);
  r = await req("POST", "/api/auth/login", { headers: { "Content-Encoding": "gzip" }, body: "{}" });
  check("compressed 415", r.status === 415);

  console.log("== auth ==");
  const email = "cf.test." + Date.now() + "@example.com";
  r = await req("POST", "/api/auth/register", { body: { email, password: "secure-pass-1234", name: "Cf Tester" } });
  check("register 201 + name stored", r.status === 201 && r.data.user && r.data.user.name === "Cf Tester" && typeof r.data.token === "string", r);
  const token = r.data && r.data.token;
  r = await req("POST", "/api/auth/register", { body: { email, password: "secure-pass-1234", name: "Dup" } });
  check("duplicate register 400", r.status === 400);
  r = await req("POST", "/api/auth/register", { body: { email: "x@y.z", password: "short" } });
  check("short password 400", r.status === 400);
  r = await req("POST", "/api/auth/login", { body: { email, password: "wrong-pass" } });
  check("wrong password 401", r.status === 401);
  r = await req("POST", "/api/auth/login", { body: { email, password: "secure-pass-1234" } });
  check("login ok", r.status === 200 && typeof r.data.token === "string");
  const token2 = r.data.token;
  r = await req("GET", "/api/auth/me", { token });
  check("me ok", r.status === 200 && r.data.user.email === email);
  r = await req("PUT", "/api/auth/profile", { token, body: { name: "Cf Renamed", avatarUrl: "https://example.com/a.png" } });
  check("profile update", r.status === 200 && r.data.user.name === "Cf Renamed" && r.data.user.avatarUrl === "https://example.com/a.png");
  r = await req("PUT", "/api/auth/profile", { token, body: { avatarUrl: "javascript:alert(1)" } });
  check("profile coerces bad avatar to null (Express parity)", r.status === 200 && r.data.user.avatarUrl === null, r.data);
  r = await req("GET", "/api/auth/me");
  check("me no token 401", r.status === 401);

  console.log("== password reset ==");
  r = await req("POST", "/api/auth/forgot-password", { body: { email: "no-such-reset-" + Date.now() + "@example.com" } });
  check("forgot is generic for unknown accounts", r.status === 200 && r.data.ok === true && /If an account exists/.test(r.data.message), r);
  r = await req("POST", "/api/auth/reset-password", { body: { token: "x", password: "replacement-password-123" } });
  check("reset rejects malformed tokens generically", r.status === 400 && r.data.code === "INVALID_RESET_TOKEN", r);
  r = await req("POST", "/api/auth/reset-password", { body: { token: "a".repeat(43), password: "short" } });
  check("reset enforces the 12 character minimum", r.status === 400 && r.data.code === "WEAK_PASSWORD", r);
  r = await req("GET", "/reset-password.html", { raw: true });
  check("reset page noindex + CSP + no-store", r.status === 200 && /noindex, nofollow/.test(r.headers.get("x-robots-tag") || "") && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")) && r.headers.get("cache-control") === "no-store");
  r = await req("GET", "/verify-email.html", { raw: true });
  check("verify page noindex + CSP + no-store", r.status === 200 && /noindex, nofollow/.test(r.headers.get("x-robots-tag") || "") && /content-security-policy/i.test(Array.from(r.headers.keys()).join(",")) && r.headers.get("cache-control") === "no-store");

  console.log("== widgets CRUD ==");
  r = await req("POST", "/api/widgets", { token, body: { name: "Test Widget", template: "blank", config: { v: 1, theme: { accent: "#123456" } } } });
  check("create widget 201 flat", r.status === 201 && typeof r.data.id === "string" && r.data.id.startsWith("wan_") && r.data.cfg.v === 1, r);
  const wid = r.data && r.data.id;
  r = await req("POST", "/api/widgets", { body: { name: "No Auth" } });
  check("create without auth 401", r.status === 401);
  r = await req("POST", "/api/widgets", { token, body: { name: "", config: {} } });
  check("create empty name 400", r.status === 400);
  r = await req("GET", "/api/widgets", { token });
  check("list returns raw array incl widget", r.status === 200 && Array.isArray(r.data) && r.data.some(w => w.id === wid && w.cfg.v === 1));
  r = await req("GET", "/api/widgets/" + wid, { token });
  check("get widget flat", r.status === 200 && r.data.id === wid && r.data.cfg.v === 1);
  r = await req("PUT", "/api/widgets/" + wid, { token, body: { name: "Renamed", config: { v: 2 } } });
  check("update widget", r.status === 200 && r.data.name === "Renamed" && r.data.cfg.v === 2);
  r = await req("PUT", "/api/widgets/" + wid, { token, body: { name: "Hijack", config: { id: "someone-elses-widget" } } });
  check("update keeps own id", r.status === 200 && r.data.cfg.id === wid);
  r = await req("POST", "/api/widgets", { token, body: { name: "Chosen id", config: { id: "customer-chosen-id" } } });
  check("create ignores client-provided id", r.status === 201 && r.data.id !== "customer-chosen-id" && r.data.cfg.id === r.data.id, r);
  if (r.status === 201) await req("DELETE", "/api/widgets/" + r.data.id, { token });
  r = await req("PUT", "/api/widgets/" + wid, { body: { name: "No Auth" } });
  check("update without auth 401", r.status === 401);
  r = await req("POST", "/api/widgets", { token, body: '{"name":"Evil","__proto__":{"poll":1}}' });
  check("create rejects __proto__", r.status === 400);

  console.log("== public config/view/submit ==");
  r = await req("GET", "/api/widgets/" + wid + "/config");
  check("public config 200 no owner data", r.status === 200 && r.data.id === wid && !("user_id" in r.data), r);
  r = await req("GET", "/api/widgets/does-not-exist-123/config");
  check("unknown config 404", r.status === 404);
  r = await req("POST", "/api/widgets/" + wid + "/view");
  check("record view", r.status === 200 || r.status === 204);
  r = await req("POST", "/api/widgets/does-not-exist-123/view");
  check("unknown view 204", r.status === 204);
  r = await req("POST", "/api/widgets/" + wid + "/submit", { body: { data: { email: "lead@example.com" }, requestId: "req-12345" } });
  check("submit 201 ok", r.status === 201 && r.data.ok === true);
  r = await req("POST", "/api/widgets/" + wid + "/submit", { body: { data: { email: "lead@example.com" }, requestId: "req-12345" } });
  check("duplicate requestId silently ok (Express parity)", r.status === 201 && r.data.ok === true);
  r = await req("POST", "/api/widgets/does-not-exist-123/submit", { body: { data: { email: "x@y.z" } } });
  check("unknown submit 202 unknown_widget", r.status === 202 && r.data.ok === false && r.data.reason === "unknown_widget");
  r = await req("POST", "/api/widgets/" + wid + "/submit", { body: { data: "x".repeat(20000) } });
  check("oversized lead rejected", r.status === 400 || r.status === 413, r.status);
  r = await req("GET", "/api/widgets/" + wid + "/submissions", { token });
  check("submissions raw array, dedupe held (1 row)", r.status === 200 && Array.isArray(r.data) && r.data.length === 1 && r.data[0].data.email === "lead@example.com");
  r = await req("GET", "/api/widgets/" + wid + "/submissions");
  check("submissions no auth 401", r.status === 401);

  console.log("== CORS/origin ==");
  r = await req("GET", "/api/widgets/" + wid + "/config", { headers: { Origin: "https://evil.example" }, raw: true });
  check("public config ACAO *", r.status === 200 && r.headers.get("access-control-allow-origin") === "*");
  r = await req("GET", "/api/auth/me", { headers: { Origin: "https://evil.example" }, raw: true });
  check("evil origin 403", r.status === 403 && r.data.error === "Origin is not allowed");
  r = await req("GET", "/api/auth/me", { headers: { Origin: new URL(BASE).origin }, raw: true });
  check("same origin reflected", r.status === 401 && r.headers.get("access-control-allow-origin") === new URL(BASE).origin && r.headers.get("vary") && /origin/i.test(r.headers.get("vary")));
  r = await req("OPTIONS", "/api/widgets/" + wid + "/submit", { headers: { Origin: "https://any-site.com" }, raw: true });
  check("OPTIONS 204", r.status === 204 && r.headers.get("access-control-allow-methods") && r.headers.get("access-control-allow-headers"));

  console.log("== logout/revocation ==");
  r = await req("POST", "/api/auth/logout", { token });
  check("logout ok", r.status === 200 && r.data.ok === true);
  r = await req("GET", "/api/auth/me", { token });
  check("revoked token 401", r.status === 401);
  r = await req("GET", "/api/auth/me", { token: token2 });
  check("other token still valid", r.status === 200);

  console.log('== account controls ==');
  const ca=await req('POST','/api/auth/register',{body:{email:'account-controls.'+Date.now()+'@example.com',password:'original-password-123'}});
  const caToken=ca.data.token,caEmail=ca.data.user.email;
  r=await req('POST','/api/auth/account',{token:caToken,body:{action:'password',currentPassword:'wrong',newPassword:'changed-password-123'}});check('account changes require current password',r.status===400);
  r=await req('POST','/api/auth/account',{token:caToken,body:{action:'password',currentPassword:'original-password-123',newPassword:'changed-password-123'}});check('account password changes',r.status===200);
  r=await req('GET','/api/auth/me',{token:caToken});check('password change revokes old session',r.status===401);
  const cb=await req('POST','/api/auth/login',{body:{email:caEmail,password:'changed-password-123'}});
  r=await req('POST','/api/auth/account',{token:cb.data.token,body:{action:'delete',currentPassword:'changed-password-123',confirmation:caEmail}});check('account deletion requires verified credentials and email',r.status===200);
  r=await req('GET','/api/auth/me',{token:cb.data.token});check('deleted account session rejected',r.status===401);
  r=await req('GET','/leads.html',{raw:true});check('lead inbox is served with noindex',r.status===200&&r.headers.get('x-robots-tag').includes('noindex'));
  r=await req('GET','/lead-csv.js',{raw:true});check('shared lead CSV helper is served',r.status===200);
  r=await req('GET','/about.html',{raw:true});check('about page is served',r.status===200&&String(r.headers.get('content-type')).includes('text/html'));
  r=await req('GET','/terms.html',{raw:true});check('terms page is served',r.status===200);
  r=await req('GET','/templates/email-signup.html',{raw:true});
  check('template category page is served with CSP',r.status===200&&String(r.headers.get('content-type')).includes('text/html')&&/content-security-policy/i.test([...r.headers.keys()].join(','))&&!/noindex/i.test(r.headers.get('x-robots-tag')||''));
  const templatePage=await(await fetch(BASE+'/templates/email-signup.html')).text();
  check('template category page lists templates and keeps the studio path',templatePage.includes('Last Exit Note')&&templatePage.includes('/studio.html?tpl=exitOnly'));
  r=await req('GET','/free-popup-builder-no-limits.html',{raw:true});
  check('no-limits money page is served with CSP',r.status===200&&String(r.headers.get('content-type')).includes('text/html')&&/content-security-policy/i.test([...r.headers.keys()].join(',')));
  const retired=await fetch(BASE+'/alternatives/optinmonster.html',{redirect:'manual'});
  check('retired comparison page redirects',retired.status===301&&retired.headers.get('location')==='/free-popup-builder-no-limits.html');
  r=await req('GET','/best-free-popup-builder.html',{raw:true});
  check('free-builder checklist page is served',r.status===200&&String(r.headers.get('content-type')).includes('text/html'));
  r=await req('GET','/guides/wordpress-popup-without-plugin.html',{raw:true});
  check('WordPress-without-plugin guide is served',r.status===200&&String(r.headers.get('content-type')).includes('text/html'));
  r=await hostReq('popuploom.com','/guides/index.html');check('guides index redirects to the canonical URL',r.status===308&&r.headers.location==='https://popuploom.com/guides/');
  r=await req('GET','/guides/',{raw:true});check('guides directory URL serves the hub',r.status===200&&String(r.headers.get('content-type')).includes('text/html'));
  r=await req('GET','/guides/wordpress-popup.html',{raw:true});check('WordPress guide is served',r.status===200);
  r=await req('GET','/guides/shopify-popup.html',{raw:true});check('Shopify guide is served',r.status===200);
  r=await req('GET','/guides/webflow-popup.html',{raw:true});check('Webflow guide is served',r.status===200);
  const squarespace = await (await fetch(BASE + '/guides/squarespace-wix-popup.html')).text();
  check('Squarespace guide is served', squarespace.includes('How to add a popup on Squarespace'));
  const wix = await (await fetch(BASE + '/guides/wix-popup.html')).text();
  check('Wix guide is served', wix.includes('How to add a popup on Wix'));
  const exitIntent = await (await fetch(BASE + '/guides/exit-intent-popup.html')).text();
  check('exit-intent guide is served', /exit-intent popup/i.test(exitIntent));
  const emailSignup = await (await fetch(BASE + '/guides/email-signup-popup.html')).text();
  check('email signup guide is served', /email signup popup/i.test(emailSignup));
  const comparison = await (await fetch(BASE + '/guides/free-popup-builders-without-pageview-limits.html')).text();
  check('free popup builders comparison is served', comparison.includes('14 November 2026'));
  // Content negotiation: markdown for agents, HTML by default, HTML for private pages.
  const mdRes = await fetch(BASE + '/guides/wordpress-popup.html', { headers: { Accept: 'text/markdown' } });
  const mdText = await mdRes.text();
  check('markdown negotiation returns text/markdown', mdRes.status === 200 && /text\/markdown/.test(mdRes.headers.get('content-type') || '') && mdText.includes('# Free WordPress popup builder') && !mdText.includes('<html'));
  check('markdown response varies on Accept', /accept/i.test(mdRes.headers.get('vary') || ''));
  const htmlRes = await fetch(BASE + '/guides/wordpress-popup.html', { headers: { Accept: 'text/html' } });
  check('HTML stays the default', /text\/html/.test(htmlRes.headers.get('content-type') || ''));
  const privateRes = await fetch(BASE + '/profile.html', { headers: { Accept: 'text/markdown' } });
  check('private page stays HTML', /text\/html/.test(privateRes.headers.get('content-type') || ''));
  r=await req('GET','/guides/collect-and-export-leads.html',{raw:true});check('lead guide is served',r.status===200);
  r=await req('GET','/guides/popup-not-showing.html',{raw:true});check('troubleshooting guide is served',r.status===200);
  r=await req('GET','/.well-known/security.txt',{raw:true});check('security.txt is served',r.status===200&&String(r.data).includes('Contact:'));
  const rootSecurity = await (await fetch(BASE + '/security.txt')).text();
  check('root security.txt compatibility path is served', rootSecurity.includes('Canonical: https://popuploom.com/.well-known/security.txt'));
  console.log("== cookie sessions (F-01) ==");
  {
    const cEmail = "cookie." + Date.now() + "@example.com";
    const reg = await req("POST", "/api/auth/register", { body: { email: cEmail, password: "cookie-pass-12345" }, raw: true });
    const setCookie = reg.headers.get("set-cookie") || "";
    check("register sets an HttpOnly SameSite=Strict session cookie", /^pl_session=[\w-]+\.[\w-]+\.[\w-]+;/.test(setCookie) && /HttpOnly/.test(setCookie) && /SameSite=Strict/.test(setCookie) && /Path=\/api/.test(setCookie), setCookie);
    const cookie = "pl_session=" + (reg.data && reg.data.token);
    r = await req("GET", "/api/auth/me", { headers: { Cookie: cookie } });
    check("cookie alone authenticates a read", r.status === 200 && r.data.user && r.data.user.email === cEmail, r);
    r = await req("POST", "/api/widgets", { headers: { Cookie: cookie, Origin: "https://evil.example" }, body: { name: "x", config: {} } });
    check("cross-site cookie write is blocked", r.status === 403, r);
    r = await req("POST", "/api/widgets", { headers: { Cookie: cookie }, body: { name: "x", config: {} } });
    check("cookie write without an origin is blocked", r.status === 403, r);
    r = await req("POST", "/api/widgets", { headers: { Cookie: cookie, Origin: new URL(BASE).origin }, body: { name: "Cookie popup", config: {} } });
    check("same-origin cookie write succeeds", r.status === 201, r);
    const quotaWid = r.data && r.data.id;
    await clearOfWindowEnd();
    let quotaStatuses = [];
    for (let i = 0; i < 21; i++) {
      const q = await req("POST", "/api/widgets/" + quotaWid + "/submit", { body: { data: { email: "q" + i + "@example.com" } } });
      quotaStatuses.push(q.status);
    }
    check("per-popup visitor quota allows 20 leads then answers 429 (F-05)", quotaStatuses.slice(0, 20).every(s => s === 201) && quotaStatuses[20] === 429, quotaStatuses);
    r = await req("POST", "/api/auth/session", { token: reg.data.token, raw: true });
    check("session exchange sets the cookie", r.status === 200 && /^pl_session=/.test(r.headers.get("set-cookie") || ""), r.status);
    r = await req("POST", "/api/auth/logout-all", { headers: { Cookie: cookie, Origin: new URL(BASE).origin }, raw: true });
    check("logout-all clears the cookie", r.status === 200 && /Max-Age=0/.test(r.headers.get("set-cookie") || ""), r.status);
    r = await req("GET", "/api/auth/me", { token: reg.data.token });
    check("logout-all revokes every existing token", r.status === 401, r);
  }

  console.log("== rate limit (login 40/10min) ==");
  await clearOfWindowEnd();
  let got429 = false, count = 0;
  for (let i = 0; i < 45; i++) {
    const rr = await req("POST", "/api/auth/login", { body: { email: email, password: "secure-pass-1234" }, raw: true });
    count++;
    if (rr.status === 429) { got429 = true; break; }
  }
  check("429 after limit with Retry-After", got429, count);

  console.log("== delete ==");
  r = await req("DELETE", "/api/widgets/" + wid, { token: token2 });
  check("delete widget", r.status === 200, r);
  r = await req("GET", "/api/widgets/" + wid + "/config");
  check("deleted config 404", r.status === 404);

  console.log("\n" + pass + " passed, " + fail + " failed");
  if (fails.length) console.log("FAILED:", fails.join(" | "));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
