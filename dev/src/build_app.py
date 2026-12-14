# Builds the installable Great Dane app (PWA) from the same source as the Apps Script Job Board.
# Run after build.py:  python3 build_app.py   -> ../app/index.html, sw.js, manifest.webmanifest
import json, os, re, time

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')  # the repo root, which GitHub Pages serves
h = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'apps-script', 'Index.html'), encoding='utf-8').read()

def rep(s, old, new, count=1):
    assert s.count(old) == count, (old[:70], s.count(old))
    return s.replace(old, new)

VERSION = time.strftime('%Y%m%d%H%M')

# ---- head: PWA tags ----
h = rep(h, '<base target="_top">', '')
h = rep(h, '<title>Great Dane Auto Care</title>', '''<title>Great Dane Auto Care</title>
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#141414">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Great Dane">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" href="favicon.png">''')
h = rep(h, 'content="width=device-width, initial-scale=1"', 'content="width=device-width, initial-scale=1, viewport-fit=cover"')

# ---- extra styles: setup screen, safe areas ----
h = rep(h, '</style></head>', '''
body{padding-top:max(12px,env(safe-area-inset-top,0px))}
#setup{position:fixed;inset:0;z-index:100;background:var(--bg);display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top,0px)) 16px 16px}
#setup .box{width:min(100%,460px);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:20px}
#setup img{width:76px;height:76px;border-radius:50%;display:block;margin:0 auto 10px}
#setup h2{font:900 1.35rem/1.15 var(--display);text-align:center;margin:0 0 4px}
#setup p{color:var(--muted);font-size:.88rem;margin:6px 0 12px;text-align:center}
#setup label{display:block;font:600 .8rem var(--body);margin:12px 0 4px}
#setup input{width:100%;padding:11px;border:1.5px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);font:inherit}
#setup .row{display:flex;gap:8px;margin-top:16px}#setup .row button{flex:1;padding:12px}
#setup .err{color:#E5322D;font-weight:600;font-size:.85rem;min-height:1.2em;margin-top:10px;text-align:center}
#netbar{position:fixed;left:0;right:0;bottom:0;z-index:90;background:#141414;color:#fff;text-align:center;font:600 .8rem var(--body);padding:8px 8px max(8px,env(safe-area-inset-bottom,0px))}
</style></head>''')

# ---- body: setup screen + settings button + offline bar ----
setup = '''<div id="setup" hidden><div class="box">
  <img src="icon-192.png" alt="">
  <h2>Great Dane Auto Care</h2>
  <p id="setupWhy">Connect this device to your Job Board. You only do this once per device.</p>
  <label for="sUrl">Job Board API link</label><input id="sUrl" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/.../exec">
  <label for="sKey">Access key</label><input id="sKey" type="password" autocomplete="current-password" placeholder="Your APP_KEY">
  <div class="row"><button type="button" class="pri" id="sGo">Connect</button><button type="button" id="sCancel" hidden>Cancel</button></div>
  <div class="err" id="sErr" role="status"></div>
  <div id="sHook" hidden><label for="sHookU">Twilio webhook link</label><input id="sHookU" readonly spellcheck="false">
  <p style="text-align:left;margin:6px 0 0">In Twilio, open your phone number, and under Messaging set "A message comes in" to Webhook, HTTP POST, with this link. Then customer replies show up in the app.</p>
  <div class="row"><button type="button" id="sHookC">Copy link</button></div></div>
</div></div>
<div id="netbar" hidden>You're offline. The app opens, but saving needs a connection.</div>
'''
h = rep(h, '<div class="app">', setup + '<div class="app">')
h = rep(h, '<!--NAVSET-->', '<button type="button" id="bSet"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg><span>Settings</span></button>')

# ---- script: config + API transport ----
h = rep(h, 'var CFG=<?!= cfg ?>;', 'var CFG={};')
old_gs = re.search(r'function gs\(fn,args\)\{return new Promise\(.*?\n', h).group(0)
h = h.replace(old_gs, '''var API={url:'',key:''};
try{API.url=localStorage.getItem('gd_api')||'';API.key=localStorage.getItem('gd_key')||''}catch(e){}
function gs(fn,args){
  if(!API.url||!API.key){showSetup();return Promise.reject(new Error('Connect the app first.'))}
  return fetch(API.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:API.key,fn:fn,args:args||[]}),redirect:'follow'})
    .then(function(r){if(!r.ok)throw new Error('The Job Board server did not answer ('+r.status+'). Try again.');return r.text()})
    .then(function(t){var d;try{d=JSON.parse(t)}catch(e){throw new Error('The API link looks wrong. Open Settings and check it.')}
      if(!d.ok){if(/access key|not set up/i.test(d.error||''))showSetup(d.error);throw new Error(d.error||'Something went wrong.')}return d.result})
    .catch(function(e){if(e&&e.name==='TypeError')throw new Error(navigator.onLine?'Could not reach the Job Board. Check the API link or try again.':'You are offline. Reconnect and try again.');throw e})}
''')

boot_old = re.search(r'loadJobs\(\)\.then\(function\(\)\{if\(CFG\.job\).*?\n', h).group(0)
h = h.replace(boot_old, '''function showSetup(msg){var s=$('setup');s.hidden=false;$('sUrl').value=API.url||'';$('sKey').value='';
  $('sErr').textContent=msg&&/wrong access key/i.test(msg)?'That access key did not match. Check APP_KEY in Script properties.':(msg&&!/connect the app first/i.test(msg)?msg:'');
  $('sCancel').hidden=!(API.url&&API.key);
  var hk=API.url&&CFG.hook?API.url+'?hook='+CFG.hook:'';$('sHook').hidden=!hk;$('sHookU').value=hk;setTimeout(function(){(API.url?$('sKey'):$('sUrl')).focus()},50)}
$('bSet').addEventListener('click',function(){showSetup()});
$('sCancel').addEventListener('click',function(){$('setup').hidden=true});
$('sGo').addEventListener('click',async function(){
  var u=$('sUrl').value.trim(),k=$('sKey').value.trim()||API.key;
  if(!/^https:\\/\\/script\\.google\\.com\\/macros\\/s\\/[\\w-]+\\/exec$/.test(u)){$('sErr').textContent='Paste the full web app link that ends in /exec.';return}
  if(!k){$('sErr').textContent='Enter your access key.';return}
  var old={url:API.url,key:API.key};API.url=u;API.key=k;this.disabled=true;$('sErr').textContent='Connecting...';
  try{var c=await gs('getConfig',[]);Object.assign(CFG,c);
    try{localStorage.setItem('gd_api',u);localStorage.setItem('gd_key',k)}catch(e){}
    $('setup').hidden=true;$('sErr').textContent='';loadJobs()}
  catch(e){API.url=old.url;API.key=old.key;$('setup').hidden=false;$('sErr').textContent=errText(e)}
  this.disabled=false});
$('sHookC').addEventListener('click',function(){var b=this;copyText($('sHookU').value,function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy link'},1500)})});
$('sKey').addEventListener('keydown',function(e){if(e.key==='Enter')$('sGo').click()});
function netState(){$('netbar').hidden=navigator.onLine}
window.addEventListener('online',netState);window.addEventListener('offline',netState);netState();
async function boot(){
  if(!API.url||!API.key){showSetup();return}
  try{Object.assign(CFG,await gs('getConfig',[]))}catch(e){$('listMsg').textContent=errText(e)}
  var p=new URLSearchParams(location.search);CFG.job=(p.get('job')||'').replace(/\\D/g,'');
  await loadJobs();if(CFG.job)openByKey(CFG.job)}
boot();
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})})}
''')
assert 'google.script' not in h, 'leftover google.script reference'
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(h)

manifest = {
  "name": "Great Dane Auto Care", "short_name": "Great Dane", "id": "./", "start_url": "./", "scope": "./",
  "display": "standalone", "background_color": "#141414", "theme_color": "#141414",
  "description": "Job Board for Great Dane Auto Care: quotes, parts, inspections and payments.",
  "icons": [
    {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
    {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
    {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
open(os.path.join(OUT, 'manifest.webmanifest'), 'w').write(json.dumps(manifest, indent=2))

sw = '''// Great Dane app service worker. Version: VERSION
var CACHE = 'gd-VERSION';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.hostname.indexOf('google.com') >= 0 && u.pathname.indexOf('/macros/') === 0) return; // API calls always go to the network
  if (r.mode === 'navigate' && !/\\/(index\\.html)?$/.test(u.pathname)) return; // other pages (the customer estimate) are not the app
  if (r.mode === 'navigate') { // the app page: newest when online, cached when offline
    e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(function (res) { if (!res.ok) throw new Error('bad'); var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', cp); }); return res; })
      .catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(r).then(function (hit) {
    return hit || fetch(r).then(function (res) {
      if (res.ok && (u.origin === location.origin || /fonts\\.(googleapis|gstatic)\\.com|cdnjs\\.cloudflare\\.com/.test(u.hostname))) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); }
      return res;
    });
  }));
});
'''.replace('VERSION', VERSION)
open(os.path.join(OUT, 'sw.js'), 'w').write(sw)
print('built app', VERSION, len(h))
