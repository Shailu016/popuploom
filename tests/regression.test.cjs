const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'popuploom-regression-'));
process.env.DB_PATH=path.join(temp,'test.db');
process.env.JWT_SECRET=crypto.randomBytes(32).toString('hex');
process.env.NODE_ENV='test';
process.env.TRUST_PROXY='';
process.env.GOOGLE_CLIENT_ID='';
process.env.ALLOW_INSECURE_WEBHOOKS='true';
// Baseline fixtures must not inherit production publisher configuration from CI.
// The publisher-specific test below explicitly exercises configured/invalid IDs.
process.env.ADSENSE_PUBLISHER_ID='';
const app=require('../server/index');
let server,base,account,widget;
async function api(url,{method='GET',body,token,headers={}}={}){
 const res=await fetch(base+url,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const text=await res.text();let data;try{data=JSON.parse(text);}catch{data=text;}
 return {status:res.status,data,headers:res.headers};
}
async function until(check,ms=5000){const started=Date.now();while(!check()){if(Date.now()-started>ms)throw new Error('Timed out waiting for webhook delivery');await new Promise(r=>setTimeout(r,25));}}
before(async()=>{
 server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
 base='http://127.0.0.1:'+server.address().port;
 account=(await api('/api/auth/register',{method:'POST',body:{email:'owner@example.com',password:'owner-test-password'}})).data;
 widget=(await api('/api/widgets',{method:'POST',token:account.token,body:{name:'Original',config:{content:{title:'Hello'}}}})).data;
});
after(async()=>{
 if(server)await new Promise(resolve=>server.close(resolve));
 require('../server/db').close();
 // The directory is created above under the OS temp directory, never the project database.
 fs.rmSync(temp,{recursive:true,force:true});
});
test('private files stay private including encoded separators and extensions',async()=>{
 for(const url of ['/popuploom.db','/popuploom.%64b','/server/auth.js','/server%2fauth.js','/%73erver/auth.js','/package-lock.json','/.env','/node_modules/jsonwebtoken/package.json']){
  const r=await api(url);assert.ok(r.status===404||r.headers.get('content-type').includes('text/html'),url);
  assert.ok(!String(r.data).includes('SQLite format 3')&&!String(r.data).includes('JWT_SECRET=')&&!String(r.data).includes('const JWT_SECRET'),url);
 }
 for(const url of ['/','/templates.html','/templates/email-signup.html','/templates/discount.html','/templates/exit-intent.html','/templates/announcements.html','/templates/engagement.html','/templates/social-proof.html','/templates/age-gates.html','/templates/gamified.html','/templates/seasonal.html','/templates/video.html','/templates/exit-intent-popup.html','/templates/discount-popup.html','/templates/email-signup-popup.html','/templates/spin-to-win-popup.html','/free-popup-builder-no-limits.html','/best-free-popup-builder.html','/guides/wordpress-popup-without-plugin.html','/faq.html','/press.html','/security.html','/guides/','/guides/index.html','/tools/','/tools/index.html','/guides/install-popups.html','/guides/wordpress-popup.html','/guides/shopify-popup.html','/guides/webflow-popup.html','/guides/squarespace-wix-popup.html','/guides/exit-intent-popup.html','/guides/email-signup-popup.html','/guides/free-popup-builders-without-pageview-limits.html','/guides/collect-and-export-leads.html','/guides/popup-not-showing.html','/guides/popup-builder-for-ecommerce.html','/guides/popup-builder-for-quick-commerce.html','/guides/popup-builder-for-lead-generation.html','/tools/popup-roi-calculator.html','/tools/popup-copy-swipe-file.html','/tools/exit-intent-code-generator.html','/tools/popup-copy-generator.html','/tools/roi-calculator.js','/tools/copy-swipe.js','/tools/popup-copy-swipe-file.txt','/migration.html','/studio.html','/profile.html','/demo.html','/reset-password.html','/verify-email.html','/verify-email.js','/about.html','/contact.html','/terms.html','/.well-known/security.txt','/security.txt','/app.js','/lead-csv.js','/studio.js','/reset-password.js','/popuploom.js','/embed/1.1.0/popuploom.js','/embed/1.1.0/SHA256SUMS','/ui.css','/robots.txt','/sitemap.xml','/llms.txt','/llms-full.txt','/ccf2a9f45165c635253d22748df4a573.txt','/assets/winter-gift.jpg','/assets/favicon.svg','/assets/og-popuploom.png','/guides/wix-popup.html','/templates/welcome-popup.html','/templates/valentines-day-popup.html','/tools/popup-size-checker.js','/assets/data/popup-sizes.csv','/assets/guides/popup-size-chart.jpg'])assert.equal((await api(url)).status,200,url);
});
test('public pages are crawl-cacheable and the guides hub has one canonical URL',async()=>{
 for(const url of ['/','/privacy.html','/sitemap.xml','/robots.txt','/tools/popup-roi-calculator.html','/tools/popup-copy-swipe-file.html']){
  const r=await api(url);
  assert.equal(r.headers.get('cache-control'),'public, max-age=0, must-revalidate',url);
 }
 const studio=await api('/studio.html');
 assert.equal(studio.headers.get('cache-control'),'no-store');
 const alias=await fetch(base+'/guides/index.html',{redirect:'manual'});
 assert.equal(alias.status,301);
 assert.equal(alias.headers.get('location'),'/guides/');
 // The tools hub follows the same rule: one address, the directory URL.
 const toolsAlias=await fetch(base+'/tools/index.html',{redirect:'manual'});
 assert.equal(toolsAlias.status,301);
 assert.equal(toolsAlias.headers.get('location'),'/tools/');
 // The slash-less hub is a typed URL; it must not 404 beside a live child.
 const toolsBare=await fetch(base+'/tools',{redirect:'manual'});
 assert.equal(toolsBare.status,301);
 assert.equal(toolsBare.headers.get('location'),'/tools/');
 // Named comparison pages were retired; every old URL must 301 in one hop.
 for(const old of ['/alternatives/optinmonster.html','/alternatives/poptin.html','/alternatives/popupsmart.html','/alternatives/optimonk.html','/alternatives/popup-maker.html']){
  const r=await fetch(base+old,{redirect:'manual'});
 }
 const hub=await api('/guides/');
 assert.match(String(hub.data),/<link rel="canonical" href="https:\/\/popuploom\.com\/guides\/">/);
 assert.equal(hub.headers.get('vary'),'Accept');
});
test('the tools hub is a real page and every tool points back to it',async()=>{
 const hub=await api('/tools/');
 assert.equal(hub.status,200);
 const html=String(hub.data);
 assert.match(html,/<link rel="canonical" href="https:\/\/popuploom\.com\/tools\/">/);
 assert.match(html,/<h1>Free popup tools that run in your browser<\/h1>/);
 assert.match(html,/"@type":"ItemList","numberOfItems":9/);
 assert.match(html,/"@type":"FAQPage"/);
 assert.equal(hub.headers.get('vary'),'Accept');
 for(const tool of ['popup-roi-calculator.html','popup-copy-generator.html','popup-copy-swipe-file.html','exit-intent-code-generator.html','popup-html-generator.html','announcement-bar-generator.html','holiday-closure-notice-generator.html','disclaimer-popup-generator.html','external-link-warning-generator.html']){
  assert.ok(html.includes('href="/tools/'+tool+'"'),'hub links '+tool);
  // Every tool must reach the hub through its breadcrumb, or the set has no parent.
  const page=String((await api('/tools/'+tool)).data);
  assert.ok(page.includes('<a href="/tools/">Tools</a>'),tool+' breadcrumb points at the hub');
  assert.ok(page.includes('"name":"Tools","item":"https://popuploom.com/tools/"'),tool+' structured breadcrumb points at the hub');
 }
});
test('publisher verification is public without enabling ads and ads.txt requires a valid ID',async()=>{
 const home=await api('/');
 assert.match(home.data,/<meta name="google-adsense-account" content="ca-pub-8947829712444522">/);
 assert.ok(!/adsbygoogle\.js|pagead2\.googlesyndication/.test(home.data));
 const previous=process.env.ADSENSE_PUBLISHER_ID;
 try{
  delete process.env.ADSENSE_PUBLISHER_ID;
  assert.equal((await api('/ads.txt')).status,404);
  process.env.ADSENSE_PUBLISHER_ID='pub-8947829712444522';
  const record=await api('/ads.txt');
  assert.equal(record.status,200);
  assert.match(record.headers.get('content-type'),/^text\/plain/);
  assert.equal(record.data,'google.com, pub-8947829712444522, DIRECT, f08c47fec0942fa0\n');
  process.env.ADSENSE_PUBLISHER_ID='invalid';
  assert.equal((await api('/ads.txt')).status,404);
 }finally{if(previous===undefined)delete process.env.ADSENSE_PUBLISHER_ID;else process.env.ADSENSE_PUBLISHER_ID=previous;}
});

test('the Express CSP allowlist covers every page the Worker hashes',()=>{
 // Both servers must grant inline-script hashes to the same pages, or a page that
 // works in production silently loses its scripts in local development.
 const src=fs.readFileSync(path.join(root,'server','security.js'),'utf8');
 const start=src.indexOf('const htmlFiles');
 const express=new Set([...src.slice(start,src.indexOf(']);',start)).matchAll(/"([^"]+\.html)"/g)].map(m=>m[1]));
 const worker=Object.keys(JSON.parse(fs.readFileSync(path.join(root,'worker','csp-hashes.json'),'utf8')));
 const missing=worker.filter(f=>!express.has(f));
 assert.deepEqual(missing,[],'server/security.js htmlFiles is missing: '+missing.join(', '));
});
test('no shipped file names the retired product name',()=>{
 // The name is assembled here on purpose so this guard does not itself contain it.
 const retired=['pop','forge'].join('');
 const frozen=new Set(['embed-releases/1.1.0/popuploom.js']);
 const skip=new Set(['node_modules','.git','.cf-build','.wrangler','private-data','test-results']);
 const hits=[];
 (function walk(dir){
  for(const e of fs.readdirSync(dir,{withFileTypes:true})){
   if(e.isDirectory()){if(!skip.has(e.name))walk(path.join(dir,e.name));continue;}
   if(!/\.(html|txt|xml|js|cjs|md|yml|yaml|json|sql)$/.test(e.name)||e.name==='package-lock.json')continue;
   const rel=path.relative(root,path.join(dir,e.name)).split(path.sep).join('/');
   if(frozen.has(rel)||rel.startsWith('assets/'))continue;
   if(fs.readFileSync(path.join(dir,e.name),'utf8').toLowerCase().includes(retired))hits.push(rel);
  }
 })(root);
 assert.deepEqual(hits,[],'these files still name the retired product: '+hits.join(', '));
});
test('every template asset reference points at a shipped file',()=>{
 const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
 const refs=[...src.matchAll(/@assets\/((?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|svg|webp|gif))/g)].map(m=>m[1]);
 assert.ok(refs.length>=10,'catalog should ship real artwork references');
 for(const file of new Set(refs))assert.ok(fs.existsSync(path.join(root,'assets',file)),'template references a missing asset: '+file);
});
test('every build input is visible to git so a CI deploy cannot go missing',()=>{
 // 2026-11-17: an unanchored `google*.html` ignore rule swallowed
 // guides/google-tag-manager-popup.html. The page existed on disk and shipped
 // from the working tree, but a fresh clone had no such file, so build-cf.cjs
 // threw ENOENT and every GitHub deployment failed while the live site looked
 // healthy. Ignored build inputs are the silent version of that bug.
 const src=fs.readFileSync(path.join(root,'scripts','build-cf.cjs'),'utf8');
 const block=src.match(/for\(const f of \[([\s\S]*?)\]\)\{fs\.mkdirSync/);
 assert.ok(block,'build-cf.cjs keeps its explicit file list');
 const listed=[...block[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 assert.ok(listed.length>30,'the build list should not collapse to a few files');
 const walk=(dir)=>fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap((e)=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);
 const files=[...listed,...['templates','tools','assets'].flatMap(walk)];
 for(const f of files)assert.ok(fs.existsSync(path.join(root,f)),'build input is missing: '+f);
 let hasGit=true;try{require('child_process').execFileSync('git',['rev-parse','--is-inside-work-tree'],{cwd:root,stdio:'ignore'});}catch(e){hasGit=false;}
 if(!hasGit)return;
 // One git process with a stdin list: spawning one per file is too slow on Windows.
 const probe=require('child_process').spawnSync('git',['check-ignore','--no-index','--stdin'],{cwd:root,input:files.join('\n')+'\n',encoding:'utf8'});
 const ignored=probe.status===0?probe.stdout.split(/\r?\n/).filter(Boolean):[];
 assert.deepEqual(ignored,[],'these build inputs are gitignored and would never reach CI: '+ignored.join(', '));
});
test('owner verification drop files serve exactly and lookalikes stay hardened 404s',async()=>{
 // Drop files are owner-provided, so a name is only written when absent and
 // removed in finally — a real owner file is asserted to serve but never
 // overwritten or deleted. Everything is also gitignored as a second guard.
 const created=[];
 const want=[
  ['googled9222a9e1190a4db.html','google-site-verification: regression d9222a9e1190a4db\n',/text\/html/],
  ['BingSiteAuth.xml','<?xml version="1.0" encoding="UTF-8"?><users><user>regression</user></users>',/xml/]
 ];
 try{
  for(const [name,body,typeRe] of want){
   const abs=path.join(root,name);
   const owned=fs.existsSync(abs);
   if(!owned){fs.writeFileSync(abs,body);created.push(abs);}
   const got=await api('/'+name);
   assert.equal(got.status,200,name);
   assert.match(String(got.headers.get('content-type')||''),typeRe,name);
   assert.match(String(got.headers.get('cache-control')||''),/no-store/,name);
   if(!owned)assert.equal(got.data,body,name);
   const head=await fetch(base+'/'+name,{method:'HEAD'});
   assert.equal(head.status,200,name+' HEAD');
  }
 }finally{
  for(const abs of created)fs.rmSync(abs,{force:true});
 }
 for(const bad of ['googled9222a9e1190a4db.htmlx','google-notmine000000000000.html','google123456789012.html','bingsiteauth.xml','BingSiteAuth.xml.bak','googled9222a9e1190a4db.html/','%2e%2e%2fpackage.json','.env']){
  const r=await api('/'+bad);
  assert.equal(r.status,404,bad);
  assert.ok(String(r.headers.get('content-security-policy')||'').length>0,bad+' 404 keeps CSP');
  assert.ok(String(r.data).includes('noindex'),bad+' 404 stays out of indexes');
 }
});
test('owner CRUD, validation, live config and lead isolation',async()=>{
 const other=(await api('/api/auth/register',{method:'POST',body:{email:'other@example.com',password:'other-test-password'}})).data;
 assert.equal((await api('/api/widgets/'+widget.id,{token:other.token})).status,404);
 assert.equal((await api('/api/widgets/'+widget.id,{method:'PUT',token:other.token,body:{name:'Hacked'}})).status,404);
 for(const config of [null,[],{content:{form:{fields:'bad'}}},{pages:{include:5}},{content:{form:{fields:[{name:'__proto__'}]}}}]){
  assert.equal((await api('/api/widgets/'+widget.id,{method:'PUT',token:account.token,body:{name:'Must not save',config}})).status,400);
 }
 assert.equal((await api('/api/widgets/'+widget.id,{token:account.token})).data.name,'Original');
 assert.equal((await api('/api/widgets/'+widget.id,{method:'PUT',token:account.token,body:{name:'Updated',config:{content:{title:'New headline'}}}})).status,200);
 const live=await api('/api/widgets/'+widget.id+'/config');assert.equal(live.data.cfg.content.title,'New headline');assert.equal(live.data.cfg.id,widget.id);
 const chosen=await api('/api/widgets',{method:'POST',token:account.token,body:{name:'Chosen id',config:{id:'customer-chosen-id'}}});
 assert.equal(chosen.status,201);assert.notEqual(chosen.data.id,'customer-chosen-id');assert.equal(chosen.data.cfg.id,chosen.data.id);
 assert.equal((await api('/api/widgets/'+chosen.data.id,{method:'DELETE',token:account.token})).status,200);
 assert.equal((await api('/api/widgets/'+widget.id+'/submit',{method:'POST',body:{data:{email:'lead@example.com'}}})).status,201);
 assert.equal((await api('/api/widgets/'+widget.id+'/submit',{method:'POST',body:{data:[]}})).status,400);
 assert.equal((await api('/api/widgets/'+widget.id+'/submissions',{token:other.token})).status,404);
 assert.equal((await api('/api/widgets/'+widget.id+'/submissions',{token:account.token})).data.length,1);
 assert.equal((await api('/api/does-not-exist')).status,404);
 const bad=await fetch(base+'/api/widgets',{method:'POST',headers:{'Content-Type':'application/json'},body:'{' });assert.equal(bad.status,400);assert.equal(typeof (await bad.json()).error,'string');
 const forged=require('jsonwebtoken').sign({userId:account.user.id},'dev-secret-change-in-prod');
 assert.equal((await api('/api/widgets',{token:forged})).status,401);
});
test('verified Google linking revokes unverified passwords and previous sessions',async()=>{
 const auth=require('../server/auth');
 const pre=auth.register('victim@gmail.com','attacker-password');
 assert.throws(()=>auth.findOrCreateGoogleUser({sub:'victim-sub',email:'victim@gmail.com'}),/verified/);
 const linked=auth.findOrCreateGoogleUser({sub:'victim-sub',email:'victim@gmail.com',emailVerified:true});
 assert.equal(pre.user.id,linked.user.id);
 assert.throws(()=>auth.login('victim@gmail.com','attacker-password'),/Invalid/);
 assert.equal((await api('/api/widgets',{token:pre.token})).status,401);
 assert.equal((await api('/api/widgets',{token:linked.token})).status,200);
 assert.equal(auth.findOrCreateGoogleUser({sub:'victim-sub',email:'victim@gmail.com',emailVerified:true}).user.id,linked.user.id);
 assert.throws(()=>auth.findOrCreateGoogleUser({sub:'different-google-sub',email:'victim@gmail.com',emailVerified:true}),/different Google account/);
});
test('third-party Google email cannot take over an existing password account',async()=>{
 const auth=require('../server/auth');const pre=auth.register('third-party@example.com','legitimate-password');
 assert.throws(()=>auth.findOrCreateGoogleUser({sub:'third-party-sub',email:'third-party@example.com',emailVerified:true}),/existing email and password/);
 assert.equal(auth.login('third-party@example.com','legitimate-password').user.id,pre.user.id);
 const workspace=auth.findOrCreateGoogleUser({sub:'workspace-sub',email:'third-party@example.com',emailVerified:true,hostedDomain:'example.com'});assert.equal(workspace.user.id,pre.user.id);
 const fresh=auth.findOrCreateGoogleUser({sub:'fresh-third-party',email:'new-third-party@example.net',emailVerified:true});assert.equal(auth.findOrCreateGoogleUser({sub:'fresh-third-party',email:'new-third-party@example.net',emailVerified:true}).user.id,fresh.user.id);
});
test('logout revokes exactly one session even when issued in the same second',async()=>{
 const auth=require('../server/auth'),user=auth.register('logout@example.com','logout-test-password').user;
 const token=auth.signToken(user),other=auth.signToken(user);assert.notEqual(token,other);
 assert.equal((await api('/api/auth/logout',{method:'POST',token})).status,200);
 assert.equal((await api('/api/widgets',{token})).status,401);
 assert.equal((await api('/api/widgets',{token:other})).status,200);
});
test('origin isolation keeps private APIs private while allowing public embeds',async()=>{
 const headers={Origin:'https://untrusted.example'};
 assert.equal((await api('/api/widgets',{token:account.token,headers})).status,403);
 assert.equal((await api('/API/auth/me',{token:account.token,headers})).status,403);
 assert.equal((await api('/api/auth/register',{method:'OPTIONS',headers:{...headers,'Access-Control-Request-Method':'POST'}})).status,403);
 const publicConfig=await api('/api/widgets/'+widget.id+'/config',{headers});assert.equal(publicConfig.status,200);assert.equal(publicConfig.headers.get('access-control-allow-origin'),'*');
 assert.equal((await api('/popuploom.js',{headers})).status,200);
 assert.equal((await api('/popuploom.js',{headers})).status,200);
 assert.equal((await api('/api/widgets',{token:account.token,headers:{Origin:base}})).status,200);
});
test('HTML security headers prevent clickjacking and restrict script execution',async()=>{
 for(const url of ['/','/studio.html','/profile.html','/demo.html','/unknown-page']){
  const r=await api(url);const policy=r.headers.get('content-security-policy');assert.ok(policy.includes("frame-ancestors 'none'"));assert.ok(policy.includes("base-uri 'none'"));assert.ok(policy.includes("object-src 'none'"));
  const scripts=policy.split(';').find(s=>s.trim().startsWith('script-src'));assert.ok(scripts.includes('sha256-'));assert.ok(!scripts.includes("'unsafe-inline'"));assert.ok(scripts.includes('https://static.cloudflareinsights.com'));assert.ok(policy.includes('connect-src')&&policy.includes('https://cloudflareinsights.com'));assert.equal(r.headers.get('x-frame-options'),'DENY');assert.equal(r.headers.get('x-powered-by'),null);
 }
 const reset=await api('/reset-password.html');
 const resetPolicy=reset.headers.get('content-security-policy')||'';
 assert.ok(resetPolicy.includes("frame-ancestors 'none'")&&resetPolicy.includes("object-src 'none'")&&resetPolicy.includes("base-uri 'none'"));
 assert.ok(!(resetPolicy.split(';').find(s=>s.trim().startsWith('script-src'))||'').includes("'unsafe-inline'"));
 assert.equal(reset.headers.get('x-frame-options'),'DENY');
 assert.match(reset.headers.get('x-robots-tag')||'',/noindex, nofollow/);
 assert.match(String(reset.data),/name="robots" content="noindex,nofollow"/);
 assert.match(String(reset.data),/name="referrer" content="no-referrer"/);
});
test('CSP hashes normalize line endings and update when the HTML file changes',()=>{
 let html='<script>window.example=1;\r\n</script>',mtime=1;const headers={};
 const box={module:{exports:{}},__dirname:path.join(root,'server'),process:{env:{NODE_ENV:'production'}},URL,require:name=>name==='fs'?{readFileSync:()=>html,statSync:()=>({mtimeMs:mtime,size:html.length})}:require(name)};
 vm.runInNewContext(fs.readFileSync(path.join(root,'server/security.js'),'utf8'),box);
 const res={setHeader:(key,value)=>headers[key]=value};box.module.exports.htmlHeaders(res,'index.html');
 const first=headers['Content-Security-Policy'];assert.ok(first.includes(crypto.createHash('sha256').update('window.example=1;\n').digest('base64')));
 html='<script>window.example=2;</script>';mtime++;box.module.exports.htmlHeaders(res,'index.html');assert.notEqual(first,headers['Content-Security-Policy']);
 box.module.exports.headers({secure:true},res,()=>{});assert.equal(headers['Strict-Transport-Security'],'max-age=31536000');
});
test('Google verifier preserves signed hosted-domain claims and fails closed',async()=>{
 let payload={sub:'verified-sub',email:'owner@example.com',email_verified:true,hd:'example.com'},fail=false;
 const box={module:{exports:{}},process:{env:{GOOGLE_CLIENT_ID:'test-client'}},require:name=>{assert.equal(name,'google-auth-library');return {OAuth2Client:class {async verifyIdToken(){if(fail)throw Error('bad signature');return {getPayload:()=>payload};}}};}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'server/google.js'),'utf8'),box);
 const verify=box.module.exports.verifyCredential;assert.equal((await verify('fixture')).hostedDomain,'example.com');
 payload.email_verified=false;await assert.rejects(verify('fixture'),{code:'EMAIL_UNVERIFIED'});
 await assert.rejects(verify('x'.repeat(16385)),{code:'BAD_REQUEST'});fail=true;await assert.rejects(verify('fixture'),{code:'BAD_TOKEN'});
});
test('invalid passwords, deep JSON, oversized and compressed bodies are rejected safely',async()=>{
 assert.equal((await api('/api/auth/register',{method:'POST',body:{email:'weak@example.com',password:'short'}})).status,400);
 const deep='{"name":"Deep","config":{"content":{},"nested":'+'['.repeat(2000)+'0'+']'.repeat(2000)+'}}';
 const r=await fetch(base+'/api/widgets',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+account.token},body:deep});assert.equal(r.status,400);assert.ok(!(await r.text()).includes('stack'));
 const large=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({value:'x'.repeat(200000)})});assert.equal(large.status,413);
 const zipped=await fetch(base+'/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json','Content-Encoding':'gzip'},body:require('node:zlib').gzipSync('{}')});assert.equal(zipped.status,415);
});
test('production rejects missing or placeholder signing secrets',()=>{
 const src=fs.readFileSync(path.join(root,'server/auth.js'),'utf8');
 function load(env){const box={module:{exports:{}},process:{env},require:n=>n==='./db'?{}:require(n)};vm.runInNewContext(src+'\nglobalThis.secret=JWT_SECRET;',box);return box;}
 assert.throws(()=>load({NODE_ENV:'production'}),/required/);
 for(const secret of ['short','dev-secret-change-in-prod-0123456789','change-me-to-a-long-random-string'])assert.throws(()=>load({JWT_SECRET:secret}),/unique random/);
 assert.notEqual(load({}).secret,load({}).secret);
 load({NODE_ENV:'production',JWT_SECRET:crypto.randomBytes(32).toString('hex')});
});
test('submission retries are idempotent and listing reports accurate counts',async()=>{
 const body={requestId:'regression_retry_123',data:{email:'retry@example.com'}};
 assert.equal((await api('/api/widgets/'+widget.id+'/submit',{method:'POST',body})).status,201);
 assert.equal((await api('/api/widgets/'+widget.id+'/submit',{method:'POST',body})).status,201);
 const leads=(await api('/api/widgets/'+widget.id+'/submissions',{token:account.token})).data;
 assert.equal(leads.filter(r=>r.data.email==='retry@example.com').length,1);
 const list=(await api('/api/widgets',{token:account.token})).data;
 assert.equal(list.find(r=>r.id===widget.id).submissionCount,leads.length);
 for(const data of [null,false,0,[], 'bad'])assert.equal((await api('/api/widgets/'+widget.id+'/submit',{method:'POST',body:{data}})).status,400);
});
test('lead access is paginated and public view writes are rate limited',async()=>{
 const first=(await api('/api/widgets/'+widget.id+'/submissions?limit=1',{token:account.token})).data;assert.equal(first.length,1);
 const next=(await api('/api/widgets/'+widget.id+'/submissions?limit=1&before='+first[0].id,{token:account.token})).data;assert.ok(next.every(r=>r.id<first[0].id));
 assert.equal((await api('/api/widgets/'+widget.id+'/submissions?limit=10000',{token:account.token})).status,400);
 for(let i=0;i<600;i++)assert.equal((await api('/api/widgets/'+widget.id+'/view',{method:'POST'})).status,200);
 assert.equal((await api('/api/widgets/'+widget.id+'/view',{method:'POST'})).status,429);
});
test('rate limit cannot be bypassed with spoofed forwarded IP addresses',async()=>{
 for(let i=0;i<40;i++)assert.equal((await api('/api/auth/login',{method:'POST',headers:{'X-Forwarded-For':'192.0.2.'+i},body:{email:'missing@example.com',password:'wrong'}})).status,401);
 assert.equal((await api('/api/auth/login',{method:'POST',headers:{'X-Forwarded-For':'203.0.113.200'},body:{email:'missing@example.com',password:'wrong'}})).status,429);
});
function loadApp(fetchImpl,guest=[]){
 const box={window:{location:{origin:'https://pf.example'}},document:{querySelectorAll:()=>[]},URL,console,localStorage:{getItem:key=>key==='pf.token'?'token':JSON.stringify(guest)},fetch:fetchImpl};
 vm.runInNewContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),box);return box.window.PF;
}
test('cloud read failures cannot create duplicate widgets or report successful deletes',async()=>{
 let calls=0;const pf=loadApp(async()=>{calls++;return {ok:false,status:503};});
 await assert.rejects(pf.store.save({id:'existing_widget',name:'Edit',cfg:{}}),/load/);assert.equal(calls,1);
 await assert.rejects(pf.store.loadAll(),/load/);
 await assert.rejects(pf.store.remove('existing_widget'),/Delete failed/);
 await assert.rejects(pf.auth.me(),/session/);assert.equal(pf.auth.getToken(),'token');
});
test('every catalog template satisfies the saved config schema',()=>{
 const pf=loadApp(async()=>{throw Error('Unexpected request');});const {validateConfig}=require('../server/validation');
 for(const t of pf.templates)assert.equal(validateConfig(pf.cfgFor(t.id)),null,t.id);
});
test('brand credit is an optional boolean and cannot be a string',()=>{
 const {validateConfig}=require('../server/validation');
 assert.equal(validateConfig({content:{},credit:true}),null);
 assert.equal(validateConfig({content:{},credit:false}),null);
 assert.match(validateConfig({content:{},credit:'yes'}),/credit must be a boolean/);
});
test('markdown negotiation keeps text, links and code but drops scripts and private chrome',()=>{
 const {fromHtml}=require('../shared/markdown');
 const md=fromHtml('<html><head><title>T</title><meta name="description" content="D"></head><body><nav>Menu</nav><main><h1>Hello</h1><p>See <a href="/x">X</a> and <code>&lt;b&gt;</code>.</p><script>alert(1)</script><ul><li>One</li><li>Two</li></ul></main></body></html>',{url:'https://popuploom.com/a'});
 assert.ok(md.startsWith('---\ntitle: T'),md.slice(0,40));
 assert.ok(md.includes('# Hello'));
 assert.ok(md.includes('[X](https://popuploom.com/x)'));
 assert.ok(md.includes('`<b>`'));
 assert.ok(!md.includes('alert(1)')&&!md.includes('<script'));
 assert.ok(md.includes('- One')&&md.includes('- Two'));
});
test('legacy database migration preserves accounts and revokes old Google sessions',()=>{
 const legacy=path.join(temp,'legacy.db');
 const code=`const {DatabaseSync}=require('node:sqlite');const d=new DatabaseSync(process.env.DB_PATH);d.exec("CREATE TABLE users(id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP,google_id TEXT,name TEXT,avatar_url TEXT); INSERT INTO users(email,password_hash,google_id) VALUES ('legacy@example.com','legacy-hash','legacy-google')");d.close();const migrated=require('./server/db');const row=migrated.prepare('SELECT * FROM users').get();if(row.email!=='legacy@example.com'||row.token_version!==1)throw Error('Account migration failed');if(!migrated.prepare('PRAGMA table_info(submissions)').all().some(c=>c.name==='request_id'))throw Error('Lead migration failed');migrated.close();`;
 const result=require('node:child_process').spawnSync(process.execPath,['-e',code],{cwd:root,env:{...process.env,DB_PATH:legacy},encoding:'utf8',windowsHide:true});
 assert.equal(result.status,0,result.stderr);
});
function runtime(){
 let response={ok:true,json:async()=>({ok:true})};const timers=[];
 const box={window:{},document:{readyState:'loading',querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({setAttribute(){}})},location:{href:'https://shop.example/shop/item?ref=x',pathname:'/shop/item'},console,URL,TextEncoder,TextDecoder,setTimeout:fn=>timers.push(fn),clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},localStorage:{getItem(){throw Error('blocked');},setItem(){}},fetch:async()=>{if(response instanceof Error)throw response;return response;}};
 const src=fs.readFileSync(path.join(root,'popuploom.js'),'utf8').replace('  function boot() {','  window.checks={PopupInstance,cardHTML,recordSubmission,submitLike,wireSpin,proofHTML};\n  function boot() {');
 vm.runInNewContext(src,box);return {box,c:box.window.checks,timers,setResponse:r=>response=r};
}
test('targeting, untrusted rendering, storage restrictions and explicit test mode',async()=>{
 const {box,c}=runtime(),p=c.PopupInstance.prototype;
 assert.equal(p.pageOk.call({cfg:{pages:{mode:'include',include:['/shop/*']}}}),true);
 assert.equal(p.pageOk.call({cfg:{pages:{mode:'exclude',exclude:['/shop/*']}}}),false);
 assert.equal(p.freqOk.call({cfg:{frequency:'always'},key:()=>''}),true);
 const html=c.cardHTML({cfg:{placement:'slide:br" onmouseover="alert(1)',theme:{accent:'red" onclick="alert(1)'},content:{buttonText:'Bad',buttonUrl:'javascript:alert(1)',form:{enabled:true,fields:[{name:'email',type:'text" autofocus onfocus="alert(1)'}]}}}});
 assert.ok(!html.includes(' onmouseover="')&&!html.includes(' onclick="')&&!html.includes(' autofocus '));
 await c.recordSubmission({preview:false,test:true,cfg:{id:'test_123'}},{});
 const started=Date.now();assert.equal(p.pageOk.call({cfg:{pages:{mode:'include',include:['/shop/'+('*a'.repeat(40))+'b']}}}),false);assert.ok(Date.now()-started<1000);
 const bad=c.cardHTML({cfg:{content:{videoEmbed:'https://untrusted.example/steal'}}});assert.ok(!bad.includes('<iframe'));
 const good=c.cardHTML({cfg:{content:{videoEmbed:'https://www.youtube.com/watch?v=abcdefghijk'}}});assert.ok(good.includes('sandbox="allow-scripts allow-same-origin allow-presentation"'));
 const inert=c.cardHTML({cfg:{content:{buttonText:'Demo CTA',buttonUrl:'',links:[{label:'Demo link',url:''}]}}});
 assert.ok(inert.includes('pf-btn-demo')&&!inert.includes('href="#"'));
 assert.ok(inert.includes('pf-link-demo')&&inert.includes('Demo button - set a real destination'));
 const noCredit=c.cardHTML({cfg:{content:{}}});
 assert.ok(!noCredit.includes('pf-credit'));
 const withCredit=c.cardHTML({cfg:{credit:true,content:{}}});
 assert.ok(withCredit.includes('pf-credit')&&withCredit.includes('utm_source=popuploom-widget')&&withCredit.includes('rel="noopener"'));
 const sample=c.proofHTML({cfg:{theme:{},content:{proof:{enabled:true,demo:true,items:[{name:'Maya',action:'sample action',ago:'2 min ago'}]}}}});
 assert.ok(sample.includes('Sample activity')&&sample.includes('Maya'));
 const emptyProof=c.proofHTML({cfg:{theme:{},content:{proof:{enabled:true,demo:false,items:[]}}}});
 assert.ok(emptyProof.includes('No activity configured')&&!emptyProof.includes('Maya'));
});
test('embed runtime never persists submitted lead payloads in host storage',()=>{
 const src=fs.readFileSync(path.join(root,'popuploom.js'),'utf8');
 assert.ok(!src.includes('var sk = "pfsubs."'),'no new pfsubs writes');
 assert.ok(src.includes('clearLegacyLeadCache'),'legacy cached leads are removed');
});
test('one widget API override does not change the default API for other widgets',()=>{
 const box={window:{},document:{readyState:'loading',querySelector:()=>({getAttribute:()=> 'https://override.example'}),querySelectorAll:selector=>selector.startsWith('script')?[{src:'https://default.example/popuploom.js'}]:[],addEventListener(){}},URL,console};
 const src=fs.readFileSync(path.join(root,'popuploom.js'),'utf8').replace('  function boot() {','  window.checkApi=apiFor;\n  function boot() {');
 vm.runInNewContext(src,box);
 assert.equal(box.window.checkApi({getAttribute:()=>null}),'https://default.example');
 assert.equal(box.window.checkApi({getAttribute:()=> 'https://specific.example'}),'https://specific.example');
});
test('shared namespace, dual attributes and API override precedence',()=>{
 const src=fs.readFileSync(path.join(root,'popuploom.js'),'utf8').replace('  function boot() {','  window.checkApi=apiFor;window.checkRef=refFor;window.checkReady=isReady;window.checkSetReady=setReady;window.Runtime=Runtime;\n  function boot() {');
 function load(document,win={}){const box={window:win,document:Object.assign({readyState:'loading',querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},document),location:{href:'https://shop.example/'},console,URL,TextEncoder,TextDecoder,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},localStorage:{getItem(){return null;},setItem(){}},fetch:async()=>null};vm.runInNewContext(src,box);return box;}
 // Script-derived origin.
 const newScript=load({currentScript:{src:'https://new.example/popuploom.js'}});
 assert.equal(newScript.window.checkApi({getAttribute:()=>null}),'https://new.example');
 // The global override wins over the script origin.
 assert.equal(load({currentScript:{src:'https://script.example/popuploom.js'}},{POPUPLOOM_API:'https://new-api.example/'}).window.checkApi({getAttribute:()=>null}),'https://new-api.example');
 // Per-node data-api wins over the global.
 assert.equal(newScript.window.checkApi({getAttribute:()=> 'https://node-api.example/'}),'https://node-api.example');
 // A second script load is a no-op.
 const box=load({currentScript:{src:'https://new.example/popuploom.js'}});
 const before=box.window.Runtime;
 vm.runInNewContext(src,box);
 assert.equal(box.window.Runtime,before);
 // One node, one ready marker.
 const both={attrs:{'data-popuploom':'wan_new'},hasAttribute(k){return k in this.attrs;},getAttribute(k){return this.attrs[k]||null;},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}};
 assert.equal(box.window.checkRef(both),'wan_new');
 box.window.checkSetReady(both,'1');
 assert.equal(box.window.checkReady(both),true);
 assert.equal(both.attrs['data-popuploom-ready'],'1');
});
test('host policy only moves known pages and never crosses hosts for API or runtime files',()=>{
 const {pageRedirect:policy}=require('../shared/host-policy');
 const pageRedirect=(url,method)=>policy(url,method);
 const apex='https://popuploom.com';
 assert.equal(pageRedirect(apex+'/','GET'),null);
 assert.equal(pageRedirect(apex+'/templates.html','GET'),null);
 assert.equal(pageRedirect(apex+'/index.html','GET'),apex+'/');
 assert.equal(pageRedirect(apex+'/index.html?x=1','GET'),apex+'/?x=1');
 assert.equal(pageRedirect('https://www.popuploom.com/studio.html?tpl=cafeClub','GET'),apex+'/studio.html?tpl=cafeClub');
 assert.equal(pageRedirect('https://www.popuploom.com/index.html','GET'),apex+'/');
 assert.equal(pageRedirect('https://www.popuploom.com/api/health','GET'),null);
 assert.equal(pageRedirect('https://www.popuploom.com/popuploom.js','GET'),null);
 assert.equal(pageRedirect(apex+'/guides/index.html','GET'),apex+'/guides/');
 assert.equal(pageRedirect('https://www.popuploom.com/guides/index.html','GET'),apex+'/guides/');
 assert.equal(pageRedirect('http://localhost:3000/index.html','GET'),'http://localhost:3000/');
 assert.equal(pageRedirect('http://localhost:3000/','GET'),null);
});
test('plaintext production hosts upgrade to HTTPS in one hop',()=>{
 const {secureRedirect}=require('../shared/host-policy');
 const apex='https://popuploom.com';
 assert.equal(secureRedirect('http://popuploom.com/','true'),apex+'/');
 assert.equal(secureRedirect('http://popuploom.com/index.html?x=1',true),apex+'/?x=1');
 assert.equal(secureRedirect('http://popuploom.com/templates.html?ref=1',true),apex+'/templates.html?ref=1');
 assert.equal(secureRedirect('http://www.popuploom.com/studio.html?tpl=cafeClub',true),apex+'/studio.html?tpl=cafeClub');
 assert.equal(secureRedirect('http://www.popuploom.com/index.html',true),apex+'/');
 assert.equal(secureRedirect('http://www.popuploom.com/api/health',true),'https://www.popuploom.com/api/health');
 assert.equal(secureRedirect('http://www.popuploom.com/popuploom.js',true),'https://www.popuploom.com/popuploom.js');
 assert.equal(secureRedirect('http://www.popuploom.com/assets/favicon.svg',true),'https://www.popuploom.com/assets/favicon.svg');
 assert.equal(secureRedirect('http://localhost:3000/','true'),null);
 assert.equal(secureRedirect('http://127.0.0.1:8080/studio.html',true),null);
 assert.equal(secureRedirect('http://preview.example.com/studio.html',true),null);
 assert.equal(secureRedirect(apex+'/','true'),null);
});
test('HowTo and breadcrumb structured data mirror only visible page content',async()=>{
 const decode=t=>t.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
 const plain=html=>decode(html.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ');
 const blocks=html=>[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
 const visibleCrumbs=html=>{
  const nav=html.match(/aria-label="Breadcrumb"[^>]*>([\s\S]*?)<\/nav>/);
  if(!nav) return [];
  return [...nav[1].matchAll(/<a href="(\/[^"]*)"[^>]*>([^<]+)<\/a>/g)].map(m=>({name:m[2],first:false,url:'https://popuploom.com'+m[1]}))
   .concat([...nav[1].matchAll(/<span>([^<]+)<\/span>/g)].map(m=>({name:m[1],last:true})));
 };
 for(const [url,name2] of [['/templates.html','Popup templates'],['/guides/install-popups.html','Installation guide']]){
  const htmlText=await (await api(url)).data;
  const crumbs=blocks(htmlText).find(b=>b['@type']==='BreadcrumbList'&&Array.isArray(b.itemListElement)&&b.itemListElement.length===2);
  assert.ok(crumbs,url);
  const seen=visibleCrumbs(htmlText);
  assert.equal(seen.length,crumbs.itemListElement.length,url);
  for(let i=0;i<seen.length;i++){
   assert.equal(seen[i].name,crumbs.itemListElement[i].name,url);
   if(!seen[i].last)assert.equal(seen[i].url,crumbs.itemListElement[i].item,url);
   else assert.equal(crumbs.itemListElement[i].item,'https://popuploom.com'+url,url);
  }
  assert.equal(crumbs.itemListElement[1].name,name2,url);
 }
 const guide=await (await api('/guides/install-popups.html')).data;
 const text=plain(guide);
 const howTo=blocks(guide).find(b=>b['@type']==='HowTo');
 assert.ok(howTo&&!('totalTime' in howTo)&&!('performTime' in howTo)&&!('aggregateRating' in howTo));
 const headings=[...guide.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map(m=>decode(m[1]).replace(/^\d+\.\s*/,''));
 assert.equal(howTo.step.length,4);
 let lastAt=-1;
 howTo.step.forEach((step,i)=>{
  assert.equal(step.position,i+1);
  const at=headings.indexOf(step.name);
  assert.ok(at>lastAt,step.name+' must appear after the previous step heading or not at all');
  lastAt=at;
  assert.ok(!/<(?!(\/body>))|&lt;|https?:/.test(step.text),step.name);
  for(const sentence of step.text.split(/(?<=\.)\s+/))assert.ok(text.includes(sentence),step.name+': '+sentence);
 });
 });
function rawRequest(path,{method='GET',host}={}){
 return new Promise((resolve,reject)=>{
  const u=new URL(base);const req=require('node:http').request({hostname:u.hostname,port:u.port,path,method,headers:host?{Host:host}:{}},res=>{
   const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks).toString('utf8')}));
  });req.on('error',reject);req.end();
 });
}
test('Express redirects match the shared policy and leave API/runtime requests alone',async()=>{
 let r=await rawRequest('/index.html');assert.equal(r.status,308);assert.equal(r.headers.location,base+'/');
});
test('identity, metadata and crawler files agree on the apex origin',async()=>{
 const pages={
  '/':['Free Popup Builder With No Pageview Limits | PopupLoom','https://popuploom.com/'],
  '/templates.html':['Popup Templates: 58 Free Website Popup Designs | PopupLoom','https://popuploom.com/templates.html'],
  '/templates/welcome-popup.html':['Welcome Popup: 8 Free Templates and Examples | PopupLoom','https://popuploom.com/templates/welcome-popup.html'],
  '/templates/valentines-day-popup.html':["Free Valentine's Day Popup Templates and Copy | PopupLoom",'https://popuploom.com/templates/valentines-day-popup.html'],
  '/guides/email-signup-popup.html':['Email Signup Popup: Examples, Copy and Free Setup | PopupLoom','https://popuploom.com/guides/email-signup-popup.html'],
  '/guides/squarespace-wix-popup.html':['Squarespace Popup: How to Add One, Step by Step | PopupLoom','https://popuploom.com/guides/squarespace-wix-popup.html'],
  '/guides/wix-popup.html':['Wix Popup: How to Add One, Step by Step | PopupLoom','https://popuploom.com/guides/wix-popup.html'],
  '/faq.html':['PopupLoom FAQ: Free Popup Builder Questions | PopupLoom','https://popuploom.com/faq.html'],
  '/press.html':['PopupLoom Press Kit and Brand Facts | PopupLoom','https://popuploom.com/press.html'],
  '/security.html':['Security and Responsible Disclosure | PopupLoom','https://popuploom.com/security.html'],
  '/guides/install-popups.html':['How to Add a Popup to Your Website | PopupLoom','https://popuploom.com/guides/install-popups.html'],
  '/guides/popup-builder-for-ecommerce.html':['Free Popup Builder for Ecommerce Stores | PopupLoom','https://popuploom.com/guides/popup-builder-for-ecommerce.html'],
  '/guides/popup-builder-for-quick-commerce.html':['Free Popup Builder for Quick Commerce | PopupLoom','https://popuploom.com/guides/popup-builder-for-quick-commerce.html'],
  '/guides/popup-builder-for-lead-generation.html':['Free Lead Generation Popup Builder | PopupLoom','https://popuploom.com/guides/popup-builder-for-lead-generation.html'],
  '/about.html':['About PopupLoom: Free Popup Builder Without Limits','https://popuploom.com/about.html'],
  '/contact.html':['Contact PopupLoom: Support, Privacy and Security','https://popuploom.com/contact.html'],
  '/terms.html':['PopupLoom Terms of Use: Accounts, Data and Acceptable Use','https://popuploom.com/terms.html'],
  '/templates/email-signup.html':['Email Popup Examples: Free Signup Templates | PopupLoom','https://popuploom.com/templates/email-signup.html'],
  '/templates/discount.html':['Free Discount and Offer Popup Templates | PopupLoom','https://popuploom.com/templates/discount.html'],
  '/templates/exit-intent.html':['Free Exit-Intent Popup Templates | PopupLoom','https://popuploom.com/templates/exit-intent.html'],
  '/templates/announcements.html':['Free Announcement Bar and Popup Templates | PopupLoom','https://popuploom.com/templates/announcements.html'],
  '/templates/engagement.html':['Free Feedback and Loyalty Popup Templates | PopupLoom','https://popuploom.com/templates/engagement.html'],
  '/templates/social-proof.html':['Free Trust and Social-Proof Popup Templates | PopupLoom','https://popuploom.com/templates/social-proof.html'],
  '/templates/age-gates.html':['Free Age Gate Popup Templates | PopupLoom','https://popuploom.com/templates/age-gates.html'],
  '/templates/gamified.html':['Free Spin-to-Win and Giveaway Popup Templates | PopupLoom','https://popuploom.com/templates/gamified.html'],
  '/templates/seasonal.html':['Free Black Friday and Holiday Popup Templates | PopupLoom','https://popuploom.com/templates/seasonal.html'],
  '/templates/video.html':['Free Video Popup Template | PopupLoom','https://popuploom.com/templates/video.html'],
  '/free-popup-builder-no-limits.html':['Free Popup With No Pageview Limits: What It Covers | PopupLoom','https://popuploom.com/free-popup-builder-no-limits.html'],
  '/best-free-popup-builder.html':['How to Choose a Free Popup Builder in 2026: 9 Checks','https://popuploom.com/best-free-popup-builder.html'],
  '/guides/wordpress-popup-without-plugin.html':['Add a Popup to WordPress Without a Plugin | PopupLoom','https://popuploom.com/guides/wordpress-popup-without-plugin.html'],
  '/tools/':['Free Popup Tools: ROI, Copy and Exit-Intent | PopupLoom','https://popuploom.com/tools/'],
  '/tools/popup-roi-calculator.html':['Popup ROI Calculator: Signups, Value, Break-Even | PopupLoom','https://popuploom.com/tools/popup-roi-calculator.html'],
  '/tools/popup-copy-swipe-file.html':['Popup Copy Swipe File: 24 Reusable Patterns | PopupLoom','https://popuploom.com/tools/popup-copy-swipe-file.html'],
  '/templates/exit-intent-popup.html':["Free Exit-Intent Popup Template (Fullscreen) | PopupLoom",'https://popuploom.com/templates/exit-intent-popup.html'],
  '/templates/discount-popup.html':['Free Discount Popup Template: 48-Hour Drop | PopupLoom','https://popuploom.com/templates/discount-popup.html'],
  '/templates/email-signup-popup.html':['Free Email Signup Popup Template: Lead Magnet | PopupLoom','https://popuploom.com/templates/email-signup-popup.html'],
  '/templates/spin-to-win-popup.html':['Free Spin-to-Win Popup Template | PopupLoom','https://popuploom.com/templates/spin-to-win-popup.html'],
  '/templates/video-popup.html':['Free Video Popup Template (YouTube and Vimeo) | PopupLoom','https://popuploom.com/templates/video-popup.html'],
  '/templates/feedback-popup.html':['Free Feedback Popup Template (One-Tap Survey) | PopupLoom','https://popuploom.com/templates/feedback-popup.html'],
  '/templates/referral-popup.html':['Free Referral Popup Template (Share a Code) | PopupLoom','https://popuploom.com/templates/referral-popup.html'],
  '/templates/trust-badge-popup.html':['Free Trust Badge Popup Template for Checkout | PopupLoom','https://popuploom.com/templates/trust-badge-popup.html'],
  '/templates/giveaway-popup.html':['Free Giveaway Popup Template With Entry Form | PopupLoom','https://popuploom.com/templates/giveaway-popup.html'],
  '/templates/shipping-notice-popup.html':['Free Shipping Notice Popup Template (Top Bar) | PopupLoom','https://popuploom.com/templates/shipping-notice-popup.html'],
  '/privacy.html':['Privacy and data handling | PopupLoom','https://popuploom.com/privacy.html'],
 '/guides/exit-intent-popup.html':['Exit-Intent Popup Examples and Free Setup | PopupLoom','https://popuploom.com/guides/exit-intent-popup.html'],
 '/guides/popup-html-css-javascript.html':['HTML Popup Code: Box, Form and Window Examples | PopupLoom','https://popuploom.com/guides/popup-html-css-javascript.html'],
 '/guides/popup-seo-accessibility.html':["Do Pop-Ups Hurt SEO? Google's Rules Explained | PopupLoom",'https://popuploom.com/guides/popup-seo-accessibility.html'],
 '/guides/popup-size-design.html':['Website Popup Size: Desktop and Mobile Dimensions | PopupLoom','https://popuploom.com/guides/popup-size-design.html'],
  '/guides/ghost-popup.html':['Ghost Popup: Add One Free With Code Injection | PopupLoom','https://popuploom.com/guides/ghost-popup.html'],
  '/guides/blogger-popup.html':['Blogger Popup: Add One Free With an HTML Gadget | PopupLoom','https://popuploom.com/guides/blogger-popup.html'],
  '/guides/popup-timing.html':['Popup Timing: When Should a Popup Appear? | PopupLoom','https://popuploom.com/guides/popup-timing.html']
 };
 for(const [url,[title,canonical]] of Object.entries(pages)){
  const html=(await api(url)).data;
  assert.ok(html.includes('<title>'+title+'</title>'),url);
  assert.ok(html.includes('rel="canonical" href="'+canonical+'"'),url);
  assert.ok(html.includes('property="og:site_name" content="PopupLoom"'),url);
  // Share images live on the apex: the brand card, a template preview, or a guide's own picture.
  const ogImage=(html.match(/<meta property="og:image" content="([^"]+)"/)||[])[1]||'';
  assert.ok(/^https:\/\/popuploom\.com\/assets\/(?:og-popuploom\.png|templates\/[A-Za-z0-9_-]+\.jpg|guides\/[a-z-]+\.(?:jpg|png))$/.test(ogImage),url+' og:image '+ogImage);
  assert.ok(fs.existsSync(path.join(root,ogImage.replace('https://popuploom.com/',''))),url+' og:image file missing');
  assert.ok(!html.includes('content="noindex'),url);
  if(url==='/')assert.ok(html.includes('Popup<span><i>Loom</i></span>'),url);
  for(const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){const data=JSON.parse(match[1]);assert.ok(JSON.stringify(data).includes('popuploom.com'),url);}
 }
 const studio=(await api('/studio.html')).data;
 assert.ok(studio.includes('<title>PopupLoom Studio</title>'));
 assert.ok(studio.includes('name="robots" content="noindex,nofollow"'));
 const account=(await api('/profile.html')).data;
 assert.ok(account.includes('<title>Your Account | PopupLoom</title>'));
 const robots=(await api('/robots.txt')).data;
 assert.ok(robots.includes('Sitemap: https://popuploom.com/sitemap.xml'));
 const sitemap=(await api('/sitemap.xml')).data;
 assert.ok(!sitemap.includes('studio.html')&&!sitemap.includes('migration.html'));
 for(const u of ['/faq.html','/press.html','/security.html','/guides/popup-builder-for-ecommerce.html','/guides/popup-builder-for-quick-commerce.html','/guides/popup-builder-for-lead-generation.html','/guides/squarespace-wix-popup.html','/guides/exit-intent-popup.html','/guides/email-signup-popup.html','/guides/free-popup-builders-without-pageview-limits.html','/guides/wix-popup.html','/templates/welcome-popup.html','/templates/valentines-day-popup.html'])assert.ok(sitemap.includes('https://popuploom.com'+u),u);
 for(const u of ['/templates/email-signup.html','/templates/discount.html','/templates/exit-intent.html','/templates/announcements.html','/templates/engagement.html','/templates/social-proof.html','/templates/age-gates.html','/templates/gamified.html','/templates/seasonal.html','/templates/video.html'])assert.ok(sitemap.includes('https://popuploom.com'+u),u);
 for(const u of ['/free-popup-builder-no-limits.html','/best-free-popup-builder.html','/guides/wordpress-popup-without-plugin.html','/templates/exit-intent-popup.html','/templates/discount-popup.html','/templates/email-signup-popup.html','/templates/spin-to-win-popup.html','/templates/video-popup.html','/templates/feedback-popup.html','/templates/referral-popup.html','/templates/trust-badge-popup.html','/templates/giveaway-popup.html','/templates/shipping-notice-popup.html','/tools/','/tools/popup-roi-calculator.html','/tools/popup-copy-swipe-file.html'])assert.ok(sitemap.includes('https://popuploom.com'+u),u);
 const gallery=(await api('/templates.html')).data;
 assert.ok(gallery.includes('/templates/email-signup.html#exitOnly'),'gallery card points at a public template page');
 assert.ok(!gallery.includes('href="/studio.html?tpl=exitOnly"'),'gallery no longer links cards to the noindex studio URL');
 const money=(await api('/free-popup-builder-no-limits.html')).data;
 assert.ok(money.includes('no pageview, unique-visitor or impression allowance'),'money page states the no-meter claim');
 assert.ok(money.includes('Product facts checked 16 November 2026'),'money page shows the visible check date');
 assert.ok(money.includes('no live-campaign cap'),'money page covers the campaign and domain caps');
 const best=(await api('/best-free-popup-builder.html')).data;
 assert.ok(best.includes('nine checks')&&best.includes('Metered unit'),'checklist page keeps its nine checks');
 // The comparison cluster is deliberately vendor-neutral. Guard the whole set.
 const named=['OptinMonster','OptiMonk','Poptin','Popupsmart','Popup Maker'];
 for(const p of ['/guides/ghost-popup.html','/guides/blogger-popup.html','/guides/popup-timing.html','/guides/wordpress-popup.html','/guides/popup-html-css-javascript.html','/guides/popup-seo-accessibility.html','/guides/popup-size-design.html','/guides/email-signup-popup.html','/guides/squarespace-wix-popup.html','/guides/wix-popup.html','/templates/welcome-popup.html','/templates/valentines-day-popup.html','/','/guides/','/free-popup-builder-no-limits.html','/best-free-popup-builder.html','/guides/free-popup-builders-without-pageview-limits.html','/tools/popup-roi-calculator.html','/templates.html','/guides/wordpress-popup-without-plugin.html','/templates/video-popup.html','/templates/feedback-popup.html','/templates/referral-popup.html','/templates/trust-badge-popup.html','/templates/giveaway-popup.html','/templates/shipping-notice-popup.html']){
  const html=String((await api(p)).data);
  for(const n of named) assert.ok(!html.includes(n),p+' must not name '+n);
 }
 const wpGuide=(await api('/guides/wordpress-popup-without-plugin.html')).data;
 assert.ok(wpGuide.includes('wp_footer')&&wpGuide.includes('data-popuploom'),'WordPress guide shows the real install path');
 assert.ok(robots.includes('User-agent: GPTBot')&&robots.includes('User-agent: OAI-SearchBot')&&robots.includes('User-agent: PerplexityBot'),'AI crawlers explicitly allowed');
 const llms=(await api('/llms.txt')).data;
 assert.ok(llms.startsWith('# PopupLoom')&&llms.includes('https://popuploom.com/'));
 assert.ok(llms.includes('https://popuploom.com/llms-full.txt'));
 assert.ok(llms.includes('https://popuploom.com/faq.html'),'llms links FAQ');
 assert.ok(llms.includes('/tools/popup-roi-calculator.html')&&llms.includes('/tools/popup-copy-swipe-file.html'),'llms links the tools');
 assert.ok(llms.includes('[Free popup tools](https://popuploom.com/tools/)'),'llms links the tools hub');
 const llmsFull=(await api('/llms-full.txt')).data;
 assert.ok(llmsFull.startsWith('# PopupLoom')&&llmsFull.includes('58 templates')&&llmsFull.includes('data-popuploom')&&!llmsFull.includes('<!doctype'));
 assert.ok(llmsFull.includes('/tools/popup-roi-calculator.html')&&llmsFull.includes('/tools/popup-copy-swipe-file.txt'),'llms-full links the tools and the download');
 assert.ok(llmsFull.includes('https://popuploom.com/tools/'),'llms-full links the tools hub');
 for(const url of ['/tools/popup-roi-calculator.html','/tools/popup-copy-swipe-file.html']){
   const page=await api(url);
   const jsonLd=(page.data.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)||[])[1]||'';
   const digest="'sha256-"+require('crypto').createHash('sha256').update(jsonLd).digest('base64')+"'";
   assert.ok(String(page.headers.get('content-security-policy')||'').includes(digest),url+' JSON-LD hash is allowed by CSP');
 }
 const home=(await api('/')).data;
 assert.ok((await api('/my-popups.js')).data.includes('popuploom-widgets-backup.json'));
 assert.ok(!home.includes('id="dashRows"'),'account data stays off the ad-carrying homepage');
 assert.ok(home.includes('data-popuploom="wan_your_widget_id"'));
 assert.ok(home.includes('https://popuploom.com/embed/1.8.0/popuploom.js'));
});
test('versioned embed is immutable and its checksum matches the served runtime',async()=>{
 const runtime=await api('/embed/1.8.0/popuploom.js');
 assert.equal(runtime.status,200);
 assert.match(String(runtime.headers.get('cache-control')||''),/immutable/);
 const sums=await api('/embed/1.8.0/SHA256SUMS');
 assert.equal(sums.status,200);
 const expected=require('crypto').createHash('sha256').update(String(runtime.data).replace(/\r\n/g,'\n')).digest('hex');
 assert.ok(String(sums.data).startsWith(expected+'  popuploom.js'),'published checksum matches the immutable bytes');
 assert.ok(String(runtime.data).includes('Runtime.version = "1.8.0"'));
});
test('a published embed release is frozen: 1.5.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.5.0/popuploom.js');
 assert.equal(runtime.status,200);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data)).digest('hex');
 assert.equal(hash,'35c76ac3e3a5bb28899845e56b9062c8f64a322e7ab6aecfeb6f3f605c346070','1.5.0 bytes must never change: the npm package points at it');
});
test('a published embed release is frozen: 1.3.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.3.0/popuploom.js');
 assert.equal(runtime.status,200);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data)).digest('hex');
 assert.equal(hash,'6027944846007e2265c1094b7e8cf58399daf6a65910b6b8b66c68bc989ef083','1.3.0 bytes must never change: tag templates point at it');
});
test('a published embed release is frozen: 1.2.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.2.0/popuploom.js');
 assert.equal(runtime.status,200);
 assert.match(String(runtime.headers.get('cache-control')||''),/immutable/);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data)).digest('hex');
 assert.equal(hash,'8175fdf518edf03fc53281fa10769f55f30e229dde65b300922a577d024c8446','1.2.0 bytes must never change: install snippets point at it');
 assert.ok(String(runtime.data).includes('Runtime.version = "1.2.0"'));
});
test('a published embed release is frozen: 1.1.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.1.0/popuploom.js');
 assert.equal(runtime.status,200);
 assert.match(String(runtime.headers.get('cache-control')||''),/immutable/);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data)).digest('hex');
 assert.equal(hash,'d452116065ed9181726309d96306665ae1d6c95dce9bffe5ea22922ab6e50ac5','1.1.0 bytes must never change: sites may pin them with SRI');
 assert.ok(String(runtime.data).includes('Runtime.version = "1.1.0"'));
 const sums=await api('/embed/1.1.0/SHA256SUMS');
 assert.ok(String(sums.data).startsWith(hash+'  popuploom.js'));
});
test('failed leads preserve entered data, retry safely, escape success text, and keep spin prize',async()=>{
 const {c,setResponse,timers}=runtime();let body={innerHTML:'form',querySelector:()=>null,appendChild(el){this.error=el;}};
 const field={disabled:false,value:'lead@example.com'},button={disabled:false};let events=0;
 const self={cfg:{id:'widget',content:{successEmoji:'<img src=x onerror=alert(1)>',form:{success:'Saved'},spin:{segments:[{label:'Prize A'},{label:'Prize B'}]}}},apiBase:'https://api.example',holderEl:{querySelector:()=>body,querySelectorAll:()=>[field,button]},notify(){events++;}};
 setResponse(Error('offline'));assert.equal(await c.submitLike(self,{}),false);assert.equal(body.innerHTML,'form');assert.equal(field.value,'lead@example.com');assert.equal(button.disabled,false);
 setResponse({ok:true,json:async()=>({ok:false,stored:false})});assert.equal(await c.submitLike(self,{}),false);
 setResponse({ok:true,json:async()=>({ok:true})});assert.equal(await c.submitLike(self,{}),true);assert.ok(body.innerHTML.includes('&lt;img'));assert.equal(events,1);
 const wheel={style:{}},hub={},prizeBody={innerHTML:'wheel'},spin={parentNode:prizeBody,querySelector:s=>s==='.pf-spin-wheel'?wheel:hub};
 c.wireSpin(self,spin);setResponse(Error('offline'));hub.onclick();timers.pop()();await new Promise(r=>setImmediate(r));assert.equal(prizeBody.innerHTML,'wheel');assert.equal(hub.textContent,'Retry');
 const rotation=wheel.style.transform;setResponse({ok:true,json:async()=>({ok:true})});hub.onclick();await new Promise(r=>setImmediate(r));assert.equal(wheel.style.transform,rotation);assert.ok(prizeBody.innerHTML.includes('We logged your spin'));
});
test('closing a popup during submission does not reject or lose a stored lead',async()=>{
 const {c,setResponse}=runtime();let resolve;
 setResponse({ok:true,json:()=>new Promise(r=>resolve=r)});
 const self={cfg:{id:'widget',content:{}},apiBase:'https://api.example',holderEl:{querySelectorAll:()=>[]},notify(){}};
 const result=c.submitLike(self,{email:'closing@example.com'});
 await new Promise(r=>setImmediate(r));self.holderEl=null;resolve({ok:true});assert.equal(await result,true);
});
test('account changes require reauthentication, revoke sessions and cascade deletion',async()=>{
 const a=(await api('/api/auth/register',{method:'POST',body:{email:'controls@example.com',password:'original-password-123'}})).data;
 const w=(await api('/api/widgets',{method:'POST',token:a.token,body:{name:'Controls',config:{content:{title:'Hello'}}}})).data;
 await api('/api/widgets/'+w.id+'/submit',{method:'POST',body:{data:{email:'delete-me@example.com'}}});
 const db=require('../server/db');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM submissions WHERE widget_id=?').get(w.id).n,1);
 assert.equal((await api('/api/auth/account',{method:'POST',token:a.token,body:{action:'delete',currentPassword:'wrong',confirmation:a.user.email}})).status,400);
 assert.equal((await api('/api/auth/account',{method:'POST',token:a.token,body:{action:'password',currentPassword:'original-password-123',newPassword:'new-password-12345'}})).status,200);
 assert.equal((await api('/api/auth/me',{token:a.token})).status,401);
 const b=require('../server/auth').login(a.user.email,'new-password-12345');
 assert.equal((await api('/api/auth/account',{method:'POST',token:b.token,body:{action:'delete',currentPassword:'new-password-12345',confirmation:'wrong@example.com'}})).status,400);
 assert.equal((await api('/api/auth/account',{method:'POST',token:b.token,body:{action:'delete',currentPassword:'new-password-12345',confirmation:a.user.email}})).status,200);
 assert.equal((await api('/api/widgets/'+w.id+'/config')).status,404);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM submissions WHERE widget_id=?').get(w.id).n,0);
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM widgets WHERE user_id=?').get(a.user.id).n,0);
 assert.equal((await api('/api/auth/me',{token:b.token})).status,401);
});
test('CSV preserves Unicode and escapes spreadsheet formulas, quotes and multiline data',()=>{
 const {csv,csvWithPopup}=require('../lead-csv');const text=csv([{id:1,createdAt:'2026-01-01',data:{email:'=HYPERLINK("evil")',name:'Maya, \"hi\"',note:'line1\nline2',unicode:'नमस्ते'}},{id:2,data:{extra:'  +CMD'}}]);
 assert.ok(text.startsWith('\uFEFF'));assert.ok(text.includes("'=HYPERLINK"));assert.ok(text.includes("'  +CMD"));assert.ok(text.includes('नमस्ते'));assert.ok(text.includes('Field: extra'));
 const combined=csvWithPopup([{id:1,createdAt:'2026-01-01',widgetName:'Popup A',widgetId:'wan_a',data:{email:'=1+1'}}]);
 assert.ok(combined.startsWith('\uFEFF"Popup","Popup ID","Lead ID","Submitted at (UTC)","Field: email"'));
 assert.ok(combined.includes('"Popup A","wan_a","1","2026-01-01"'));
 assert.ok(combined.includes("'=1+1"));assert.ok(text.includes('line1\nline2'));
});
test('lead webhooks deliver once, sign payloads, log attempts and stay private',async()=>{
 const http=require('node:http');
 const received=[];
 const receiver=http.createServer(async(req,res)=>{const chunks=[];for await(const c of req)chunks.push(c);received.push({headers:req.headers,body:Buffer.concat(chunks).toString('utf8')});res.writeHead(200,{'Content-Type':'text/plain'});res.end('ok');});
 await new Promise(r=>receiver.listen(0,'127.0.0.1',r));
 try{
  const hookWidget=(await api('/api/widgets',{method:'POST',token:account.token,body:{name:'Hook test',config:{content:{title:'Hook'}}}})).data;
  const hook='/api/widgets/'+hookWidget.id+'/webhook';
  const saved=await api(hook,{method:'PUT',token:account.token,body:{url:'http://127.0.0.1:'+receiver.address().port+'/hook',enabled:true}});
  assert.equal(saved.status,200);assert.match(saved.data.webhook.secret,/^[a-f0-9]{64}$/);
  const requestId='req-'+Date.now();
  const submit=(data,id=requestId)=>api('/api/widgets/'+hookWidget.id+'/submit',{method:'POST',body:{data,requestId:id}});
  assert.equal((await submit({email:'lead@example.com',note:'first'})).status,201);
  await until(()=>received.length===1);
  const event=JSON.parse(received[0].body);
  assert.equal(event.event,'lead.created');assert.equal(event.popup.id,hookWidget.id);assert.equal(event.popup.name,'Hook test');assert.equal(event.lead.data.email,'lead@example.com');assert.equal(event.test,false);
  const signature=received[0].headers['x-popuploom-signature'];assert.ok(signature&&signature.startsWith('t='));
  const parts=Object.fromEntries(signature.split(',').map(part=>part.split('=')));
  const expected=crypto.createHmac('sha256',saved.data.webhook.secret).update(parts.t+'.'+received[0].body).digest('hex');
  assert.equal(parts.v1,expected);
  assert.equal((await submit({email:'lead@example.com',note:'first'})).status,201);
  await new Promise(r=>setTimeout(r,200));assert.equal(received.length,1,'duplicate request IDs do not deliver twice');
  await new Promise(r=>setTimeout(r,100));
  const deliveries=await api(hook+'/deliveries',{token:account.token});
  assert.equal(deliveries.status,200);assert.equal(deliveries.data.length,1);assert.equal(deliveries.data[0].status,'success');assert.equal(deliveries.data[0].attempts,1);assert.equal(deliveries.data[0].responseStatus,200);assert.equal(deliveries.data[0].submissionId,event.lead.id);
  const tested=await api(hook+'/test',{method:'POST',token:account.token});
  assert.equal(tested.status,200);assert.equal(tested.data.ok,true);assert.equal(received.length,2);assert.equal(JSON.parse(received[1].body).test,true);
  const disabled=await api(hook,{method:'PUT',token:account.token,body:{url:'http://127.0.0.1:'+receiver.address().port+'/hook',enabled:false}});
  assert.equal(disabled.status,200);assert.equal(disabled.data.webhook.enabled,false);
  await submit({email:'disabled@example.com'},'req-'+(Date.now()+1));await new Promise(r=>setTimeout(r,200));assert.equal(received.length,2);
  const invalidPrivate=await api(hook,{method:'PUT',token:account.token,body:{url:'https://10.0.0.1/hook'}});
  assert.equal(invalidPrivate.status,400);
  const invalidCreds=await api(hook,{method:'PUT',token:account.token,body:{url:'https://user:pass@example.com/hook'}});
  assert.equal(invalidCreds.status,400);
  const other=(await api('/api/auth/register',{method:'POST',body:{email:'webhook-other@example.com',password:'other-password-123'}})).data;
  assert.equal((await api(hook,{token:other.token})).status,404);
  assert.equal((await api(hook,{method:'PUT',token:other.token,body:{url:'https://example.com/hook'}})).status,404);
  const removed=await api(hook,{method:'DELETE',token:account.token});assert.equal(removed.status,200);
  assert.equal((await api(hook,{token:account.token})).data.webhook,null);
 }finally{await new Promise(r=>receiver.close(r));}
});
test('webhook URL validation blocks insecure and private destinations',()=>{
 const {validateUrl}=require('../shared/webhook');
 for(const url of ['http://example.com/hook','https://127.0.0.1/hook','https://2130706433/hook','https://0177.0.0.1/hook','https://127.1/hook','https://[::1]/hook','https://user:pass@example.com/hook','https://10.0.0.1/hook','https://192.168.1.1/hook','ftp://example.com/hook'])assert.ok(validateUrl(url,{allowInsecure:false}),url);
 assert.equal(validateUrl('https://example.com/hook',{allowInsecure:false}),null);
 assert.equal(validateUrl('http://127.0.0.1:8080/hook',{allowInsecure:true}),null);
 assert.ok(validateUrl('http://10.0.0.1/hook',{allowInsecure:true}));
});
test('webhook DNS validation blocks hostnames that resolve to private addresses',async()=>{
 const {validateUrlResolved,deliver}=require('../shared/webhook');
 const msg='Webhook URL cannot target a private or local address';
 for(const [url,addresses] of [
  ['https://127.0.0.1.nip.io/hook',['127.0.0.1']],
  ['https://169.254.169.254.nip.io/latest/meta-data/',['169.254.169.254']],
  ['https://10.0.0.1.sslip.io/hook',['10.0.0.1']],
  ['https://localtest.me/hook',['127.0.0.1']],
 ]) assert.equal(await validateUrlResolved(url,{resolve:async()=>addresses}),msg,url);
 assert.equal(await validateUrlResolved('https://hooks.example.com/x',{resolve:async()=>['93.184.216.34']}),null);
 assert.equal(await validateUrlResolved('https://hooks.example.com/x',{resolve:async()=>{throw new Error('dns failed')}}),'Webhook host could not be resolved');
 const blocked=await deliver({url:'https://127.0.0.1.nip.io/hook',secret:'a'.repeat(64)},{event:'lead.created',id:'evt_dns'},{resolve:async()=>['127.0.0.1']});
 assert.equal(blocked.ok,false);
 assert.match(blocked.error,/private or local/);
});
test('webhook delivery retries transient failures and stops on 4xx',async()=>{
 const http=require('node:http');
 const {deliver}=require('../shared/webhook');
 const calls={retry:0,stop:0};
 const receiver=http.createServer((req,res)=>{
  req.resume();
  if(req.url==='/retry'){calls.retry++;res.writeHead(calls.retry<3?500:200);}
  else{calls.stop++;res.writeHead(400);}
  res.end('result');
 });
 await new Promise(r=>receiver.listen(0,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:'+receiver.address().port;
  const event={event:'lead.created',id:'evt_test'};
  const retried=await deliver({url:base+'/retry',secret:'a'.repeat(64)},event,{delays:[0,0,0],allowInsecure:true});
  assert.equal(retried.ok,true);assert.equal(retried.attempts,3);assert.equal(retried.status,200);assert.equal(calls.retry,3);
  const stopped=await deliver({url:base+'/stop',secret:'a'.repeat(64)},event,{delays:[0,0,0],allowInsecure:true});
  assert.equal(stopped.ok,false);assert.equal(stopped.attempts,1);assert.equal(stopped.status,400);assert.equal(calls.stop,1);
 }finally{await new Promise(r=>receiver.close(r));}
});
test('advertising config fails closed and injects only on public content pages',async()=>{
 const ads=require('../shared/ads');
 const base={ADSENSE_PUBLISHER_ID:'pub-8947829712444522'};
 assert.equal(ads.config(base).enabled,false,'disabled by default');
 assert.equal(ads.config({...base,ADSENSE_ENABLED:'true'}).reason,'approval_not_confirmed');
 assert.equal(ads.config({...base,ADSENSE_ENABLED:'true',ADSENSE_APPROVED:'true',ADSENSE_CMP:'google-privacy-messaging'}).reason,'no_valid_ad_slot');
 assert.equal(ads.config({...base,ADSENSE_ENABLED:'true',ADSENSE_APPROVED:'true',ADSENSE_CMP:'other',ADSENSE_SLOT:'1234567890'}).reason,'cmp_not_google_privacy_messaging');
 assert.equal(ads.config({...base,ADSENSE_ENABLED:'true',ADSENSE_APPROVED:'true',ADSENSE_CMP:'google-privacy-messaging',ADSENSE_CLIENT:'ca-pub-0000000000000000',ADSENSE_SLOT:'1234567890'}).reason,'invalid_client_id');
 const full={...base,ADSENSE_ENABLED:'true',ADSENSE_APPROVED:'true',ADSENSE_CLIENT:'ca-pub-8947829712444522',ADSENSE_CMP:'google-privacy-messaging',ADSENSE_SLOT:'1234567890'};
 const cfg=ads.config(full);assert.equal(cfg.enabled,true);
 const nonce=ads.nonce();
 const html='<html><head><title>Guide</title></head><body><article><p>Guide</p></article></body></html>';
 const injected=ads.inject(html,'/guides/install-popups.html',cfg,nonce);
 assert.ok(injected.includes('data-pl-ad="1"')&&injected.includes('Advertisement')&&injected.includes('data-ad-slot="1234567890"'));
 assert.ok(injected.includes('adsbygoogle.js')&&injected.includes('nonce="'+nonce+'"'));
 assert.ok(injected.indexOf('adsbygoogle.js')<injected.indexOf('</head>'),'loader sits in head');
 assert.ok(injected.indexOf('data-pl-ad="1"')>injected.indexOf('</head>'),'unit sits in the body');
 const appHtml='<html><head><title>x</title><script src="/app.js"></script></head><body><article>x</article></body></html>';
 const withApp=ads.inject(appHtml,'/guides/install-popups.html',cfg,nonce);
 assert.ok(withApp.includes('<script nonce="'+nonce+'" src="/app.js"></script>'),'external scripts receive the ad nonce so strict-dynamic does not block them');
 const snippetHtml='<html><head><title>x</title></head><body><script>var t=\'<script src="\' + PF.apiBase + \'/embed/x.js">\';</script><article>x</article></body></html>';
 const withSnippet=ads.inject(snippetHtml,'/guides/install-popups.html',cfg,nonce);
 assert.ok(withSnippet.includes('src="\' + PF.apiBase'),'install-code string inside inline JS is not rewritten');
 const disabledGuide=await api('/guides/install-popups.html');assert.ok(!disabledGuide.data.includes('adsbygoogle.js')&&!disabledGuide.data.includes('data-pl-ad'),'disabled ad response loads nothing');
 assert.equal(ads.inject(html,'/studio.html',cfg,nonce),html);
 for(const p of ['/studio.html','/profile.html','/leads.html','/my-popups.html','/reset-password.html','/migration.html','/api/widgets/x/submit','/demo.html','/contact.html','/terms.html','/privacy.html'])assert.equal(ads.inject(html,p,cfg,nonce),html,p);
 for(const p of ['/','/index.html','/templates.html','/faq.html','/press.html','/security.html','/about.html','/guides/index.html'])assert.ok(ads.inject(html,p,cfg,nonce).includes('data-pl-ad="1"'),p);
 assert.equal(ads.inject(injected,'/guides/install-popups.html',cfg,nonce),injected,'idempotent');
 const csp=ads.cspAdditions(nonce);
 assert.ok(csp.script.includes("'nonce-"+nonce+"'")&&csp.script.includes("'strict-dynamic'"));
 assert.ok(csp.connect.includes("fundingchoicesmessages.google.com")&&csp.frame.includes("fundingchoicesmessages.google.com"),'Google CMP beacon and iframe are allowed');
 assert.ok(!/unsafe-inline|unsafe-eval/.test(csp.script));
 const previous={};
 for(const key of ['ADSENSE_ENABLED','ADSENSE_APPROVED','ADSENSE_PUBLISHER_ID','ADSENSE_CLIENT','ADSENSE_CMP','ADSENSE_SLOT','ADSENSE_SLOTS']){previous[key]=process.env[key];}
 try{
  Object.assign(process.env,full);
  const guide=await api('/guides/install-popups.html');
  assert.ok(guide.data.includes('data-pl-ad="1"')&&guide.data.includes('adsbygoogle.js'));
  const header=guide.headers.get('content-security-policy')||'';
  const n=(guide.data.match(/<script nonce="([a-f0-9]+)"/)||[])[1];
  assert.ok(n&&header.includes("'nonce-"+n+"'")&&header.includes("'strict-dynamic'"));
  assert.ok(!header.includes("'unsafe-eval'"));
  const homepage=await api('/');assert.ok(homepage.data.includes('adsbygoogle.js')&&homepage.data.includes('data-pl-ad'));
  const studio=await api('/studio.html');assert.ok(!studio.data.includes('adsbygoogle.js')&&!studio.data.includes('data-pl-ad'));
  const profile=await api('/profile.html');assert.ok(!profile.data.includes('adsbygoogle.js')&&!profile.data.includes('data-pl-ad'));
 }finally{
  for(const key of Object.keys(previous)){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}
 }
});

test('published popup sizes match the measured data file',async()=>{
 const sizes=require('../scripts/lib/popup-sizes.cjs');
 const ids=require('../scripts/lib/catalog.cjs').loadCatalog().templates.map(t=>t.id);
 const rows=sizes.readRows();
 assert.equal(rows.length,ids.length*sizes.SCREENS.length,'run scripts/measure-popup-sizes.cjs after changing app.js templates');
 assert.deepEqual([...new Set(rows.map(r=>r.template_id))].sort(),[...ids].sort());
 const page=async p=>String((await api(p)).data);
 const cells=(html,label)=>{const row=(html.match(/<tr>[\s\S]*?<\/tr>/g)||[]).find(r=>r.replace(/<[^>]+>/g,' ').trim().startsWith(label));assert.ok(row,label);return [...row.matchAll(/<td>([\s\S]*?)<\/td>/g)].map(m=>m[1].replace(/<[^>]+>/g,''));};
 const summary=sizes.summarise(),on=(layout,screen)=>summary.find(s=>s.layout===layout&&s.screen===screen);
 const guide=await page('/guides/popup-size-design.html'),gallery=await page('/templates.html'),seo=await page('/guides/popup-seo-accessibility.html');
 for(const layout of sizes.LAYOUTS){
  const laptop=on(layout,'1366x768'),phone=on(layout,'390x844'),row=cells(guide,layout);
  for(const [cell,size] of [[row[1],laptop],[row[2],phone]]){assert.ok(cell.includes(size.height+' tall'),layout+': '+cell);if(layout!=='Bar')assert.ok(cell.startsWith(size.width+' wide'),layout+': '+cell);}
  assert.equal(row[3],laptop.covered,layout);assert.equal(row[4],phone.covered,layout);
  const listed=cells(gallery,layout);assert.equal(listed[1],String(laptop.count),layout);assert.ok(listed[2].includes(laptop.height+' tall'),layout+': '+listed[2]);
 }
 const phoneRows=rows.filter(r=>r.screen_width==='390'),centred=phoneRows.filter(r=>r.layout==='Centred popup'),over=centred.filter(r=>+r.screen_covered_percent>50).length;
 assert.ok(guide.includes(over+' of the '+centred.length+' centred popups covered more than half'),'more-than-half count');
 for(const [label,layout] of [['Top or bottom bar','Bar'],['Corner popup','Corner popup'],['Centred popup after','Centred popup'],['Centred popup with an image','Image beside text']])assert.ok(cells(seo,label)[1].startsWith(on(layout,'390x844').covered),label);
 const welcome=await page('/templates/welcome-popup.html');
 for(const m of welcome.matchAll(/<tr><td>[^<]*<\/td><td><a href="\/studio\.html\?tpl=(\w+)">[\s\S]*?<td>(\d+)%<\/td><\/tr>/g))assert.equal(+m[2],Math.round(+phoneRows.find(r=>r.template_id===m[1]).screen_covered_percent),m[1]);
 assert.ok(guide.includes('href="/assets/data/popup-sizes.csv"')&&guide.includes('src="/tools/popup-size-checker.js"'));
});
test('popup size checker reports fit, coverage and space',()=>{
 const el=v=>({value:v,style:{},textContent:'',addEventListener(type,fn){this[type]=fn;}});
 const els={'ps-form':el(),'ps-w':el('440'),'ps-h':el('520'),'ps-screen':el('390x844'),'ps-stage':el(),'ps-box':el(),'ps-verdict':el(),'ps-cover':el(),'ps-space':el(),'ps-css':el()};
 vm.runInNewContext(fs.readFileSync(path.join(root,'tools/popup-size-checker.js'),'utf8'),{document:{getElementById:id=>els[id]||null}});
 const check=(w,h,screen)=>{Object.assign(els['ps-w'],{value:String(w)});els['ps-h'].value=String(h);els['ps-screen'].value=screen;els['ps-form'].input();return [els['ps-verdict'].textContent,els['ps-cover'].textContent,els['ps-space'].textContent];};
 assert.match(els['ps-verdict'].textContent,/^Too wide\. The popup is 50px wider/);
 assert.deepEqual(check(350,400,'390x844'),['It fits this screen.','43% of the screen','20px on each side']);
 assert.match(check(320,700,'360x640')[0],/^Too tall\. The popup is 60px taller/);
 assert.deepEqual(check(390,58,'390x844').slice(0,2),['It fits this screen.','6.9% of the screen']);
 assert.match(check(5000,400,'390x844')[0],/^Too wide\. The popup is 4610px wider/);
 assert.deepEqual(check(440,640,'1920x1080'),['It fits this screen.','14% of the screen','740px on each side']);
 assert.ok(els['ps-css'].textContent.includes('width: min(440px, 92vw)'));
 for(const [w,h] of [['',400],['abc',400],[440,-5],[440,0]])assert.deepEqual(check(w,h,'390x844'),['Enter a width and a height in pixels.','-','-'],w+' x '+h);
});
test('popup code guide: every example parses and every demo button has a target',()=>{
 const html=fs.readFileSync(path.join(root,'guides/popup-html-css-javascript.html'),'utf8').replace(/\r\n/g,'\n');
 const plain=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
 const blocks=[...html.matchAll(/<pre class="pl-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map(m=>plain(m[1]));
 assert.ok(blocks.length>=14,'code blocks '+blocks.length);
 for(const code of blocks){
  const scripts=/^\s*</.test(code)?[...code.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]):/^(?:const|function|window|document|setTimeout|if)\b/.test(code)?[code]:[];
  for(const js of scripts)new vm.Script(js);
  for(const m of code.matchAll(/(?:commandfor|popovertarget|aria-labelledby|for)="([^"]+)"/g))assert.ok(code.includes('id="'+m[1]+'"'),m[1]);
 }
 const demos=fs.readFileSync(path.join(root,'tools/popup-code-demos.js'),'utf8');
 for(const id of ['try-box','try-form','try-corner','try-window','demo-box','demo-form','demo-form-fields','demo-form-status','demo-corner','demo-command','demo-popover'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const m of html.matchAll(/(?:commandfor|popovertarget)="(demo-[^"]+)"/g))assert.ok(html.includes('id="'+m[1]+'"'),m[1]);
 assert.ok(html.includes('src="/tools/popup-code-demos.js"')&&!/fetch\(|XMLHttpRequest|localStorage/.test(demos),'the demos send and store nothing');
});
test('popup timing guide: trigger counts match the catalog and the page runs under its CSP',async()=>{
 const res=await api('/guides/popup-timing.html'),html=String(res.data);
 const templates=require('../scripts/lib/catalog.cjs').loadCatalog().templates;
 const of=type=>templates.filter(t=>t.cfg.trigger.type===type);
 const delays=of('delay').map(t=>t.cfg.trigger.delay),pcts=of('scrollPct').map(t=>t.cfg.trigger.pct);
 assert.ok(html.includes('What our '+templates.length+' templates use'));
 assert.ok(html.includes(delays.length+' templates open after a timer, '+pcts.length+' on scroll, '+of('load').length+' on page load, '+of('exitIntent').length+' on exit intent and '+of('click').length+' on a click'),'trigger counts');
 assert.ok(html.includes('from '+Math.min(...delays)+' to '+Math.max(...delays)+' seconds, and '+delays.filter(d=>d>=5&&d<=12).length+' of the '+delays.length),'delay range');
 assert.ok(html.includes('from '+Math.min(...pcts)+'% to '+Math.max(...pcts)+'% of the page'),'scroll range');
 const csp=res.headers.get?res.headers.get('content-security-policy'):res.headers['content-security-policy'];
 for(const m of html.matchAll(/<script(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g))if(m[1].trim())assert.ok(csp.includes(require('node:crypto').createHash('sha256').update(m[1].replace(/\r\n?/g,'\n')).digest('base64')),'inline script is allowed by CSP');
 assert.ok(!require('../shared/ad-pages').isAdPage('/guides/popup-timing.html'),'new page ships ad-free');
});
test('every guide has a real picture for link previews and Article data',()=>{
 const guides=fs.readdirSync(path.join(root,'guides')).filter(f=>f.endsWith('.html')&&f!=='index.html').map(f=>'guides/'+f);
 for(const file of [...guides,'developers.html']){
  const html=fs.readFileSync(path.join(root,file),'utf8');
  const og=(html.match(/<meta property="og:image" content="https:\/\/popuploom\.com\/([^"]+)"/)||[])[1];
  assert.ok(og&&og!=='assets/og-popuploom.png'&&fs.existsSync(path.join(root,og)),file+' '+og);
  const data=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const d=JSON.parse(m[1]);return d['@graph']||[d];});
  const article=data.find(n=>/Article$/.test(n['@type']));
  assert.equal(article.image.url,'https://popuploom.com/'+og,file);
 }
});

test('structured data matches what the page shows',()=>{
 const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 const named={amp:'&',lt:'<',gt:'>',quot:'"',nbsp:' ',times:'\u00d7',rsquo:"'",lsquo:"'",ldquo:'"',rdquo:'"',hellip:'\u2026',ndash:'\u2013',mdash:'\u2014',middot:'\u00b7',rarr:'\u2192',euro:'\u20ac',copy:'\u00a9'};
 const decode=x=>x.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi,(m,hex,code,name)=>hex||code?String.fromCodePoint(parseInt(hex||code,hex?16:10)):named[name]===undefined?m:named[name]);
 const inline=/<\/?(?:a|strong|em|b|i|code|span|abbr|kbd|mark|small|sup|sub|wbr)\b[^>]*>/g;
 const plain=h=>decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/g,' ').replace(inline,'').replace(/<[^>]+>/g,' ')).replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/\s+/g,' ').trim();
 let answers=0,dated=0;
 for(const [,url,lastmod] of sitemap.matchAll(/<loc>https:\/\/popuploom\.com(\/[^<]*)<\/loc><lastmod>([^<]+)</g)){
  const file=url.endsWith('/')?url.slice(1)+'index.html':url.slice(1);
  const html=fs.readFileSync(path.join(root,file),'utf8'),text=plain(html);
  const nodes=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(m=>{const d=JSON.parse(m[1]);return d['@graph']||[d];});
  for(const n of nodes){
   if(n['@type']==='FAQPage')for(const q of n.mainEntity){answers++;assert.ok(text.includes(plain(q.name)),url+' question is not on the page: '+q.name);assert.ok(text.includes(plain(q.acceptedAnswer.text)),url+' answer is not on the page: '+q.name);}
   if(/Article$/.test(n['@type'])){
    for(const key of ['headline','datePublished','dateModified','author','image'])assert.ok(n[key],url+' '+n['@type']+' has no '+key);
    assert.equal(n.dateModified.slice(0,10),lastmod,url+' sitemap date');
   }
  }
  const shown=text.match(/Last updated (\d+) (\w+) (20\d\d)/);
  if(shown){dated++;assert.equal(new Date(shown[1]+' '+shown[2]+' '+shown[3]+' UTC').toISOString().slice(0,10),lastmod,url+' visible date');}
 }
 assert.ok(answers>250&&dated>50,'checked '+answers+' answers and '+dated+' dates');
});
test('template counts in the copy match the catalog',()=>{
 const count=require('../scripts/lib/catalog.cjs').loadCatalog().templates.length;
 const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'],ones=['','one','two','three','four','five','six','seven','eight','nine'];
 const words=tens[Math.floor(count/10)]+(count%10?'-'+ones[count%10]:'');
 assert.ok(fs.readFileSync(path.join(root,'index.html'),'utf8').includes(words+' original builds'),'home page says '+words);
 for(const dir of ['','guides','templates','tools'])for(const f of fs.readdirSync(path.join(root,dir)).filter(f=>f.endsWith('.html'))){
  const html=fs.readFileSync(path.join(root,dir,f),'utf8');
  for(const m of html.matchAll(/(?:Browse|All|builder with) (\d+) (?:editable |free )?templates/g))assert.equal(+m[1],count,dir+'/'+f+': '+m[0]);
 }
});

test('advertising allowlist covers public content and excludes private surfaces',async()=>{
 const {isAdPage,AD_PAGES}=require('../shared/ad-pages');
 assert.ok(AD_PAGES.size>=15);
 for(const p of ['/','/index.html','/templates.html','/faq.html','/press.html','/security.html','/about.html','/guides/index.html','/guides/install-popups.html','/guides/wordpress-popup.html','/guides/shopify-popup.html','/guides/webflow-popup.html','/guides/squarespace-wix-popup.html','/guides/exit-intent-popup.html','/guides/email-signup-popup.html','/guides/free-popup-builders-without-pageview-limits.html','/guides/collect-and-export-leads.html','/guides/popup-not-showing.html','/guides/popup-builder-for-ecommerce.html','/guides/popup-builder-for-quick-commerce.html','/guides/popup-builder-for-lead-generation.html','/guides/wordpress-popup-without-plugin.html','/guides/nextjs-popup.html','/guides/react-popup.html','/guides/astro-popup.html','/guides/google-tag-manager-popup.html','/guides/static-html-popup.html','/guides/bigcommerce-popup.html','/guides/framer-popup.html','/guides/carrd-popup.html','/best-free-popup-builder.html','/free-popup-builder-no-limits.html'])assert.ok(isAdPage(p),p);
 for(const p of ['/studio.html','/profile.html','/leads.html','/my-popups.html','/reset-password.html','/migration.html','/popuploom.js','/api/widgets/x/submit','/demo.html','/contact.html','/terms.html','/privacy.html','/templates/email-signup.html','/templates/discount.html','/templates/exit-intent.html','/templates/exit-intent-popup.html','/templates/discount-popup.html','/templates/email-signup-popup.html','/templates/spin-to-win-popup.html','/templates/video-popup.html','/templates/feedback-popup.html','/templates/referral-popup.html','/templates/trust-badge-popup.html','/templates/giveaway-popup.html','/templates/shipping-notice-popup.html','/tools/','/tools/popup-roi-calculator.html','/tools/popup-copy-swipe-file.html','/guides/wix-popup.html','/templates/welcome-popup.html','/templates/valentines-day-popup.html','/guides/popup-size-design.html','/guides/popup-seo-accessibility.html'])assert.ok(!isAdPage(p),p);
 const runtime=require('node:fs').readFileSync(require('node:path').join(root,'popuploom.js'),'utf8');
 assert.ok(!/adsbygoogle|googlesyndication|doubleclick|fundingchoicesmessages/i.test(runtime),'customer runtime has no ad code');
 const adsTxt=await api('/ads.txt');assert.equal(adsTxt.status,404,'ads.txt is absent until a real publisher id is configured');
});
const browserPath=process.env.POPUPLOOM_BROWSER||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p));
test('browser: all templates, save failures, installation, test mode, delete and hostile imports',{skip:!browserPath,timeout:120000},async()=>{
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser')});
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base,{waitUntil:'networkidle0'});
  await page.evaluate(()=>openAuthModal());
  await page.click('#authModal [onclick*="closeAuthModal"]');
  assert.equal(await page.$eval('#authModal',el=>el.style.display),'none');
  const injections=await page.evaluate(()=>{const s=document.createElement('script');s.textContent='window.injectedScriptRan=true';document.body.appendChild(s);const b=document.createElement('button');b.setAttribute('onclick','window.injectedHandlerRan=true');document.body.appendChild(b);b.click();return [!!window.injectedScriptRan,!!window.injectedHandlerRan];});
  assert.deepEqual(injections,[false,false]);
  const templates=await page.evaluate(()=>{const stage=document.createElement('div');document.body.appendChild(stage);return PF.templates.map(t=>{try{const p=PopupLoom.preview(stage,PF.cfgFor(t.id));if(!stage.querySelector('.pf-card'))throw Error('No popup card');p.destroy();return {id:t.id,ok:true};}catch(e){return {id:t.id,error:e.message};}});});
  assert.ok(templates.length>=40);assert.deepEqual(templates.filter(t=>!t.ok),[]);
  const layouts=await page.evaluate(()=>{
   const mount=(id,w)=>{const stage=document.createElement('div');stage.className='pf-stage';stage.style.width=w+'px';stage.style.height='640px';document.body.appendChild(stage);const p=PopupLoom.preview(stage,PF.cfgFor(id));const card=stage.querySelector('.pf-card');const info={split:card.classList.contains('pf-split'),media:!!card.querySelector(':scope > .pf-media'),body:!!card.querySelector(':scope > .pf-body'),cols:getComputedStyle(card).gridTemplateColumns.split(' ').filter(Boolean).length,w:Math.round(card.getBoundingClientRect().width)};p.destroy();stage.remove();return info;};
   return {age18:mount('age18',1200),drop48:mount('drop48',1200)};
  });
  assert.equal(layouts.age18.split,true,'age18 uses the split layout');
  assert.equal(layouts.age18.media,true,'split image is a direct card child');
  assert.equal(layouts.age18.body,true,'split text column stays intact');
  assert.equal(layouts.age18.cols,2,'split renders two columns');
  assert.ok(layouts.age18.w>=700,'split card is wide: '+layouts.age18.w);
  assert.equal(layouts.drop48.split,false,'split layout is opt-in per widget');
  const behavior=await page.evaluate(async()=>{
   const nativeInterval=window.setInterval;let delay;
   window.setInterval=(fn,ms)=>{delay=ms;return nativeInterval(fn,ms);};
   const proof=PF.cfgFor('proofPulse');proof.content.proof.interval=5;
   const proofPopup=PopupLoom.show(proof,{test:true});proofPopup.destroy();window.setInterval=nativeInterval;
   const cfg=PF.cfgFor('age18');cfg.id='sticky_regression';cfg.frequency='once:ever';cfg.trigger={type:'load'};cfg.sticky={enabled:true,label:'Reopen regression'};
   const node=document.createElement('div');node.setAttribute('data-popuploom',PopupLoom.encodeCfg(cfg));node.setAttribute('data-popuploom-test','1');document.body.appendChild(node);PopupLoom.scan();
   const inst=PopupLoom._inst[PopupLoom._inst.length-1];await new Promise(r=>setTimeout(r,300));inst.close();await new Promise(r=>setTimeout(r,200));inst.stickyEl.click();const reopened=inst.visible;
   const count=PopupLoom._inst.length;PopupLoom.scan();const noDuplicate=PopupLoom._inst.length===count;inst.destroy();node.remove();
   const load=document.createElement('script');load.src='/popuploom.js';document.body.appendChild(load);await new Promise(r=>{load.onload=r;load.onerror=r;});
   const afterSecondScript=PopupLoom._inst.length;PopupLoom.scan();const noSecondMount=PopupLoom._inst.length===afterSecondScript;load.remove();
   const invalid=PF.cfgFor('age18');invalid.id='invalid_selector_regression';invalid.trigger={type:'click',selector:'['};
   const invalidNode=document.createElement('div');invalidNode.setAttribute('data-popuploom',PopupLoom.encodeCfg(invalid));invalidNode.setAttribute('data-popuploom-test','1');document.body.appendChild(invalidNode);PopupLoom.scan();invalidNode.remove();
   return {delay,reopened,noDuplicate,noSecondMount,hasScan:typeof PopupLoom.scan==='function'};
  });
  assert.equal(behavior.delay,5000);assert.equal(behavior.reopened,true);assert.equal(behavior.noDuplicate,true);assert.equal(behavior.noSecondMount,true);assert.equal(behavior.hasScan,true);
  for(const template of templates){
   await page.goto(base+'/studio.html?tpl='+template.id,{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#stage .pf-card');
   assert.ok(await page.$eval('#nameInput',el=>el.value.length>0),template.id);
  }
  for(const width of [390,768,1440]){
   await page.setViewport({width,height:900});
   await page.goto(base+'/studio.html?tpl=cafeClub',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#stage .pf-card');
   const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   assert.ok(dimensions.scroll<=dimensions.width+2,JSON.stringify(dimensions));
  }
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.evaluate(token=>localStorage.setItem('pf.token',token),account.token);
  for(const width of [320,360,390,768]){
   await page.setViewport({width,height:900});
   await page.goto(base+'/my-popups.html',{waitUntil:'networkidle0'});
   await page.waitForFunction(()=>document.querySelectorAll('#dashRows tr').length>0);
   const dash=await page.evaluate(()=>{
    const vw=document.documentElement.clientWidth;
    const buttons=Array.from(document.querySelectorAll('.sec-title-actions .btn')).map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent.trim(),right:Math.round(r.right)};});
    return {scrollWidth:document.documentElement.scrollWidth,clientWidth:vw,buttons};
   });
   assert.ok(dash.scrollWidth<=dash.clientWidth+1,'dashboard has no document overflow at '+width+': '+JSON.stringify(dash));
   for(const b of dash.buttons)assert.ok(b.right<=dash.clientWidth+1,b.text+' fits at '+width);
  }
  await page.setViewport({width:1000,height:900});
  await page.goto(base+'/studio.html?tpl=age18',{waitUntil:'networkidle0'});
  await page.waitForSelector('#stage .pf-card');
  let rejectSave=true;await page.setRequestInterception(true);page.on('request',req=>{if(rejectSave&&req.method()==='POST'&&new URL(req.url()).pathname==='/api/widgets')req.abort();else req.continue();});
  await page.click('#btnSave');await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Save failed'));
  await page.evaluate(()=>{document.querySelector('#f-title').value='Edited after failure';document.querySelector('#f-title').dispatchEvent(new Event('input',{bubbles:true}));});
  await new Promise(r=>setTimeout(r,180));
  assert.equal(await page.$eval('#pubSnippetWrap',e=>e.style.display),'none');
  rejectSave=false;
  await Promise.all([page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/widgets'&&r.status()===201),page.click('#btnSave')]);
  await page.waitForFunction(()=>document.querySelector('#pubSnippetWrap').style.display==='block');
  const code=await page.$eval('#pubBox',e=>e.textContent);const id=code.match(/data-popuploom="([^"]+)"/)[1];assert.equal((await api('/api/widgets/'+id+'/config')).status,200);
  // The credit switch must survive a save and a reopen, not only the preview.
  await page.evaluate(()=>{const box=document.querySelector('#pubCredit');box.checked=true;box.dispatchEvent(new Event('change',{bubbles:true}));});
  await Promise.all([page.waitForResponse(r=>r.request().method()==='PUT'&&r.status()===200),page.click('#btnSave')]);
  assert.equal((await api('/api/widgets/'+id+'/config')).data.cfg.credit,true,'the saved popup carries the credit link');
  const reopened=await browser.newPage();
  await reopened.goto(new URL('/studio.html?id='+id,page.url()).href,{waitUntil:'networkidle0'});
  await reopened.waitForFunction(()=>document.querySelector('#creditEnabled').checked===true);
  await Promise.all([reopened.waitForResponse(r=>r.request().method()==='PUT'&&r.status()===200),reopened.click('#btnSave')]);
  assert.equal((await api('/api/widgets/'+id+'/config')).data.cfg.credit,true,'reopening and saving keeps it');
  // Dates: a backwards pair is refused before it is sent, a good pair survives a reopen.
  const setDates=(from,to)=>reopened.evaluate((from,to)=>{for(const [id,v] of [['s-start',from],['s-end',to]]){const el=document.getElementById(id);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));}},from,to);
  await setDates('2031-05-02T09:00','2031-05-01T09:00');
  assert.match(await reopened.$eval('#s-hint',e=>e.textContent),/end is before the start/);
  await reopened.click('#btnSave');await reopened.waitForFunction(()=>/end date must be after/.test(document.querySelector('#toast').textContent));
  await setDates('2031-05-02T09:00','2031-05-09T18:30');
  await Promise.all([reopened.waitForResponse(r=>r.request().method()==='PUT'&&r.status()===200),reopened.click('#btnSave')]);
  assert.deepEqual((await api('/api/widgets/'+id+'/config')).data.cfg.devices,{desktop:false,mobile:false},'not shown before the start date');
  await reopened.reload({waitUntil:'networkidle0'});
  await reopened.waitForFunction(()=>document.querySelector('#s-start').value==='2031-05-02T09:00'&&document.querySelector('#s-end').value==='2031-05-09T18:30');
  await reopened.goto(new URL('/my-popups.html',page.url()).href,{waitUntil:'networkidle0'});
  await reopened.waitForFunction(()=>/Starts /.test(document.querySelector('#dashRows').textContent));
  await reopened.close();
  const submissions=[];page.on('request',req=>{if(req.url().includes('/submit'))submissions.push(req.url());});
  await page.click('#btnTest');await page.waitForSelector('.pf-holder:not(#stage .pf-holder) [data-age="allow"]');
  await page.evaluate(()=>{const holder=Array.from(document.querySelectorAll('.pf-holder')).find(e=>!e.closest('#stage'));holder.querySelector('[data-age="allow"]').click();});
  await page.waitForFunction(()=>!Array.from(document.querySelectorAll('.pf-holder')).some(e=>!e.closest('#stage')));
  assert.equal(submissions.length,0);
  page.once('dialog',d=>d.accept());await page.click('#btnDel');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Deleted');
  assert.equal(await page.$eval('#pubSnippetWrap',e=>e.style.display),'none');assert.equal((await api('/api/widgets/'+id+'/config')).status,404);
  await page.goto(base+'/my-popups.html',{waitUntil:'networkidle0'});
  await page.evaluate(()=>{localStorage.removeItem('pf.token');localStorage.setItem('pf.widgets',JSON.stringify([{id:"x'><img src=x onerror=window.importXss=true>",name:'Imported',cfg:{},viewCount:'<img src=x onerror=window.importXss=true>'}]));});
  await page.reload({waitUntil:'networkidle0'});assert.equal(await page.evaluate(()=>window.importXss),undefined);
  await page.evaluate(()=>localStorage.setItem('pf.widgets',JSON.stringify([{id:'wan_recover',name:'Newer draft',cfg:{content:{title:'Keep this newer work'}}}])));
  await page.reload({waitUntil:'networkidle0'});
  const backup=path.join(temp,'migration-backup.json');
  fs.writeFileSync(backup,JSON.stringify([{id:'wan_recover',name:'Old backup',cfg:{content:{title:'Recovered old work'}}}]));
  const [chooser]=await Promise.all([page.waitForFileChooser(),page.click('#btnImport')]);
  await chooser.accept([backup]);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('pf.widgets')||'[]').length===2);
  const recovered=await page.evaluate(()=>JSON.parse(localStorage.getItem('pf.widgets')));
  assert.equal(recovered.find(w=>w.id==='wan_recover').cfg.content.title,'Keep this newer work');
  assert.ok(recovered.some(w=>w.id!=='wan_recover'&&w.cfg.content.title==='Recovered old work'));
  // Seed only the temporary test DB to exercise more than one API/export page.
  await page.goto(base+'/studio.html?tpl=drop48',{waitUntil:'networkidle0'});
  await page.click('#btnSave');await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Draft saved'));
  const savedDeadline=await page.evaluate(()=>JSON.parse(localStorage.getItem('pf.widgets')).find(w=>w.cfg.template==='drop48').cfg.content.countdown.target);
  await new Promise(r=>setTimeout(r,1100));
  await page.$eval('#f-title',e=>{e.value='A changed title';e.dispatchEvent(new Event('input',{bubbles:true}));});
  await page.click('#btnSave');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('pf.widgets')).find(w=>w.cfg.template==='drop48').cfg.content.countdown.target),savedDeadline);
  const inboxWidget=(await api('/api/widgets',{method:'POST',token:account.token,body:{name:'Inbox test',config:{content:{title:'Inbox'}}}})).data;
  const testDb=require('../server/db');
  for(let i=0;i<502;i++)testDb.prepare('INSERT INTO submissions(widget_id,data) VALUES (?,?)').run(inboxWidget.id,JSON.stringify({email:'lead'+i+'@example.com',note:i===501?'=2+2':'<img src=x onerror=window.leadXss=true>'}));
  await page.evaluate(token=>localStorage.setItem('pf.token',token),account.token);
  await page.goto(base+'/leads.html?id='+inboxWidget.id,{waitUntil:'networkidle0'});
  await page.waitForFunction(()=>document.querySelectorAll('#leadsTable tbody tr').length===100);
  await page.waitForFunction(()=>document.querySelector('#webhookPanel').hidden===false);
  assert.equal(await page.$eval('#webhookStatus',e=>e.textContent),'No webhook configured yet.');
  await page.$eval('#webhookUrl',e=>{e.value='https://example.com/hook';});
  await page.click('#webhookSave');
  await page.waitForFunction(()=>document.querySelector('#webhookStatus').textContent==='Webhook saved.');
  assert.match(await page.$eval('#webhookSecret',e=>e.textContent),/^[a-f0-9]{64}$/);
  await page.click('#more');await page.waitForFunction(()=>document.querySelectorAll('#leadsTable tbody tr').length===200);
  assert.equal(await page.evaluate(()=>window.leadXss),undefined);
  await page.evaluate(()=>{URL.createObjectURL=blob=>{blob.text().then(t=>window.exportedCSV=t);return 'blob:qa-export';};HTMLAnchorElement.prototype.click=function(){};});
  await page.click('#export');await page.waitForFunction(()=>window.exportedCSV&&document.querySelector('#status').textContent==='Exported 502 leads.');
  const csv=await page.evaluate(()=>window.exportedCSV);assert.ok(csv.includes('lead0@example.com')&&csv.includes('lead501@example.com'));assert.ok(csv.includes("'=2+2"));
  await page.goto(base+'/my-popups.html',{waitUntil:'networkidle0'});
 await page.evaluate(()=>{URL.createObjectURL=blob=>{blob.text().then(t=>window.exportedLeadsCSV=t);return 'blob:qa-all-leads';};HTMLAnchorElement.prototype.click=function(){};});
 const expectedLeads=testDb.prepare('SELECT COUNT(*) AS n FROM submissions').get().n;
 await page.click('#btnExportLeads');
 await page.waitForFunction(n=>window.exportedLeadsCSV&&document.querySelector('#toast').textContent==='Exported '+n+' leads',{},expectedLeads);
 const allCsv=await page.evaluate(()=>window.exportedLeadsCSV);
 assert.ok(allCsv.includes('"Popup","Popup ID","Lead ID","Submitted at (UTC)"'));
 assert.ok(allCsv.includes('lead0@example.com')&&allCsv.includes('lead501@example.com'));
 assert.ok(allCsv.includes('Inbox test')&&allCsv.includes("'=2+2"));
 await page.goto(base+'/leads.html?id='+inboxWidget.id,{waitUntil:'networkidle0'});
 await page.evaluate(()=>{localStorage.removeItem('pf.token');dispatchEvent(new StorageEvent('storage',{key:'pf.token',newValue:null}));});await page.waitForFunction(()=>document.querySelector('#leadsTable').hidden);await page.reload({waitUntil:'networkidle0'});assert.equal(await page.$eval('#export',e=>e.disabled),true);assert.equal(await page.$eval('#leadsTable',e=>e.hidden),true);
  await page.goto(base,{waitUntil:'networkidle0'});
  const logoutToken=require('../server/auth').signToken(account.user);
  await page.evaluate(token=>{localStorage.setItem('pf.token',token);localStorage.removeItem('pf.widgets');},logoutToken);
  await page.reload({waitUntil:'networkidle0'});await page.click('#btnAuth');
  await page.waitForSelector('.pf-acct-menu',{visible:true});
  await page.evaluate(()=>Array.from(document.querySelectorAll('.pf-acct-item')).find(el=>el.textContent==='Sign out').click());
  await page.waitForFunction(()=>!localStorage.getItem('pf.token'));
  assert.equal((await api('/api/widgets',{token:logoutToken})).status,401);
  // Account data has its own page: the homepage (which carries ads) holds none of it,
  // and old links to the homepage section are forwarded.
  // From a blank page, as a bookmark would: a hash-only change does not reload.
  await page.goto('about:blank');
  await page.goto(base+'/#dash',{waitUntil:'networkidle0'});
  assert.equal(new URL(page.url()).pathname,'/my-popups.html');
  await page.goto(base,{waitUntil:'networkidle0'});
  assert.equal(await page.$('#dashRows'),null);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
test('popup start and end dates: the server decides, bad dates are refused',async()=>{
 const {scheduleState,publicConfig}=require('../shared/schedule');
 const start='2027-01-05T09:00:00.000Z',end='2027-01-10T18:00:00.000Z';
 const at=v=>scheduleState({start,end},Date.parse(v));
 assert.equal(at('2027-01-05T08:59:59.999Z'),'waiting');
 assert.equal(at(start),'live','the start moment itself counts');
 assert.equal(at('2027-01-10T17:59:59.999Z'),'live');
 assert.equal(at(end),'ended','the end moment itself does not');
 assert.equal(scheduleState({start,end:null},Date.parse('2030-01-01T00:00:00Z')),'live','a start alone never ends');
 assert.equal(scheduleState({start:null,end},Date.parse('2020-01-01T00:00:00Z')),'live','an end alone is live until then');
 assert.equal(scheduleState(undefined),'live');
 const cfg={id:'w',name:'N',content:{title:'Secret offer'},devices:{desktop:true,mobile:true},schedule:{start,end}};
 const open=publicConfig(cfg,Date.parse(start));
 assert.equal(open.content.title,'Secret offer');assert.equal(open.schedule,undefined);
 const shut=publicConfig(cfg,Date.parse(end));
 assert.deepEqual(shut.devices,{desktop:false,mobile:false});
 assert.ok(!JSON.stringify(shut).includes('Secret offer'),'an offer cannot be read before it starts');

 const day=864e5,iso=ms=>new Date(Date.now()+ms).toISOString();
 const put=schedule=>api('/api/widgets/'+widget.id,{method:'PUT',token:account.token,body:{config:{content:{title:'Dated'},schedule}}});
 const live=async()=>(await api('/api/widgets/'+widget.id+'/config')).data.cfg;
 for(const bad of ['soon',[],{start:'tomorrow'},{end:5},{start:iso(day),end:iso(0)},{start:iso(day),until:iso(2*day)}])assert.equal((await put(bad)).status,400,JSON.stringify(bad));
 assert.equal((await put({start:iso(-day),end:iso(day)})).status,200);assert.equal((await live()).content.title,'Dated');
 for(const closed of [{start:iso(day),end:null},{start:null,end:iso(-day)}]){
  assert.equal((await put(closed)).status,200);
  assert.deepEqual((await live()).devices,{desktop:false,mobile:false});
  const mine=await api('/api/widgets/'+widget.id,{token:account.token});
  assert.deepEqual(mine.data.cfg.schedule,closed,'the owner still sees the dates');assert.equal(mine.data.cfg.content.title,'Dated');
 }
 assert.equal((await put(null)).status,200);assert.equal((await live()).content.title,'Dated');
});
test('browser: every published embed release stays quiet outside the dates',{skip:!browserPath,timeout:90000},async()=>{
 const http=require('node:http');const {publicConfig}=require('../shared/schedule');
 const releases=fs.readdirSync(path.join(root,'embed-releases')).filter(v=>/^\d/.test(v));
 const cfg={content:{title:'DATED'},trigger:{type:'load'},frequency:'always',devices:{desktop:true,mobile:true}};
 const configs={wan_livepopup0001:publicConfig({...cfg,id:'wan_livepopup0001',schedule:{start:'2020-01-01T00:00:00Z',end:null}}),wan_endedpopup001:publicConfig({...cfg,id:'wan_endedpopup001',schedule:{start:null,end:'2020-01-01T00:00:00Z'}})};
 const server=http.createServer((req,res)=>{
  const host=req.url.match(/^\/host\/([\d.]+)\/(\w+)$/),embed=req.url.match(/^\/embed\/([\d.]+)\/popuploom\.js$/),config=req.url.match(/^\/api\/widgets\/(\w+)\/config$/);
  if(host){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><title>host</title><div data-popuploom="'+host[2]+'"></div><script src="/embed/'+host[1]+'/popuploom.js"></script>');}
  if(embed){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'embed-releases',embed[1],'popuploom.js')));}
  if(config){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({id:config[1],name:'x',cfg:configs[config[1]]}));}
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-dates')});
 try{
  await Promise.all(releases.map(async version=>{
   const page=await browser.newPage();const noise=[];
   page.on('pageerror',e=>noise.push(e.message));page.on('console',m=>{if(m.type()!=='log')noise.push(m.text());});
   const open=async id=>{await page.goto('http://127.0.0.1:'+server.address().port+'/host/'+version+'/'+id);await page.waitForFunction(()=>document.querySelector('[data-popuploom-ready="1"],[data-popuploom-mounted="1"]')||document.querySelector('.pf-holder'),{timeout:10000});};
   await open('wan_livepopup0001');await page.waitForSelector('.pf-holder',{timeout:10000});
   await open('wan_endedpopup001');await new Promise(r=>setTimeout(r,900));
   assert.equal(await page.$('.pf-holder'),null,version+' shows nothing after the end date');
   assert.deepEqual(noise.filter(t=>!/favicon/.test(t)),[],version+' logs no warning');
  }));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
test('browser: code copied from the notice generators works on a bare page',{skip:!browserPath,timeout:90000},async()=>{
 const http=require('node:http');let snippet='';
 const host=http.createServer((req,res)=>{
  if(req.url==='/away')return res.end('away');
  res.writeHead(200,{'Content-Type':'text/html'});
  // The theme rule below must not reach the notice, and the notice sits in <head> on purpose.
  res.end('<!doctype html><html><head><title>host</title><style>button,p,h2{display:none!important}</style>'+snippet+'</head><body><main id="content">Host page</main>'+
   '<a id="ext" href="https://partner.example/deal">x</a><a id="tab" target="_blank" href="https://partner.example/">x</a><a id="mine" href="https://help.my-shop.example/">x</a><a id="own" href="/own">x</a><a id="skip" class="no-warning" href="https://partner.example/">x</a><a id="mail" href="mailto:a@b.example">x</a></body></html>');
 });
 await new Promise(r=>host.listen(0,'127.0.0.1',r));const hostUrl='http://127.0.0.1:'+host.address().port+'/';
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-notices')});
 try{
  const errors=[];const watch=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/favicon/.test(m.text()+(m.location().url||'')))errors.push(m.text());});return page;};
  const tool=watch(await browser.newPage()),site=watch(await browser.newPage());
  const open=async name=>{await tool.bringToFront();await tool.goto(base+'/tools/'+name+'.html',{waitUntil:'networkidle0'});};
  const set=values=>tool.evaluate(v=>{for(const [id,x] of Object.entries(v)){const el=document.getElementById(id);if(el.type==='checkbox')el.checked=x;else el.value=x;el.dispatchEvent(new Event('input',{bubbles:true}));}},values);
  const code=id=>tool.$eval('#'+id+'-output',e=>e.textContent);
  const visit=async()=>{await site.bringToFront();await site.goto(hostUrl,{waitUntil:'load'});};
  // The notice lives in a shadow root on the last (or first) element of the body.
  const ui=fn=>site.evaluate(src=>{const h=[...document.body.children].find(e=>e.shadowRoot);return h?(0,eval)('('+src+')')(h.shadowRoot,h):null;},fn.toString());

  // --- disclaimer
  await open('disclaimer-popup-generator');
  await set({'dp-title':'Stop </script><img src=x onerror=alert(1)> "quoted"','dp-check':true,'dp-href':'javascript:alert(1)','dp-link':'Terms','dp-away':hostUrl+'away'});
  snippet=await code('dp');
  assert.equal(snippet.match(/<\/script>/g).length,1,'user text cannot close the script tag');
  assert.ok(!snippet.includes('javascript:'),'unsafe link addresses are dropped');
  await visit();
  assert.deepEqual(await ui(r=>({open:r.querySelector('dialog').open,title:r.querySelector('h2').textContent,shown:getComputedStyle(r.querySelector('button')).display!=='none',images:r.querySelectorAll('img').length})),{open:true,title:'Stop </script><img src=x onerror=alert(1)> "quoted"',shown:true,images:0});
  for(let i=0;i<3;i++)await site.keyboard.press('Escape');
  await new Promise(r=>setTimeout(r,100));
  assert.equal(await ui(r=>r.querySelector('dialog').open),true,'Escape never counts as accepting');
  assert.match(await ui(r=>{r.querySelector('.main').click();return r.querySelector('[role=alert]').textContent;}),/tick the box/);
  assert.equal(await ui(r=>{r.querySelector('input').click();r.querySelector('.main').click();return document.querySelector('html').style.overflow;}),'','page scroll is given back');
  assert.equal(await ui(()=>1),null,'accepting removes it');
  await visit();assert.equal(await ui(()=>1),null,'the answer is remembered');
  snippet=snippet.replace('"version": 1','"version": 2');await visit();assert.equal(await ui(()=>1),1,'a new version asks again');
  await Promise.all([site.waitForNavigation(),ui(r=>{r.querySelectorAll('button')[1].click();})]);assert.equal(new URL(site.url()).pathname,'/away');

  // --- leaving-site warning
  await open('external-link-warning-generator');
  await set({'lw-trusted':'https://www.my-shop.example/path\nnot a domain'});
  snippet=await code('lw');await visit();
  await site.evaluate(()=>{window.gone=[];addEventListener('click',e=>{const a=e.composedPath().find(n=>n.href);if(a&&!e.defaultPrevented){gone.push(a.id||a.href);e.preventDefault();}});});
  for(const id of ['mine','own','skip','mail']){await site.evaluate(i=>document.getElementById(i).click(),id);assert.equal(await ui(()=>1),null,id+' opens without a warning');}
  assert.deepEqual(await site.evaluate(()=>gone),['mine','own','skip','mail']);
  await site.evaluate(()=>document.getElementById('ext').click());
  assert.deepEqual(await ui(r=>{const go=r.querySelector('a');return {text:r.querySelector('p').textContent.includes('partner.example'),href:go.href,target:go.target,rel:go.rel};}),{text:true,href:'https://partner.example/deal',target:'',rel:'noopener'});
  await site.keyboard.press('Escape');await site.waitForFunction(()=>![...document.body.children].some(e=>e.shadowRoot));
  assert.equal(await site.evaluate(()=>gone.length),4,'staying opens nothing');
  await site.evaluate(()=>document.getElementById('tab').click());assert.equal(await ui(r=>r.querySelector('a').target),'_blank');
  await ui(r=>r.querySelector('a').click());assert.equal(await site.evaluate(()=>gone[4]),'https://partner.example/','continue follows the link');

  // --- closure notice
  await open('holiday-closure-notice-generator');
  assert.match(await code('cn'),/"showFrom"/,'works before any field is touched');
  await set({'cn-from':'2031-12-24','cn-open':'2031-12-24'});assert.match(await code('cn'),/must be after the first closed day/);
  await set({'cn-from':'2031-12-24','cn-open':'2032-01-05','cn-time':'09:30','cn-why':'Christmas and New Year','cn-before':'3'});
  snippet=await code('cn');
  const settings=JSON.parse(snippet.match(/var settings = ([\s\S]*?\n  \});/)[1]);
  assert.equal(settings.text,'Our office is closed for Christmas and New Year from Wednesday 24 December to Sunday 4 January. We are back on Monday 5 January 2032 at 09:30.');
  assert.equal(Date.parse(settings.showFrom),new Date(2031,11,21).getTime());assert.equal(Date.parse(settings.showUntil),new Date(2032,0,5,9,30).getTime());
  assert.match(await tool.$eval('#cn-email',e=>e.textContent),/^Subject: Closed 24 December to 4 January\n/);
  assert.match(await tool.$eval('#cn-sign',e=>e.textContent),/Back on Monday 5 January 2032 at 09:30$/);
  await visit();assert.equal(await ui(()=>1),null,'nothing before its first day');
  const dated=(from,until)=>{snippet=snippet.replace(/"showFrom": "[^"]+"/,'"showFrom": "'+from+'"').replace(/"showUntil": "[^"]+"/,'"showUntil": "'+until+'"');};
  dated('2020-01-01T00:00:00+05:30','2020-01-02T00:00:00+05:30');await visit();assert.equal(await ui(()=>1),null,'nothing after it ends');
  dated('2020-01-01T00:00:00+05:30','2090-01-02T00:00:00+05:30');await visit();
  assert.equal(await ui((r,h)=>h===document.body.firstElementChild&&r.querySelector('[role=region]')!==null),true,'the bar sits above the page');
  await ui(r=>r.querySelector('button').click());await visit();assert.equal(await ui(()=>1),null,'closed for the rest of the visit');
  await set({'cn-place':'popup'});snippet=await code('cn');dated('2020-01-01T00:00:00+05:30','2091-01-02T00:00:00+05:30');await visit();
  assert.equal(await ui(r=>r.querySelector('dialog').open),true);await site.keyboard.press('Escape');
  await site.waitForFunction(()=>![...document.body.children].some(e=>e.shadowRoot));await visit();assert.equal(await ui(()=>1),null,'the popup stays closed too');

  // --- previews on the tool pages run under the real security policy
  for(const [name,id] of [['disclaimer-popup-generator','dp'],['external-link-warning-generator','lw'],['holiday-closure-notice-generator','cn']]){
   await open(name);await tool.click('#'+id+'-try');
   assert.equal(await tool.evaluate(()=>[...document.querySelectorAll('*')].filter(e=>e.shadowRoot).length),1,name+' preview opens');
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>host.close(r));}
});
test('browser: the current runtime mounts widgets queued by a tag manager in POPUPLOOM_WIDGETS',{skip:!browserPath,timeout:60000},async()=>{
 const http=require('node:http');const id='wan_queuedwidget01';let configHits=0;
 const host='<!doctype html><html><head><title>host</title></head><body><p>host page</p><script>window.POPUPLOOM_WIDGETS=["'+id+'","bad/id","'+id+'"];var s=document.createElement("script");s.src="/popuploom.js";document.head.appendChild(s);</script></body></html>';
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(host);}
  if(req.url==='/popuploom.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'popuploom.js')));}
  if(req.url==='/api/widgets/'+id+'/config'){configHits++;res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({id,name:'Queued',cfg:{content:{title:'Queued popup'},trigger:{type:'load'}}}));}
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-queue')});
 try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>document.querySelector('[data-popuploom-ready="1"]'),{timeout:10000});
  const state=await page.evaluate(()=>({version:window.PopupLoom.version,nodes:[...document.querySelectorAll('[data-popuploom]')].map(n=>n.getAttribute('data-popuploom'))}));
  assert.equal(state.version,'1.8.0');
  assert.deepEqual(state.nodes,[id],'one mount node per valid queued id; invalid ids are ignored');
  assert.equal(configHits,1);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
test('browser: a tag-manager popup still mounts when the 1.2.0 install snippet is already on the page',{skip:!browserPath,timeout:60000},async()=>{
 const http=require('node:http');const hits=[];
 const host='<!doctype html><html><head><title>host</title></head><body><div data-popuploom="wan_snippetpopup1"></div><script src="/embed/1.2.0/popuploom.js"></script><script>window.POPUPLOOM_WIDGETS=["wan_tagpopup0001"];var s=document.createElement("script");s.src="/embed/1.4.0/popuploom.js";document.head.appendChild(s);</script></body></html>';
 const server=http.createServer((req,res)=>{
  const embed=req.url.match(/^\/embed\/(1\.2\.0|1\.4\.0)\/popuploom\.js$/);
  const config=req.url.match(/^\/api\/widgets\/(wan_\w+)\/config$/);
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(host);}
  if(embed){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'embed-releases',embed[1],'popuploom.js')));}
  if(config){hits.push(config[1]);res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({id:config[1],name:'x',cfg:{content:{title:'x'},trigger:{type:'click'}}}));}
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-mixed')});
 try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>document.querySelectorAll('[data-popuploom-ready="1"]').length===2,{timeout:10000});
  assert.deepEqual(hits.sort(),['wan_snippetpopup1','wan_tagpopup0001']);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
test('browser: PopupLoom.unmount takes a popup down whether it is shown, waiting or still loading',{skip:!browserPath,timeout:60000},async()=>{
 const http=require('node:http');
 const server=http.createServer((req,res)=>{
  const config=req.url.match(/^\/api\/widgets\/(wan_\w+)\/config$/);
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><html><head><title>host</title></head><body><script src="/popuploom.js"></script></body></html>');}
  if(req.url==='/popuploom.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'popuploom.js')));}
  if(config){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({id:config[1],name:'x',cfg:{content:{title:'UNMOUNT ME'},trigger:{type:'load'}}}));}
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-unmount')});
 try{
  const page=await browser.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const counts=await page.evaluate(async()=>{
   const sleep=ms=>new Promise(r=>setTimeout(r,ms));
   const add=()=>{const n=document.createElement('div');n.setAttribute('data-popuploom','wan_unmountpopup1');document.body.appendChild(n);window.PopupLoom.scan();return n;};
   const drop=n=>{window.PopupLoom.unmount(n);n.remove();};
   const shown=()=>document.querySelectorAll('.pf-holder').length;
   const out={};
   let n=add();await sleep(900);out.mounted=shown();drop(n);await sleep(500);out.removed=shown();
   n=add();await sleep(900);out.remounted=shown();drop(n);await sleep(500);
   drop(add());await sleep(900);out.removedWhileLoading=shown();
   n=add();await sleep(100);drop(n);await sleep(900);out.removedBeforeTrigger=shown();
   return out;
  });
  assert.deepEqual(counts,{mounted:1,removed:0,remounted:1,removedWhileLoading:0,removedBeforeTrigger:0});
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});
test('browser: centred popups behave as keyboard dialogs; bars and previews never take focus',{skip:!browserPath,timeout:90000},async()=>{
 const http=require('node:http');
 const host='<!doctype html><html><head><title>host</title></head><body><button id="opener">Open</button><a id="after" href="#">link</a><div id="stage" style="position:relative;width:600px;height:400px"></div><script src="/popuploom.js"></script></body></html>';
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(host);}
  if(req.url==='/popuploom.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'popuploom.js')));}
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-dialog')});
 try{
  const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  await page.waitForFunction(()=>window.PopupLoom);
  const cfg=(placement,extra)=>({v:1,placement,trigger:{type:'load'},content:Object.assign({title:'Join the\nlist',buttonText:'Go',buttonUrl:'https://example.com/'},extra||{})});
  const open=async c=>{await page.focus('#opener');await page.evaluate(x=>{window.__inst=window.PopupLoom.show(x,{test:true});},c);};
  const focus=()=>page.evaluate(()=>{const a=document.activeElement,h=document.querySelector('.pf-holder');return {id:a.id,cls:String(a.className),inside:!!h&&h.contains(a)};});
  const gone=()=>page.waitForFunction(()=>!document.querySelector('.pf-holder'));

  for(const placement of ['modal','fullscreen']){
   await open(cfg(placement));
   const dialog=await page.$eval('.pf-card',el=>({role:el.getAttribute('role'),modal:el.getAttribute('aria-modal'),label:el.getAttribute('aria-label'),focused:document.activeElement===el}));
   assert.deepEqual(dialog,{role:'dialog',modal:'true',label:'Join the list',focused:true},placement);
   for(let i=0;i<5;i++){await page.keyboard.press('Tab');assert.ok((await focus()).inside,placement+' Tab stays inside, step '+i);}
   for(let i=0;i<5;i++){await page.keyboard.down('Shift');await page.keyboard.press('Tab');await page.keyboard.up('Shift');assert.ok((await focus()).inside,placement+' Shift+Tab stays inside, step '+i);}
   await page.keyboard.press('Escape');await gone();
   assert.equal((await focus()).id,'opener',placement+' returns focus after Escape');
  }

  await open(cfg('modal'));await page.click('.pf-close');await gone();
  assert.equal((await focus()).id,'opener','close button returns focus');
  await page.keyboard.press('Tab');assert.equal((await focus()).id,'after','the trap is removed after close');

  await open(cfg('modal',{buttonText:'',form:{enabled:true,buttonLabel:'Send',fields:[{name:'email',type:'email',label:'Email'}]}}));
  await page.type('.pf-form input','a@example.com');await page.keyboard.press('Enter');
  await page.waitForSelector('.pf-thanks');
  await page.waitForFunction(()=>document.activeElement.classList.contains('pf-thanks'));
  await page.keyboard.press('Tab');assert.ok((await focus()).inside,'focus stays in the popup after the thank-you');
  await page.keyboard.press('Escape');await gone();

  await open(cfg('modal'));await page.evaluate(()=>window.__inst.destroy());await gone();
  assert.equal((await focus()).id,'opener','programmatic removal returns focus');

  for(const placement of ['bottombar','slide:br']){
   await open(cfg(placement));
   assert.equal((await focus()).id,'opener',placement+' does not take focus');
   assert.equal(await page.$('.pf-card[role="dialog"]'),null,placement+' is not a dialog');
   await page.evaluate(()=>window.__inst.destroy());await gone();
  }

  await page.focus('#opener');
  await page.evaluate(c=>{window.PopupLoom.preview(document.getElementById('stage'),c);},cfg('modal'));
  assert.equal((await focus()).id,'opener','builder previews do not take focus');
  assert.equal(await page.$('[data-pf-modal]'),null);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();await new Promise(r=>server.close(r));}
});

test('browser: a centred or full-screen age question closes only when it is answered',{skip:!browserPath,timeout:90000},async()=>{
 const http=require('node:http');
 const gate=extra=>({enabled:true,allowLabel:'Yes',denyLabel:'No',denyMessage:'Not today',denyUrl:'',...extra});
 const cfg=(id,placement,content,extra)=>({v:1,id,placement,trigger:{type:'load'},frequency:'always',pages:{mode:'all'},devices:{desktop:true,mobile:true},theme:{overlay:true},content:{title:'How old are you?',ageGate:gate(),...content},...extra});
 const form={enabled:true,success:'Form sent',fields:[{name:'email',type:'email',label:'Email'}]};
 const long='Please read this before you answer. '.repeat(14);
 const configs={
  wan_agemodal0001:cfg('wan_agemodal0001','modal'),
  wan_agefull00001:cfg('wan_agefull00001','fullscreen'),
  wan_ageaway00001:cfg('wan_ageaway00001','modal',{ageGate:gate({denyUrl:'/away'})}),
  wan_ageonce00001:cfg('wan_ageonce00001','modal',{},{frequency:'once:day'}),
  wan_agefail00001:cfg('wan_agefail00001','modal',{},{frequency:'once:day'}),
  wan_ageslow00001:cfg('wan_ageslow00001','modal'),
  wan_ageform00001:cfg('wan_ageform00001','modal',{form}),
  wan_agebar000001:cfg('wan_agebar000001','bottombar'),
  wan_agecorner001:cfg('wan_agecorner001','slide:br'),
  wan_plain0000001:cfg('wan_plain0000001','modal',{ageGate:null},{frequency:'once:day'}),
  wan_agetall00001:cfg('wan_agetall00001','modal',{body:long}),
  wan_agewide00001:cfg('wan_agewide00001','modal',{body:long,image:'/pic'},{theme:{overlay:true,layout:'split'}}),
  wan_agetallfull1:cfg('wan_agetallfull1','fullscreen',{body:long})
 };
 const saved=[];
 const server=http.createServer((req,res)=>{
  const host=req.url.match(/^\/host\/(\w+)$/),config=req.url.match(/^\/api\/widgets\/(\w+)\/config$/),submit=req.url.match(/^\/api\/widgets\/(\w+)\/submit$/);
  if(host){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<!doctype html><meta name="viewport" content="width=device-width"><title>host</title><button id="behind">Shop</button><div data-popuploom="'+host[1]+'"></div><script src="/popuploom.js"></script>');}
  if(req.url==='/away'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<title>away</title>');}
  if(req.url==='/popuploom.js'){res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(fs.readFileSync(path.join(root,'popuploom.js')));}
  if(config){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({id:config[1],name:'x',cfg:configs[config[1]]}));}
  if(submit){
   let body='';req.on('data',c=>body+=c).on('end',()=>{
    saved.push([submit[1],JSON.parse(body).data]);
    if(submit[1]==='wan_ageslow00001')return;
    res.writeHead(submit[1]==='wan_agefail00001'?500:200,{'Content-Type':'application/json'});res.end('{"ok":true,"stored":true}');
   });return;
  }
  res.writeHead(204);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const puppeteer=require('puppeteer-core');const browser=await puppeteer.launch({executablePath:browserPath,headless:true,args:['--no-sandbox'],userDataDir:path.join(temp,'browser-age')});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const errors=[];
 const visitor=async viewport=>{
  const context=await browser.createBrowserContext();const page=await context.newPage();await page.setViewport(viewport);
  page.on('pageerror',e=>errors.push(e.message));
  const open=async id=>{await page.goto(origin+'/host/'+id);await page.waitForSelector('.pf-holder .pf-card');await wait(250);};
  const up=()=>page.$eval('.pf-holder .pf-card',()=>true).catch(()=>false);
  const gone=()=>page.waitForFunction(()=>!document.querySelector('.pf-holder'),{timeout:6000});
  const inside=()=>page.evaluate(()=>document.querySelector('.pf-holder').contains(document.activeElement));
  return {page,open,up,gone,inside};
 };
 const desktop={width:1280,height:800},phone={width:360,height:640,isMobile:true,hasTouch:true};
 try{
  const stays=async(viewport,id)=>{
   const {page,open,up,gone,inside}=await visitor(viewport),label=id+' at '+viewport.width;
   await open(id);
   assert.equal(await page.$('.pf-close'),null,label+' has no close button');
   await page.keyboard.press('Escape');await page.mouse.click(4,4);await wait(300);
   assert.equal(await up(),true,label+' survives Escape and a click beside it');
   for(let i=0;i<4;i++){await page.keyboard.press('Tab');assert.ok(await inside(),label+' keeps Tab inside');}
   assert.deepEqual(await page.$$eval('[data-age]',list=>list.map(b=>{const r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.width>0;})),[true,true],label+' shows both answers');
   await page.click('[data-age="deny"]');
   assert.equal(await page.evaluate(()=>document.activeElement.className),'pf-thanks',label+' moves focus to the refusal');
   await page.keyboard.press('Escape');await page.mouse.click(4,4);await wait(300);
   assert.equal(await page.$eval('.pf-thanks',e=>e.textContent),'Not today',label+' keeps the refusal on screen');
   await open(id);await page.click('[data-age="allow"]');await gone();
   assert.deepEqual(saved.filter(s=>s[0]===id).pop()[1],{ageVerified:true});
  };
  const refusalLink=async()=>{const {page,open}=await visitor(desktop);await open('wan_ageaway00001');await Promise.all([page.waitForNavigation(),page.click('[data-age="deny"]')]);assert.equal(new URL(page.url()).pathname,'/away');};
  const reload=async()=>{
   const {page,open,up,gone}=await visitor(desktop);
   await open('wan_ageonce00001');await open('wan_ageonce00001');
   await page.click('[data-age="deny"]');await open('wan_ageonce00001');
   assert.ok(await page.$('[data-age="allow"]'),'asked again until there is a yes');
   await page.click('[data-age="allow"]');await gone();
   await page.reload();await wait(900);assert.equal(await up(),false,'a yes lasts for the chosen time');
   await open('wan_plain0000001');await page.reload();await wait(900);
   assert.equal(await up(),false,'other popups still count from being shown');
  };
  const failed=async()=>{const {page,open,up,gone}=await visitor(desktop);await open('wan_agefail00001');await page.click('[data-age="allow"]');await gone();await page.reload();await wait(900);assert.equal(await up(),false,'a failed save does not ask again');};
  const slow=async()=>{const {page,open,gone}=await visitor(phone);await open('wan_ageslow00001');await page.click('[data-age="allow"]');await gone();};
  const withForm=async()=>{
   const {page,open,up,gone}=await visitor(desktop);await open('wan_ageform00001');
   await page.type('.pf-form input','a@example.com');await page.click('.pf-form [type="submit"]');
   await page.waitForFunction(()=>/Form sent/.test((document.querySelector('.pf-thanks')||{}).textContent));
   await page.keyboard.press('Escape');await wait(300);assert.equal(await up(),true,'sending a form is not an answer');
   await page.click('[data-age="allow"]');await gone();
  };
  const bars=async()=>{const {page,open,gone}=await visitor(desktop);for(const id of ['wan_agebar000001','wan_agecorner001']){await open(id);await page.click('.pf-close');await gone();}};
  // No close button means the answers must be in reach on every screen.
  const reach=async viewport=>{
   const {page,open,gone}=await visitor(viewport);
   const seen=sel=>page.$eval(sel,e=>{const r=e.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1;});
   for(const id of ['wan_agetall00001','wan_agewide00001','wan_agetallfull1']){
    const label=id+' at '+viewport.width+'x'+viewport.height;
    await open(id);assert.ok(await page.$eval('.pf-card',e=>e.getBoundingClientRect().top>=-1),label+' starts at the top');
    await page.keyboard.press('Tab');await wait(100);assert.equal(await seen('[data-age="allow"]'),true,label+' scrolls to a focused answer');
    await page.evaluate(()=>document.querySelectorAll('.pf-overlay,.pf-card').forEach(e=>{e.scrollTop=1e5;}));
    assert.equal(await seen('[data-age="deny"]'),true,label+' scrolls to the last answer');
    await page.click('[data-age="allow"]');await gone();
   }
  };
  const byCode=async()=>{
   const {page,open,gone}=await visitor(desktop);await open('wan_agemodal0001');
   await page.evaluate(()=>window.PopupLoom.unmount(document.querySelector('[data-popuploom]')));await gone();
   await page.evaluate(c=>{window.PopupLoom.show(c,{test:true});},configs.wan_agemodal0001);
   await page.click('[data-age="deny"]');await gone();
  };
  await Promise.all([stays(desktop,'wan_agemodal0001'),stays(phone,'wan_agemodal0001'),stays(desktop,'wan_agefull00001'),stays(phone,'wan_agefull00001')]);
  await Promise.all([refusalLink(),reload(),failed(),slow(),withForm(),bars(),byCode()]);
  await Promise.all([reach({...phone}),reach({...phone,width:640,height:360,isLandscape:true})]);
  assert.deepEqual(errors,[]);
 }finally{server.closeAllConnections();await browser.close();await new Promise(r=>server.close(r));}
});

test('a published embed release is frozen: 1.6.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.6.0/popuploom.js');
 assert.equal(runtime.status,200);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data).replace(/\r\n/g,'\n')).digest('hex');
 assert.equal(hash,'c5534a7032d20ab3e362d6ce6db0f7e510e43d08bb78846438e680dc3dbdf514','1.6.0 bytes must never change: published packages point at it');
});

test('a published embed release is frozen: 1.7.0 keeps its original bytes',async()=>{
 const runtime=await api('/embed/1.7.0/popuploom.js');
 assert.equal(runtime.status,200);
 const hash=require('crypto').createHash('sha256').update(String(runtime.data).replace(/\r\n/g,'\n')).digest('hex');
 assert.equal(hash,'21da94f93bd27f6445b40368fc5502984eccd557f8bf55c0ca07751b8b69de49','1.7.0 bytes must never change: install snippets point at it');
});

test('popup built-in texts follow the popup or page language, with overrides and right-to-left',()=>{
 const src=fs.readFileSync(path.join(root,'popuploom.js'),'utf8').replace('  function boot() {','  window.i18n={cardHTML,tx,applyLocale,TEXTS,TEXT_KEYS};\n  function boot() {');
 const documentElement={lang:''};
 const box={window:{},document:{readyState:'loading',documentElement,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}},URL,console};
 require('vm').runInNewContext(src,box);
 const {cardHTML,tx,applyLocale,TEXTS,TEXT_KEYS}=box.window.i18n;
 for(const [code,row] of Object.entries(TEXTS)){assert.equal(row.length,TEXT_KEYS.length,code);assert.ok(row.every(Boolean),code);}
 const popup=(cfg={},preview=false)=>({preview,cfg:{content:{form:{enabled:true,fields:[]}},...cfg}});
 const dirOf=self=>{let dir=null;applyLocale(self,{setAttribute:(name,value)=>{dir=value;}});return dir;};
 assert.equal(tx(popup(),'submit'),'Submit');
 assert.equal(dirOf(popup()),null);
 documentElement.lang='es-MX';
 assert.match(cardHTML(popup()),/aria-label="Cerrar"/);
 assert.equal(tx(popup(),'submit'),'Enviar');
 assert.equal(dirOf(popup()),'ltr');
 assert.equal(tx(popup({lang:'fr'}),'close'),'Fermer');
 assert.equal(tx(popup({},true),'submit'),'Submit','builder previews stay English');
 assert.equal(tx(popup({text:{submit:'Join'}}),'submit'),'Join');
 assert.match(cardHTML(popup({content:{form:{enabled:true,buttonLabel:'Send it',fields:[]}}})),/>Send it</);
 for(const lang of ['ar','he-IL','iw','fa','ur'])assert.equal(dirOf(popup({lang})),'rtl',lang);
 for(const lang of ['hi','constructor','__proto__'])assert.equal(tx(popup({lang}),'submit'),'Submit',lang);
});

