const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict'),{spawn}=require('child_process'),{DatabaseSync}=require('node:sqlite');
(async()=>{const root=path.resolve(__dirname,'..');const {default:worker}=await import(require('url').pathToFileURL(path.join(root,'.cf-build/index.js')));const db=new DatabaseSync(':memory:');for(const f of ['0001_init.sql','0003_rate_limits.sql','0004_password_reset_tokens.sql','0005_webhooks.sql','0006_email_verification.sql'])db.exec(fs.readFileSync(path.join(root,'worker/migrations',f),'utf8'));
const env={JWT_SECRET:require('crypto').randomBytes(32).toString('hex'),RESEND_API_KEY:'test-resend-key',RESET_EMAIL_FROM:'PopupLoom <reset@popuploom.com>',PUBLIC_ORIGIN:'https://popuploom.com',ALLOW_INSECURE_WEBHOOKS:'true',DB:{prepare(sql){return {bind(...args){return {first:async()=>db.prepare(sql).get(...args),run:async()=>{const r=db.prepare(sql).run(...args);return {meta:{changes:r.changes,last_row_id:r.lastInsertRowid}};},all:async()=>({results:db.prepare(sql).all(...args)})};}};}},ASSETS:{fetch:async r=>{const file=path.join(root,'.cf-build/public',new URL(r.url).pathname);return fs.existsSync(file)&&fs.statSync(file).isFile()?new Response(fs.readFileSync(file),{headers:{'Content-Type':file.endsWith('.html')?'text/html':'application/octet-stream'}}):new Response('',{status:404});}}};
{
  console.log('== advertising boundary ==');
  const adEnv = { ...env, ADSENSE_ENABLED: 'true', ADSENSE_APPROVED: 'true', ADSENSE_PUBLISHER_ID: 'pub-8947829712444522', ADSENSE_CLIENT: 'ca-pub-8947829712444522', ADSENSE_CMP: 'google-privacy-messaging', ADSENSE_SLOT: '1234567890' };
  const guideRes = await worker.fetch(new Request('https://popuploom.com/guides/install-popups.html'), adEnv, { waitUntil() {} });
  const guide = await guideRes.text();
  const policy = guideRes.headers.get('content-security-policy') || '';
  const nonce = (guide.match(/<script nonce="([a-f0-9]+)"/) || [])[1];
  assert.equal(guideRes.status, 200);
  assert.ok(guide.includes('data-pl-ad="1"') && guide.includes('adsbygoogle.js') && guide.includes('Advertisement'));
  assert.ok(nonce && policy.includes("'nonce-" + nonce + "'") && policy.includes("'strict-dynamic'"));
  assert.ok(!policy.includes("'unsafe-eval'"));
  for (const path of ['/studio.html', '/profile.html', '/leads.html', '/my-popups.html', '/reset-password.html', '/migration.html', '/templates/email-signup.html', '/templates/exit-intent-popup.html', '/tools/popup-roi-calculator.html', '/tools/popup-copy-swipe-file.html']) {
    const res = await worker.fetch(new Request('https://popuploom.com' + path), adEnv, { waitUntil() {} });
    const body = await res.text();
    assert.ok(!body.includes('adsbygoogle.js') && !body.includes('data-pl-ad'), path + ' must stay ad-free');
  }
  // Retired named-comparison URLs must 301 rather than 404 or serve a page.
  for (const old of ['/alternatives/optinmonster.html', '/alternatives/poptin.html', '/alternatives/popupsmart.html', '/alternatives/optimonk.html', '/alternatives/popup-maker.html']) {
    const res = await worker.fetch(new Request('https://popuploom.com' + old, { redirect: 'manual' }), adEnv, { waitUntil() {} });
    assert.equal(res.status, 301, old + ' must redirect');
    assert.equal(res.headers.get('location'), '/free-popup-builder-no-limits.html', old + ' target');
  }
  for (const path of ['/', '/templates.html', '/faq.html', '/guides/', '/free-popup-builder-no-limits.html', '/best-free-popup-builder.html', '/guides/wordpress-popup-without-plugin.html', '/guides/nextjs-popup.html', '/guides/react-popup.html', '/guides/astro-popup.html', '/guides/google-tag-manager-popup.html', '/guides/static-html-popup.html', '/guides/bigcommerce-popup.html', '/guides/framer-popup.html', '/guides/carrd-popup.html']) {
    const res = await worker.fetch(new Request('https://popuploom.com' + path), adEnv, { waitUntil() {} });
    const body = await res.text();
    assert.ok(body.includes('adsbygoogle.js') && body.includes('data-pl-ad'), path + ' must carry the ad unit');
    if (path === '/') assert.equal(res.headers.get('cache-control'), 'private, max-age=0, must-revalidate');
  }
  const disabled = await worker.fetch(new Request('https://popuploom.com/guides/install-popups.html'), env, { waitUntil() {} });
  assert.ok(!(await disabled.text()).includes('adsbygoogle.js'), 'disabled advertising must load no ad resource');
  // ads.txt is derived from the runtime binding and answers on every host.
  for (const origin of ['https://popuploom.com', 'https://www.popuploom.com', 'http://popuploom.com']) {
    const adsTxt = await worker.fetch(new Request(origin + '/ads.txt'), adEnv, { waitUntil() {} });
    assert.equal(adsTxt.status, 200, origin + ' ads.txt is served at request time');
    assert.match(adsTxt.headers.get('content-type'), /^text\/plain/);
    assert.equal(await adsTxt.text(), 'google.com, pub-8947829712444522, DIRECT, f08c47fec0942fa0\n');
  }
  const adsTxtDisabled = await worker.fetch(new Request('https://popuploom.com/ads.txt'), { ...env, ADSENSE_PUBLISHER_ID: '' }, { waitUntil() {} });
  assert.equal(adsTxtDisabled.status, 404, 'no ads.txt without a publisher id');
  console.log('PASS advertising boundary and nonce CSP');
}
{
  console.log('== crawl caching and one guides canonical ==');
  const home = await worker.fetch(new Request('https://popuploom.com/'), env, { waitUntil() {} });
  assert.equal(home.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.equal(home.headers.get('vary'), 'Accept');
  const privacy = await worker.fetch(new Request('https://popuploom.com/privacy.html'), env, { waitUntil() {} });
  assert.equal(privacy.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  for (const toolPath of ['/tools/popup-roi-calculator.html', '/tools/popup-copy-swipe-file.html']) {
    const tool = await worker.fetch(new Request('https://popuploom.com' + toolPath), env, { waitUntil() {} });
    assert.equal(tool.status, 200, toolPath);
    assert.equal(tool.headers.get('cache-control'), 'public, max-age=0, must-revalidate', toolPath);
    const toolHtml = await tool.text();
    const jsonLd = (toolHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '';
    const digest = "'sha256-" + require('crypto').createHash('sha256').update(jsonLd).digest('base64') + "'";
    assert.ok((tool.headers.get('content-security-policy') || '').includes(digest), toolPath + ' JSON-LD hash is allowed by CSP');
  }
  const studio = await worker.fetch(new Request('https://popuploom.com/studio.html'), env, { waitUntil() {} });
  assert.equal(studio.headers.get('cache-control'), 'no-store');
  const sitemap = await worker.fetch(new Request('https://popuploom.com/sitemap.xml'), env, { waitUntil() {} });
  assert.equal(sitemap.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  const alias = await worker.fetch(new Request('https://popuploom.com/guides/index.html'), env, { waitUntil() {} });
  assert.equal(alias.status, 308);
  assert.equal(alias.headers.get('Location'), 'https://popuploom.com/guides/');
  const hub = await worker.fetch(new Request('https://popuploom.com/guides/'), env, { waitUntil() {} });
  assert.equal(hub.status, 200);
  assert.match(await hub.text(), /<link rel="canonical" href="https:\/\/popuploom\.com\/guides\/">/);
  console.log('PASS public pages are crawl-cacheable, private pages are no-store, guides have one canonical URL');
}

{
  console.log('== tools hub has one canonical URL ==');
  const toolsAlias = await worker.fetch(new Request('https://popuploom.com/tools/index.html'), env, { waitUntil() {} });
  assert.equal(toolsAlias.status, 308);
  assert.equal(toolsAlias.headers.get('Location'), 'https://popuploom.com/tools/');
  const toolsBare = await worker.fetch(new Request('https://popuploom.com/tools'), env, { waitUntil() {} });
  assert.equal(toolsBare.status, 308);
  assert.equal(toolsBare.headers.get('Location'), 'https://popuploom.com/tools/');
  const toolsHub = await worker.fetch(new Request('https://popuploom.com/tools/'), env, { waitUntil() {} });
  assert.equal(toolsHub.status, 200);
  const toolsHtml = await toolsHub.text();
  assert.match(toolsHtml, /<link rel="canonical" href="https:\/\/popuploom\.com\/tools\/">/);
  assert.equal(toolsHub.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  const toolsJsonLd = (toolsHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || '';
  const toolsDigest = "'sha256-" + require('crypto').createHash('sha256').update(toolsJsonLd).digest('base64') + "'";
  assert.ok((toolsHub.headers.get('content-security-policy') || '').includes(toolsDigest), 'tools hub JSON-LD hash is allowed by CSP');
  console.log('PASS tools hub serves one canonical URL with an allowed CSP hash');
}

{
 const plainEnv={...env},plainHeaders={'cf-visitor':JSON.stringify({scheme:'http'})};
 const cases=[
  ['https://popuploom.com/studio.html?tpl=cafeClub','https://popuploom.com/studio.html?tpl=cafeClub'],
  ['https://popuploom.com/index.html?ref=1','https://popuploom.com/?ref=1'],
  ['https://www.popuploom.com/studio.html?x=1','https://popuploom.com/studio.html?x=1'],
  ['https://www.popuploom.com/api/health','https://www.popuploom.com/api/health'],
  ['https://www.popuploom.com/popuploom.js','https://www.popuploom.com/popuploom.js']
 ];
 for(const [url,location] of cases){const response=await worker.fetch(new Request(url,{headers:plainHeaders}),plainEnv,{waitUntil(){}});assert.equal(response.status,308,url);assert.equal(response.headers.get('Location'),location,url);}
 const local=await worker.fetch(new Request('http://localhost:3000/studio.html',{headers:plainHeaders}),env,{waitUntil(){}});
 assert.equal(local.status,200);assert.equal(local.headers.get('Location'),null);
 console.log('PASS plaintext production hosts upgrade to HTTPS in one hop, localhost untouched');
}
{
 const home=await worker.fetch(new Request('https://popuploom.com/'),env,{waitUntil(){}});
 const csp=home.headers.get('Content-Security-Policy')||'';
 assert.ok(csp.includes('https://static.cloudflareinsights.com'));
 assert.ok(csp.includes('https://cloudflareinsights.com'));
 const missing=await worker.fetch(new Request('https://popuploom.com/no-such-page-9182'),env,{waitUntil(){}});
 assert.equal(missing.status,404);
 assert.ok((missing.headers.get('Content-Security-Policy')||'').includes("frame-ancestors 'none'"));
 assert.match(missing.headers.get('X-Robots-Tag')||'',/noindex/);
 console.log('PASS CSP permits the Cloudflare Web Analytics beacon and 404s stay hardened');
}
let cancelled=false;const stream=new ReadableStream({pull(c){c.enqueue(new Uint8Array(65536));},cancel(){cancelled=true;}});const oversized=await worker.fetch(new Request('https://test/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:stream,duplex:'half'}),env,{waitUntil(){}});assert.equal(oversized.status,413);assert.equal(cancelled,true);console.log('PASS streamed bodies stop at limit');
{
 // Provider failures must not change the response or leak the token. Stub the
 // outbound fetch only for the Resend endpoint; the Worker bridge does not use it.
 const email='cf-reset-'+Date.now()+'@example.com';
 let created=await worker.fetch(new Request('https://popuploom.com/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password:'original-password-123'})}),env,{waitUntil(){}});
 assert.equal(created.status,201);
 let providerCalls=0;const realFetch=globalThis.fetch;
 globalThis.fetch=async(url,init)=>{if(String(url).includes('api.resend.com')){providerCalls++;throw new Error('provider down');}return realFetch(url,init);};
 try{
  const waited=[];
  const response=await worker.fetch(new Request('https://popuploom.com/api/auth/forgot-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})}),env,{waitUntil(p){waited.push(p);}});
  const text=await response.text();const body=JSON.parse(text);
  assert.equal(response.status,200);assert.equal(body.ok,true);
  assert.ok(!text.includes('provider'));assert.ok(!text.includes('token'));
  await Promise.allSettled(waited);
  assert.equal(providerCalls,1,'the Worker attempted exactly one provider request');
  const row=db.prepare('SELECT token_hash, used_at FROM password_reset_tokens WHERE email = ?').get(email);
  assert.ok(row);assert.match(row.token_hash,/^[a-f0-9]{64}$/);assert.equal(row.used_at,null);
 }finally{globalThis.fetch=realFetch;}
 console.log('PASS Worker reset provider failures stay generic and store only a hash');
}
{
  console.log('== PBKDF2 platform cap ==');
  const subtle = globalThis.crypto.subtle;
  const realDerive = subtle.deriveBits.bind(subtle);
  // Cloudflare's production edge rejects PBKDF2 above 100,000 iterations.
  // Node and wrangler dev do not, so emulate the policy limit here.
  subtle.deriveBits = async (algorithm, key, length) => {
    if (algorithm && algorithm.name === 'PBKDF2' && algorithm.iterations > 100000) {
      const error = new Error('Pbkdf2 failed: iteration counts above 100000 are not supported (requested ' + algorithm.iterations + ').');
      error.name = 'NotSupportedError';
      throw error;
    }
    return realDerive(algorithm, key, length);
  };
  try {
    const created = await worker.fetch(new Request('https://popuploom.com/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'cap-' + Date.now() + '@example.com', password: 'cap-password-123' })
    }), env, { waitUntil() {} });
    assert.equal(created.status, 201, 'registration hashes within the production cap');
    const unknown = await worker.fetch(new Request('https://popuploom.com/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'missing-' + Date.now() + '@example.com', password: 'cap-password-123' })
    }), env, { waitUntil() {} });
    assert.equal(unknown.status, 401);
    assert.equal((await unknown.json()).error, 'Invalid email or password');

    subtle.deriveBits = async () => { throw new Error('Pbkdf2 failed: internal detail'); };
    const failed = await worker.fetch(new Request('https://popuploom.com/api/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'fail-' + Date.now() + '@example.com', password: 'cap-password-123' })
    }), env, { waitUntil() {} });
    assert.equal(failed.status, 500);
    const failedBody = await failed.json();
    assert.equal(failedBody.error, 'Could not create your account. Please try again.');
    assert.ok(!JSON.stringify(failedBody).includes('Pbkdf2'), 'internal runtime details are not exposed');
  } finally {
    subtle.deriveBits = realDerive;
  }
  console.log('PASS password hashing respects the edge cap and internal errors stay generic');
}

{
  console.log('== lead webhooks ==');
  const crypto = require('crypto');
  const wenv = { ...env, ALLOW_INSECURE_WEBHOOKS: 'true' };
  const call = async (method, pathname, { token, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await worker.fetch(new Request('https://popuploom.com' + pathname, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    }), wenv, { waitUntil() {} });
    const text = await response.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: response.status, data };
  };
  const received = [];
  let failRemaining = 0;
  const receiver = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks).toString('utf8');
    received.push({ headers: req.headers, body });
    if (failRemaining > 0) { failRemaining--; res.writeHead(503, { 'Content-Type': 'text/plain' }); res.end('busy'); return; }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
  });
  await new Promise(resolve => receiver.listen(0, '127.0.0.1', resolve));
  try {
    const account = await call('POST', '/api/auth/register', { body: { email: 'webhook.' + Date.now() + '@example.com', password: 'webhook-password-123' } });
    assert.equal(account.status, 201);
    const widget = await call('POST', '/api/widgets', { token: account.data.token, body: { name: 'Webhook test', config: { content: { title: 'Hello' } } } });
    assert.equal(widget.status, 201);
    const base = '/api/widgets/' + widget.data.id + '/webhook';
    const saved = await call('PUT', base, { token: account.data.token, body: { url: 'http://127.0.0.1:' + receiver.address().port + '/hook', enabled: true } });
    assert.equal(saved.status, 200);
    assert.match(saved.data.webhook.secret, /^[a-f0-9]{64}$/);

    const pending = [];
    const submit = async (data, requestId) => {
      const response = await worker.fetch(new Request('https://popuploom.com/api/widgets/' + widget.data.id + '/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data, requestId })
      }), wenv, { waitUntil(promise) { pending.push(promise); } });
      assert.equal(response.status, 201);
      await Promise.all(pending.splice(0));
    };
    const firstRequest = 'req-' + Date.now();
    await submit({ email: 'lead@example.com', note: 'first' }, firstRequest);
    assert.equal(received.length, 1, 'one delivery for a stored lead');
    const event = JSON.parse(received[0].body);
    assert.equal(event.event, 'lead.created');
    assert.equal(event.popup.id, widget.data.id);
    assert.equal(event.lead.data.email, 'lead@example.com');
    assert.equal(event.test, false);
    const signature = received[0].headers['x-popuploom-signature'];
    assert.ok(signature && signature.startsWith('t='));
    const parts = Object.fromEntries(signature.split(',').map(part => part.split('=')));
    const expected = crypto.createHmac('sha256', saved.data.webhook.secret).update(parts.t + '.' + received[0].body).digest('hex');
    assert.equal(parts.v1, expected, 'HMAC signature covers timestamp and body');

    await submit({ email: 'lead@example.com', note: 'first' }, firstRequest);
    assert.equal(received.length, 1, 'duplicate request IDs do not deliver twice');

    const deliveries = await call('GET', base + '/deliveries', { token: account.data.token });
    assert.equal(deliveries.status, 200);
    assert.equal(deliveries.data.length, 1);
    assert.equal(deliveries.data[0].status, 'success');
    assert.equal(deliveries.data[0].attempts, 1);
    assert.equal(deliveries.data[0].responseStatus, 200);
    assert.equal(deliveries.data[0].submissionId, event.lead.id);

    const tested = await call('POST', base + '/test', { token: account.data.token });
    assert.equal(tested.status, 200);
    assert.equal(tested.data.ok, true);
    assert.equal(received.length, 2);
    assert.equal(JSON.parse(received[1].body).test, true);

    await call('PUT', base, { token: account.data.token, body: { url: 'http://127.0.0.1:' + receiver.address().port + '/hook', enabled: false } });
    await submit({ email: 'disabled@example.com' }, 'req-' + (Date.now() + 1));
    assert.equal(received.length, 2, 'disabled endpoints receive nothing');

    // F-08: a lead whose three quick attempts fail is retried by the cron
    // from the stored row, with the same delivery id, after its backoff.
    await call('PUT', base, { token: account.data.token, body: { url: 'http://127.0.0.1:' + receiver.address().port + '/hook', enabled: true } });
    failRemaining = 3;
    const beforeRetry = received.length;
    await submit({ email: 'retry@example.com' }, 'req-' + (Date.now() + 2));
    assert.equal(received.length, beforeRetry + 3, 'three quick attempts before giving up');
    const failedRow = db.prepare("SELECT id, status, attempts FROM webhook_deliveries WHERE widget_id = ? ORDER BY rowid DESC LIMIT 1").get(widget.data.id);
    assert.equal(failedRow.status, 'failed');
    assert.equal(failedRow.attempts, 3);
    const runCron = async () => { const jobs = []; await worker.scheduled({ cron: '*/5 * * * *' }, wenv, { waitUntil(p) { jobs.push(p); } }); await Promise.all(jobs); };
    await runCron();
    assert.equal(received.length, beforeRetry + 3, 'no retry before the backoff has passed');
    db.prepare("UPDATE webhook_deliveries SET completed_at = datetime('now','-6 minutes') WHERE id = ?").run(failedRow.id);
    await runCron();
    assert.equal(received.length, beforeRetry + 4, 'the cron retries once the backoff has passed');
    const retriedReq = received[received.length - 1];
    assert.equal(retriedReq.headers['x-popuploom-delivery'], failedRow.id, 'retries reuse the delivery id');
    assert.equal(JSON.parse(retriedReq.body).lead.data.email, 'retry@example.com', 'retry rebuilds the lead from the stored row');
    const doneRow = db.prepare("SELECT status, attempts FROM webhook_deliveries WHERE id = ?").get(failedRow.id);
    assert.equal(doneRow.status, 'success');
    assert.equal(doneRow.attempts, 4);
    db.prepare("UPDATE webhook_deliveries SET completed_at = datetime('now','-2 hours') WHERE id = ?").run(failedRow.id);
    await runCron();
    assert.equal(received.length, beforeRetry + 4, 'successful deliveries are never resent');
    console.log('PASS failed lead webhooks are retried durably by the cron');

    // The schedule reaches most of a day, one attempt per run, then stops.
    failRemaining = 1000;
    await submit({ email: 'schedule@example.com' }, 'req-' + (Date.now() + 3));
    const slow = db.prepare("SELECT id FROM webhook_deliveries WHERE widget_id = ? ORDER BY rowid DESC LIMIT 1").get(widget.data.id).id;
    const state = () => db.prepare("SELECT status, attempts FROM webhook_deliveries WHERE id = ?").get(slow);
    const age = minutes => db.prepare("UPDATE webhook_deliveries SET completed_at = datetime('now', ?) WHERE id = ?").run('-' + minutes + ' minutes', slow);
    for (const [index, minutes] of [5, 20, 80, 240, 480, 540].entries()) {
      const count = received.length;
      age(minutes - 1);
      await runCron();
      assert.equal(received.length, count, 'step ' + index + ' waits ' + minutes + ' minutes');
      age(minutes + 1);
      await runCron();
      assert.equal(received.length, count + 1, 'one attempt per retry run');
      assert.equal(state().attempts, 4 + index);
    }
    const spent = received.length;
    age(1000);
    await runCron();
    assert.equal(received.length, spent, 'no attempt after the last step');

    // A long outage must not push waiting rows out of the 100-row log.
    const waiting = 'waiting-' + Date.now();
    db.prepare("INSERT INTO webhook_deliveries (id, widget_id, submission_id, event, test, status, attempts, completed_at) VALUES (?, ?, 1, 'lead.created', 0, 'failed', 3, datetime('now'))").run(waiting, widget.data.id);
    for (let i = 0; i < 105; i++) db.prepare("INSERT INTO webhook_deliveries (id, widget_id, event, test, status, attempts) VALUES (?, ?, 'lead.created', 0, 'success', 1)").run(waiting + '-' + i, widget.data.id);
    failRemaining = 0;
    await submit({ email: 'trim@example.com' }, 'req-' + (Date.now() + 4));
    assert.ok(db.prepare("SELECT 1 AS hit FROM webhook_deliveries WHERE id = ?").get(waiting), 'a row awaiting retry survives the trim');
    assert.ok(db.prepare("SELECT COUNT(*) AS n FROM webhook_deliveries WHERE widget_id = ?").get(widget.data.id).n <= 101);
    console.log('PASS webhook retries follow the day-long schedule and survive log trimming');

    const other = await call('POST', '/api/auth/register', { body: { email: 'webhook-other.' + Date.now() + '@example.com', password: 'webhook-password-123' } });
    const denied = await call('GET', base, { token: other.data.token });
    assert.equal(denied.status, 404, 'webhook settings stay private to the owner');
    const invalid = await call('PUT', base, { token: account.data.token, body: { url: 'https://10.0.0.1/hook' } });
    assert.equal(invalid.status, 400, 'private addresses are rejected');
    console.log('PASS server-side lead webhooks sign, retry, log and stay private');
  } finally {
    await new Promise(resolve => receiver.close(resolve));
  }
}

{
  // Opt-in new-lead alerts: owner-only setting, survives studio saves, never
  // public, throttled, and the email carries no lead data.
  const sent = [];
  let providerStatus = 200;
  const realFetch = global.fetch;
  global.fetch = (url, opts) => String(url).startsWith('https://api.resend.com/')
    ? (sent.push(JSON.parse(opts.body)), Promise.resolve(new Response('{}', { status: providerStatus })))
    : realFetch(url, opts);
  const call = async (method, pathname, { token, body } = {}) => {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const jobs = [];
    const response = await worker.fetch(new Request('https://popuploom.com' + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, { waitUntil(p) { jobs.push(p); } });
    await Promise.all(jobs);
    const text = await response.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: response.status, data };
  };
  try {
    const ownerEmail = 'alerts.' + Date.now() + '@example.com';
    const account = await call('POST', '/api/auth/register', { body: { email: ownerEmail, password: 'alerts-password-123' } });
    assert.equal(account.status, 201);
    const token = account.data.token;
    const widget = await call('POST', '/api/widgets', { token, body: { name: 'Spring <sale>', config: { content: { title: 'Hi' } } } });
    const base = '/api/widgets/' + widget.data.id;
    assert.deepEqual((await call('GET', base + '/alerts', { token })).data, { newLead: false });
    await call('POST', base + '/submit', { body: { data: { email: 'quiet@example.com' } } });
    assert.equal(sent.length, 0, 'no alert until the owner opts in');
    assert.equal((await call('PUT', base + '/alerts', { token, body: { newLead: 'yes' } })).status, 400);
    assert.deepEqual((await call('PUT', base + '/alerts', { token, body: { newLead: true } })).data, { newLead: true });
    const other = await call('POST', '/api/auth/register', { body: { email: 'alerts-other.' + Date.now() + '@example.com', password: 'alerts-password-123' } });
    assert.equal((await call('GET', base + '/alerts', { token: other.data.token })).status, 404, 'alert setting is owner-only');
    const studio = await call('PUT', base, { token, body: { config: { content: { title: 'Edited' } } } });
    assert.equal(studio.status, 200);
    assert.deepEqual(studio.data.cfg.notify, { newLead: true }, 'a studio save keeps the alert setting');
    const pub = await call('GET', base + '/config');
    assert.equal(pub.data.cfg.notify, undefined, 'the public embed config never shows the alert setting');
    const dated = schedule => call('PUT', base, { token, body: { config: { content: { title: 'Dated' }, schedule } } });
    assert.equal((await dated({ start: '2031-01-02T00:00:00Z', end: '2031-01-01T00:00:00Z' })).status, 400, 'an end before the start is refused');
    assert.equal((await dated({ start: '2031-01-01T00:00:00Z', end: null })).status, 200);
    const waiting = await call('GET', base + '/config');
    assert.deepEqual(waiting.data.cfg.devices, { desktop: false, mobile: false }, 'nothing shows before the start date');
    assert.ok(!JSON.stringify(waiting.data).includes('Dated'), 'the offer stays private until it starts');
    assert.equal((await dated({ start: '2020-01-01T00:00:00Z', end: null })).status, 200);
    assert.equal((await call('GET', base + '/config')).data.cfg.content.title, 'Dated', 'shows once the start date has passed');
    await call('POST', base + '/submit', { body: { data: { email: 'secret-lead@example.com', name: 'Private Person' } } });
    assert.equal(sent.length, 1, 'one alert for the first lead');
    assert.deepEqual(sent[0].to, [ownerEmail]);
    const mail = JSON.stringify(sent[0]);
    assert.ok(!mail.includes('secret-lead@example.com') && !mail.includes('Private Person'), 'the alert never contains lead data');
    assert.ok(mail.includes('/leads.html?id=' + widget.data.id), 'the alert links to the inbox');
    assert.ok(sent[0].html.includes('Spring &lt;sale&gt;'), 'the popup name is escaped');
    await call('POST', base + '/submit', { body: { data: { email: 'second@example.com' } } });
    assert.equal(sent.length, 1, 'alerts are throttled per popup');
    const cooldown = 'leadalert:last:' + widget.data.id;
    const expires = db.prepare('SELECT expires_at FROM rate_limits WHERE key = ?').get(cooldown).expires_at;
    assert.ok(expires - Date.now() > 5.9 * 3600000, 'the cooldown runs six hours from the send, not to a clock boundary');
    const cool = () => db.prepare('UPDATE rate_limits SET expires_at = ? WHERE key = ?').run(Date.now() - 1, cooldown);
    cool();
    providerStatus = 500;
    await call('POST', base + '/submit', { body: { data: { email: 'failed-send@example.com' } } });
    assert.equal(sent.length, 2);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM rate_limits WHERE key = ?').get(cooldown).n, 0, 'a failed send frees the cooldown');
    providerStatus = 200;
    await call('POST', base + '/submit', { body: { data: { email: 'next@example.com' } } });
    assert.equal(sent.length, 3, 'the next lead alerts after a failed send');
    // One account cannot use more than its daily share.
    db.prepare("UPDATE rate_limits SET count = 10 WHERE key LIKE 'leadalert:owner:%'").run();
    cool();
    await call('POST', base + '/submit', { body: { data: { email: 'capped@example.com' } } });
    assert.equal(sent.length, 3, 'the per-account daily cap holds');

    // Popup-wide ceiling: counts stored leads only, and only recent ones.
    for (let i = 0; i < 1000; i++) db.prepare('INSERT INTO submissions (widget_id, data) VALUES (?, ?)').run(widget.data.id, '{}');
    assert.equal((await call('POST', base + '/submit', { body: { data: { email: 'full@example.com' } } })).status, 429);
    db.prepare("UPDATE submissions SET created_at = datetime('now','-11 minutes') WHERE widget_id = ?").run(widget.data.id);
    assert.equal((await call('POST', base + '/submit', { body: { data: { email: 'later@example.com' } } })).status, 201);
    await call('PUT', base + '/alerts', { token, body: { newLead: false } });
    assert.deepEqual((await call('GET', base + '/alerts', { token })).data, { newLead: false });
    console.log('PASS new-lead alerts are opt-in, private, throttled and contain no lead data');
  } finally {
    global.fetch = realFetch;
  }
}

{
  const vEnv = { ...env, REQUIRE_EMAIL_VERIFICATION: 'true', RESEND_API_KEY: 'test-resend-key' };
  const realFetch = global.fetch;
  global.fetch = (url, opts) => String(url).startsWith('https://api.resend.com/')
    ? Promise.resolve(new Response('{}', { status: 200 }))
    : realFetch(url, opts);
  try {
    const registerReq = () => new Request('https://popuploom.com/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'enum-check@example.com', password: 'enum-check-password-123' })
    });
    const first = await worker.fetch(registerReq(), vEnv, { waitUntil() {} });
    const second = await worker.fetch(registerReq(), vEnv, { waitUntil() {} });
    const firstBody = await first.text(), secondBody = await second.text();
    assert.equal(first.status, 201);
    assert.equal(second.status, 201);
    assert.equal(firstBody, secondBody, 'new and existing signups share one response');
    assert.ok(!/"token"/.test(firstBody), 'no session is returned before verification');
    const blocked = await worker.fetch(new Request('https://popuploom.com/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'enum-check@example.com', password: 'enum-check-password-123' })
    }), vEnv, { waitUntil() {} });
    assert.equal(blocked.status, 401, 'unverified login is indistinguishable from a wrong password');
    assert.match(await blocked.text(), /Invalid email or password/);
    console.log('PASS signup verification hides account existence');
  } finally {
    global.fetch = realFetch;
  }
}

const server=http.createServer(async(req,res)=>{try{const chunks=[];for await(const c of req)chunks.push(c);const body=Buffer.concat(chunks);const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body}:{} )});const response=await worker.fetch(request,env,{waitUntil:p=>p.catch(()=>{})});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}catch(e){res.writeHead(500);res.end(String(e));}});await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const child=spawn(process.execPath,['tests/worker-test.js'],{cwd:root,env:{...process.env,BASE:'http://127.0.0.1:'+server.address().port},stdio:'inherit',windowsHide:true});const code=await new Promise(r=>child.once('exit',r));assert.equal(code,0);}finally{await new Promise(r=>server.close(r));db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
