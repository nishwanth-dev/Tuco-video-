/* Tuco Video widget: one script for every layout, driven by the Customizations saved in the admin.
   <div data-tuco-video data-widget="wgt_xxx"></div>  (optional data-product="handle")
   <script src=".../widget.js" data-api="https://YOUR-WORKER" defer></script>
   Everything renders in Shadow DOM so theme CSS cannot break the layout. */
(function () {
  if (window.__tucoLoaded) return;
  window.__tucoLoaded = true;
  var script = document.currentScript;
  var API = (script && script.getAttribute('data-api')) || window.TUCO_VIDEO_API || 'https://tuco-video-api.tucokids.workers.dev';
  // In the theme editor, show why a widget is empty; on the live store, stay hidden.
  function note(el, msg) {
    if (window.Shopify && window.Shopify.designMode) {
      var r = el.shadowRoot || el.attachShadow({ mode: 'open' });
      el.style.display = '';
      r.innerHTML = '<p style="font:12px sans-serif;color:#b42318;background:#fef3f2;border:1px solid #fee4e2;padding:10px 12px;border-radius:8px;margin:8px 16px">Loopy: ' + esc(msg) + '</p>';
    } else el.style.display = 'none';
    if (window.console) console.warn('[Loopy] ' + msg);
  }
  // Some themes hide empty divs (div:empty {display:none}); a hidden child keeps the host visible.
  function keepAlive(el) { if (!el.firstChild) { var m = document.createElement('span'); m.hidden = true; el.appendChild(m); } }
  var isMobile = function () { return window.matchMedia('(max-width: 749px)').matches; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // Only web addresses and site-relative paths are allowed in links and media (blocks javascript: and data: values).
  var safeUrl = function (u) { u = String(u || '').trim(); return /^(https?:\/\/|\/(?!\/))/i.test(u) ? u : ''; };
  var U = function (u) { return esc(safeUrl(u)); };
  var clean = function (x) { return String(x).replace(/[;{}<>\\]/g, ''); };
  // YouTube links play in an embedded player and use the YouTube thumbnail on tiles.
  var ytId = function (u) { var m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/); return m ? m[1] : ''; };
  var ytEmbed = function (id, controls, quiet) { return 'https://www.youtube.com/embed/' + id + '?autoplay=1&mute=1&loop=1&playlist=' + id + '&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&controls=' + (controls ? 1 : 0) + (quiet ? '&disablekb=1&fs=0&iv_load_policy=3' : ''); };
  // YouTube draws its own title bar and buttons while it loads. Keep each frame invisible until it reports "playing".
  var ytFrames = [];
  function ytPlay(fr) { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*'); } catch (x) { /* ignore */ } }
  function inView(el) { var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < (window.innerHeight || 0) && r.right > 0 && r.left < (window.innerWidth || 0); }
  // Browsers pause silent autoplay video in background tabs. These tiles cannot be paused by visitors, so any pause is resumed.
  function resumeAll() {
    ytFrames = ytFrames.filter(function (f) { return f.isConnected; });
    ytFrames.forEach(function (f) { if (f.__auto && f.getAttribute('src') && inView(f)) ytPlay(f); });
    resumers.forEach(function (fn) { try { fn(); } catch (x) { /* ignore */ } });
  }
  var resumers = [];
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { resumeAll(); setTimeout(resumeAll, 600); } });
  window.addEventListener('focus', function () { resumeAll(); });
  function ytShow(fr, auto) {
    if (auto) fr.__auto = 1;
    fr.classList.remove('on'); fr.__p = 0;
    if (!fr.__w) {
      fr.__w = 1; ytFrames.push(fr);
      fr.addEventListener('load', function () { try { fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), '*'); } catch (x) {} });
    }
    clearTimeout(fr.__t);
    fr.__t = setTimeout(function () { fr.classList.add('on'); }, 8000);
  }
  if (!window.__tucoYtMsg) {
    window.__tucoYtMsg = 1;
    window.addEventListener('message', function (e) {
      if (!/^https:\/\/www\.youtube(-nocookie)?\.com$/.test(String(e.origin))) return;
      var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d) return;
      var st = d.event === 'onStateChange' ? d.info : d.event === 'infoDelivery' && d.info ? d.info.playerState : null;
      if (st === 2 && !document.hidden) { ytFrames.forEach(function (f) { if (f.__auto && f.__p && f.contentWindow === e.source) setTimeout(function () { if (!document.hidden && f.isConnected) ytPlay(f); }, 250); }); return; }
      if (st !== 1) return;
      ytFrames = ytFrames.filter(function (f) { return f.isConnected; });
      ytFrames.forEach(function (f) { if (f.contentWindow === e.source && !f.__p) { f.__p = 1; clearTimeout(f.__t); f.__t = setTimeout(function () { f.classList.add('on'); }, 2500); } });
    });
  }
  // A YouTube tile plays inline (muted, looping) once visible; the thumbnail shows until it loads and the cover keeps taps on the tile.
  var ytTile = function (v) { return '<img class="th" data-yt="1" data-id="' + esc(v.id) + '" src="' + U(thumbOf(v)) + '" alt="" loading="lazy"><iframe class="ytv" data-yt="' + ytId(v.url) + '" tabindex="-1" allow="autoplay; encrypted-media" title=""></iframe><span class="cover"></span>'; };
  var thumbOf = function (v) { var id = ytId(v.url); return v.poster || (id ? 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' : ''); };

  /* ---------- styles ---------- */
  var BASE = [
    ':host{display:block;width:100%;min-width:min(300px,100vw);font-family:var(--font),system-ui,sans-serif;color:#222}*{box-sizing:border-box}[hidden]{display:none!important}',
    '.carousel,.stories{width:100%;min-width:0}.banner{width:100%;min-width:0;max-width:var(--banner-max,none);margin:0 auto;padding:0 var(--banner-m,0)}',
    '.head{text-align:center;margin:0 auto 14px;padding:0 16px}.title{font-size:28px;margin:0;color:var(--head-color);font-family:var(--head-font),var(--font),sans-serif;font-weight:var(--head-weight)}',
    '.track{display:flex;gap:var(--gap,12px);overflow-x:auto;padding:4px var(--pad-x,16px) 8px;scroll-snap-type:x proximity;scroll-padding-inline:var(--pad-x,16px);scrollbar-width:none}.track::-webkit-scrollbar{display:none}',
    '.card{flex:0 0 var(--tw,190px);min-width:0;max-width:var(--tw,190px);scroll-snap-align:start;display:flex;flex-direction:column;gap:8px}',
    '.tile{position:relative;width:100%;aspect-ratio:var(--tar,9/16);border:0;padding:0;border-radius:var(--tile-r,var(--radius));overflow:hidden;background:#f3f3f3;cursor:pointer;display:block}',
    '.tile video,.tile img.th{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:var(--focus,center);display:block}',
    '.fitc .tile video,.fitc .tile img.th{object-fit:contain}.fitc .ytv{width:100cqw;height:56.25cqw}.focus-top .ytv{top:0;transform:translateX(-50%)}.focus-bottom .ytv{top:auto;bottom:0;transform:translateX(-50%)}',
    '.tile{container-type:size}.ytv{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:max(100cqw,177.78cqh);height:max(100cqh,56.25cqw);border:0;pointer-events:none;z-index:1;background:transparent}.cover{position:absolute;inset:0;z-index:2}',
    '.ov{position:absolute;width:var(--ov-size);height:auto;z-index:2;pointer-events:none}.ov.bottom-right{right:6px;bottom:6px}.ov.bottom-left{left:6px;bottom:6px}.ov.top-right{right:6px;top:6px}.ov.top-left{left:6px;top:6px}',
    '.views{position:absolute;top:8px;left:8px;z-index:2;background:rgba(0,0,0,.55);color:#fff;font-size:11px;border-radius:999px;padding:3px 8px}',
    '.sold{position:absolute;top:8px;right:8px;z-index:2;background:#fff;color:#222;font-size:11px;font-weight:600;border-radius:999px;padding:3px 8px}',
    '.info{z-index:3;position:absolute;left:0;right:0;bottom:0;padding:26px 10px 10px;color:#fff;text-align:left;font-size:12px;line-height:1.3;background:linear-gradient(transparent,rgba(0,0,0,.65))}',
    '.info b{display:block;font-size:13px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.meta{font-size:12px;line-height:1.3;color:var(--details-color);display:flex;flex-direction:column;gap:6px;padding:12px 0}.meta b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:17px;line-height:1.3;font-weight:700}.pr{display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px}.pr b{font-size:20px;font-weight:700;white-space:normal;overflow:visible}.pr s{font-size:15px;font-weight:600;opacity:.5}.pr em{font-style:normal;font-size:12.5px;font-weight:600;background:var(--brand);color:#222;padding:4px 10px;border-radius:8px}',
    '.abtn{border:0;cursor:pointer;border-radius:var(--btn-radius);background:var(--brand);color:#222;font:600 14px var(--font),system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;padding:14px 10px;width:100%;margin-top:auto}.abtn[disabled]{opacity:.6;cursor:default}',
    '.nocl .tile{cursor:default}',
    '.tile.hasth video{opacity:0;transition:opacity .4s ease}.tile.hasth.pl video{opacity:1}@media (prefers-reduced-motion:reduce){.tile.hasth video{transition:none}}',
    '.abtn.hov{opacity:0;transition:opacity .15s}.card:hover .abtn.hov{opacity:1}',
    // Phones: smaller text and a slimmer button, like Whatmore's carousel on a phone. The button sits at the bottom of every tile so a row lines up.
    '.mob .meta{gap:4px;padding:10px 0}.mob .meta b{font-size:13px}.mob .pr b{font-size:14px}.mob .pr s{font-size:11px}.mob .pr em{font-size:10.5px;padding:3px 8px;border-radius:6px}.mob .abtn{font-size:12.5px;padding:0;height:33px;line-height:33px}',
    '.chip{position:absolute;left:8px;bottom:8px;z-index:2;background:#fff;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:600}',
    '.stories .track{gap:var(--sgap,calc(14px * var(--spacing)))}.stories .card{flex:0 0 var(--ssize,calc(84px * var(--size)));text-align:center;gap:6px}',
    '.stories .tile{aspect-ratio:1;border-radius:var(--sr,50%);border:3px solid var(--story-border)}.stories .tile img.th,.stories .tile video{border-radius:var(--sr,50%)}',
    '.lbl{font-size:12px;color:var(--story-title);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.banner .track{padding:0;gap:0;scroll-snap-type:x mandatory;width:100%}.banner .card{flex:0 0 100%;min-width:100%}.banner .tile{border-radius:var(--banner-r,0);aspect-ratio:var(--ar);background:var(--bbg,#f3f3f3)}.banner.fixed .tile{aspect-ratio:auto;height:var(--bh)}',
    '.banner.full .tile{aspect-ratio:auto;height:100vh;height:100svh}',
    '.cta{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:3;background:var(--brand);color:#222;border-radius:var(--btn-radius);font:600 13px var(--font),sans-serif;padding:11px 24px}',
    '.rail{position:relative}.arr{position:absolute;top:calc(50% - 18px);z-index:6;width:36px;height:36px;border-radius:50%;border:0;background:#fff;color:#222;font-size:22px;line-height:1;box-shadow:0 2px 8px rgba(0,0,0,.25);cursor:pointer;display:none}.arr.prev{left:6px}.arr.next{right:6px}@media(hover:hover){.arr.show{display:block}}.stories .arr{top:calc(42px * var(--size) - 18px)}',
    '.dots{display:flex;gap:6px;justify-content:center;padding:8px}.dots i{width:6px;height:6px;border-radius:50%;background:#d4d4d8}.dots i.on{background:#222}',
    '.fl .tile{aspect-ratio:9/16;border-radius:var(--flr,var(--radius))}','.fl{position:fixed;bottom:var(--ob,16px);z-index:2147482000;width:var(--flw,calc(110px * var(--size)))}.fl.right{right:16px}.fl.left{left:16px}.fl .tile{width:100%}',
    '.fl.mini{width:calc(64px * var(--size))}.fx{position:absolute;top:-8px;right:-8px;width:24px;height:24px;border-radius:50%;border:0;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer;font-size:11px;z-index:3}',
    '.gal{position:relative;width:100%;aspect-ratio:1/1;border-radius:var(--tile-r,var(--radius));overflow:hidden;background:#f3f3f3}.gal video{width:100%;height:100%;object-fit:cover;display:block;cursor:pointer}',
    '.snd{position:absolute;right:10px;bottom:10px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;font-size:15px;cursor:pointer}',
    '.ytv,.gal iframe,.slide iframe{opacity:0;transition:opacity .35s}.ytv.on,.gal iframe.on,.slide iframe.on{opacity:1}.gal iframe{position:absolute;left:0;top:-65px;width:100%;height:calc(100% + 130px);border:0;display:block;pointer-events:none}','@media(max-width:749px){.title{font-size:22px}}'
  ].join('');

  var PLAYER = [
    ':host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}.m{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.93);font-family:var(--font),system-ui,sans-serif}',
    '.reel{height:100%;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;overscroll-behavior:contain}.reel::-webkit-scrollbar{display:none}',
    '.slide{position:relative;overflow:hidden;height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;justify-content:center}',
    '.slide video,.slide iframe{height:100%;width:100%;max-width:480px;object-fit:contain;background:#000;border:0}.slide iframe{height:calc(100% + 130px);margin-top:-65px;pointer-events:none}',
    '.ui{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;padding:24px 16px calc(20px + env(safe-area-inset-bottom));color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.78))}',
    '.t{margin:0 0 8px;font-weight:600;font-size:15px}.plist{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none}.plist::-webkit-scrollbar{display:none}',
    '.p{flex:0 0 100%;min-width:0;scroll-snap-align:start;display:flex;align-items:center;gap:10px;background:#fff;color:#222;border-radius:var(--radius);padding:8px}.plist.many .p{flex-basis:88%}',
    '.p img{width:52px;height:52px;object-fit:cover;border-radius:8px;flex:none;background:#f3f3f3}.pm{flex:1;min-width:0;font-size:13px;line-height:1.3}.pm b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.vsel{display:block;margin:4px 0;max-width:100%;font:500 12px var(--font),sans-serif;padding:6px 8px;border:1px solid #ddd;border-radius:8px;background:#fff;color:#222}',
    '.pm a{color:#666;font-size:11px;text-decoration:underline}.atc{border:0;border-radius:var(--btn-radius);background:var(--brand);color:#222;font:600 12px var(--font),sans-serif;padding:10px 14px;cursor:pointer;white-space:nowrap;flex:none}.atc[disabled]{opacity:.6}',
    '.b{position:absolute;z-index:3;top:calc(12px + env(safe-area-inset-top));width:40px;height:40px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:16px;cursor:pointer}.x{right:12px}.s{right:60px}.vol{position:absolute;z-index:3;top:calc(12px + env(safe-area-inset-top));right:108px;width:96px;height:40px;margin:0;accent-color:#fff;background:transparent;cursor:pointer}',
    '.side{position:absolute;right:12px;bottom:170px;display:flex;flex-direction:column;gap:10px;z-index:3}.side button{width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.2);color:#fff;font-size:17px;cursor:pointer}'
  ].join('');

  /* ---------- helpers ---------- */
  var pcache = {};
  function getProduct(handle) {
    if (!handle) return Promise.resolve(null);
    if (!pcache[handle]) pcache[handle] = fetch('/products/' + encodeURIComponent(handle) + '.js').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return pcache[handle];
  }
  function money(cents) {
    var cur = (window.Shopify && window.Shopify.currency && window.Shopify.currency.active) || 'INR';
    var amt = cents / 100, whole = Math.abs(amt - Math.round(amt)) < 0.005;
    try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(amt); } catch (e) { return ''; }
  }
  // Traffic source: utm_source, else the referring site, remembered for the visit.
  function trafficSrc() {
    try {
      var s = sessionStorage.getItem('tuco_src');
      if (s) return s;
      var u = new URLSearchParams(location.search).get('utm_source');
      var ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
      s = u || (ref && ref !== location.hostname.replace(/^www\./, '') ? ref : 'direct');
      sessionStorage.setItem('tuco_src', s);
      return s;
    } catch (err) { return 'direct'; }
  }
  // Events are queued and sent in small batches (fewer requests and database writes); impressions count once per page view.
  var Q = [], seen = {}, flushTimer = 0;
  function sendQ() {
    clearTimeout(flushTimer); flushTimer = 0;
    if (!Q.length) return;
    var body = JSON.stringify(Q.splice(0, 50));
    try { fetch(API + '/api/public/events', { method: 'POST', body: body, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain' } }).catch(function () {}); } catch (err) { /* ignore */ }
    if (Q.length) sendQ();
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') sendQ(); });
  window.addEventListener('pagehide', sendQ);
  function track(ctx, e) {
    if (ctx.preview || !API) return;
    if (e.type === 'watch' && !(e.secs >= 1)) return;
    e.widget = ctx.widgetId || '';
    e.device = isMobile() ? 'mobile' : 'desktop';
    e.src = trafficSrc();
    if (e.type === 'impression') { var k = e.widget + '|' + e.videoId; if (seen[k]) return; seen[k] = 1; }
    Q.push(e);
    if (Q.length >= 20) sendQ(); else if (!flushTimer) flushTimer = setTimeout(sendQ, 4000);
  }
  function fmtViews(n) { return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k' : String(n); }

  // Order attribution for the Spotlight: marks the cart (cart attributes travel through checkout and show on the order under "Additional details").
  // Once per visit, keeps any attributes the cart already has, and never throws. Spotlight widgets only.
  function markSpotlight(ctx) {
    if (ctx.preview || !ctx.widget || ctx.widget.type !== 'spotlight' || !ctx.widgetId) return Promise.resolve();
    try { if (sessionStorage.getItem('tuco_spot_marked') === ctx.widgetId) return Promise.resolve(); } catch (e) { /* ignore */ }
    var h = { Accept: 'application/json' };
    return fetch('/cart.js', { headers: h }).then(function (r) { return r.ok ? r.json() : { attributes: {} }; }).then(function (c) {
      var a = {}, old = (c && c.attributes) || {};
      Object.keys(old).forEach(function (k) { a[k] = old[k]; });
      a.loopy_source = 'spotlight'; a.loopy_widget = ctx.widgetId;
      return fetch('/cart/update.js', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ attributes: a }) });
    }).then(function (r) {
      if (r && r.ok) { try { sessionStorage.setItem('tuco_spot_marked', ctx.widgetId); } catch (e) { /* ignore */ } }
    }).catch(function () { /* attribution must never get in the shopper's way */ });
  }
  // Runs fn once the cart is marked, but never keeps the shopper waiting more than about a second.
  function afterMark(ctx, fn) {
    var done = false, go = function () { if (!done) { done = true; fn(); } };
    markSpotlight(ctx).then(go, go); setTimeout(go, 1000);
  }

  // Adds to the real cart; refreshes the theme cart drawer, or goes to the cart page per settings.
  function addToCart(ctx, variantId) {
    if (ctx.preview) return Promise.resolve();
    var fd = new FormData();
    fd.append('id', variantId); fd.append('quantity', '1');
    fd.append('properties[_tuco_video]', ctx.lastVideo || '');
    if (ctx.widget && ctx.widget.type === 'spotlight' && ctx.widgetId) fd.append('properties[_tuco_widget]', ctx.widgetId);
    fd.append('sections', 'cart-drawer,cart-icon-bubble'); fd.append('sections_url', window.location.pathname);
    return fetch('/cart/add.js', { method: 'POST', body: fd, headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error('add failed');
      return r.json();
    }).then(function (state) {
      if (ctx.settings.cartAction === 'cart_page') { afterMark(ctx, function () { window.location.href = '/cart'; }); return; }
      markSpotlight(ctx);
      var drawer = document.querySelector('cart-drawer');
      if (drawer && drawer.renderContents && state.sections) drawer.renderContents(state);
    });
  }

  function cssVars(s, extra, mobile) {
    if (mobile === undefined) mobile = isMobile();
    var c = s.carousel, st = s.stories, b = s.banner, sp = s.spotlight || {}, round = s.border !== 'square';
    var num = function (x, d) { return typeof x === 'number' && !isNaN(x) ? x : d; };
    // A layout value must be a finite number at or above zero; anything else falls back to the default.
    var px = function (x, d) { return typeof x === 'number' && isFinite(x) && x >= 0 ? x : d; };
    var pos = function (x) { return typeof x === 'number' && isFinite(x) && x > 0 ? x : 0; };
    var dev = function (a, bm, bd) { return mobile ? a[bm] : a[bd]; };
    var baseR = round ? 16 : 4;
    // An invalid shape (like 4/0) would collapse the box, so anything but a real ratio falls back.
    var ratio = function (x, d) { x = String(x == null ? '' : x).replace(':', '/'); return /^[1-9]\d?\/[1-9]\d?$/.test(x) ? x : d; };
    var sw = pos(dev(st, 'sizeMobile', 'sizeDesktop')), fw = pos(dev(sp, 'widthMobile', 'widthDesktop')), bmax = pos(b.maxWidthDesktop);
    var v = {
      '--brand': s.brandColor, '--font': s.brandFont || 'Poppins', '--radius': round ? '16px' : '4px', '--btn-radius': round ? '999px' : '4px',
      '--head-color': c.headingColor, '--head-font': c.headingFont || s.brandFont || 'Poppins', '--head-weight': c.headingWeight, '--details-color': c.detailsColor,
      '--feed-bg': c.feedAtcColor, '--feed-fg': c.feedAtcTextColor, '--ov-size': c.overlaySize + '%',
      '--tw': (mobile ? (c.tileWidthMobile || 160) : (c.tileWidthDesktop || 220)) + 'px', '--tar': ratio((mobile ? c.tileAspectMobile : c.tileAspectDesktop), ratio(c.tileAspect, '9/16')), '--focus': { top: 'center top', bottom: 'center bottom' }[(mobile ? b.focusMobile : b.focusDesktop) || b.focus] || 'center', '--bh': (mobile ? (b.mobileHeight || 480) : (b.desktopHeight || 520)) + 'px', '--bbg': b.background || '#f3f3f3', '--ob': (mobile ? num(sp.bottomOffsetMobile, 84) : num(sp.bottomOffsetDesktop, 20)) + 'px',
      '--tile-r': px(dev(c, 'tileRadiusMobile', 'tileRadiusDesktop'), baseR) + 'px', '--gap': px(dev(c, 'tileGapMobile', 'tileGapDesktop'), 12) + 'px', '--pad-x': px(dev(c, 'sidePaddingMobile', 'sidePaddingDesktop'), 16) + 'px',
      '--banner-r': px(dev(b, 'radiusMobile', 'radiusDesktop'), 0) + 'px', '--banner-m': px(dev(b, 'marginMobile', 'marginDesktop'), 0) + 'px', '--banner-max': !mobile && bmax ? bmax + 'px' : 'none',
      '--ssize': sw ? sw + 'px' : 'calc(84px * ' + num(st.sizeFactor, 1) + ')', '--sgap': px(dev(st, 'gapMobile', 'gapDesktop'), -1) >= 0 ? px(dev(st, 'gapMobile', 'gapDesktop'), 0) + 'px' : 'calc(14px * ' + num(st.spacing, 1) + ')',
      '--sr': { circle: '50%', rounded: '26%', square: '0' }[st.shape] || '50%',
      '--flw': fw ? fw + 'px' : 'calc(' + (mobile ? 92 : 110) + 'px * ' + num(sp.sizeFactor, 1) + ')', '--flr': px(dev(sp, 'radiusMobile', 'radiusDesktop'), baseR) + 'px',
      '--story-border': st.borderColor, '--story-title': st.titleColor, '--size': st.sizeFactor, '--spacing': st.spacing
    };
    Object.keys(extra || {}).forEach(function (k) { v[k] = extra[k]; });
    return ':host{' + Object.keys(v).map(function (k) { return k + ':' + clean(v[k]); }).join(';') + '}';
  }

  // Loads live product data, fills prices and images, and drops sold-out videos per the settings.
  function prepare(ctx, videos) {
    if (ctx.preview) return Promise.resolve(videos);
    // A tagged product that has been deleted, hidden or renamed in the store is left out: no old price and no link to a page that is gone.
    videos.forEach(function (v) { if (v.products.some(function (p) { return p.gone; })) v.products = v.products.filter(function (p) { return !p.gone; }); });
    var out = [];
    // The API already supplies live price, image, stock and variant, so no per-product store requests are needed.
    var inr = !(window.Shopify && window.Shopify.currency && window.Shopify.currency.active && window.Shopify.currency.active !== 'INR');
    if (inr && videos.every(function (v) { return v.products.every(function (p) { return p.live; }); })) {
      videos.forEach(function (v) {
        v.allSoldOut = v.products.length > 0 && v.products.every(function (p) { return p.soldOut; });
        if (!(v.allSoldOut && !ctx.settings.oos.showWhenAllOut)) out.push(v);
      });
      return Promise.resolve(out);
    }
    return Promise.all(videos.map(function (v) {
      return Promise.all(v.products.map(function (p) { return getProduct(p.handle); })).then(function (ps) {
        v.products.forEach(function (p, i) {
          var d = ps[i];
          if (!d) return;
          var av = d.variants.filter(function (x) { return x.available; })[0];
          p.soldOut = !av; p.price = money((av || d.variants[0]).price); p.image = d.featured_image || p.image; p.title = d.title; p.variantId = av && av.id;
        });
        v.allSoldOut = v.products.length > 0 && v.products.every(function (p) { return p.soldOut; });
      });
    })).then(function () {
      videos.forEach(function (v) { if (!(v.allSoldOut && !ctx.settings.oos.showWhenAllOut)) out.push(v); });
      return out;
    });
  }

  /* ---------- fullscreen player ---------- */
  // When the widget has a link, a click on a video goes there instead of opening the player (set per widget in Loopy or per block in the theme).
  function clickThrough(ctx) {
    var link = String((ctx.settings && ctx.settings.clickLink) || '').trim();
    if (!link || !(/^https?:\/\//i.test(link) || /^\/(?!\/)/.test(link))) return false;
    if (ctx.preview) return true;
    if (ctx.settings.clickTarget === 'new') { window.open(link, '_blank', 'noopener'); markSpotlight(ctx); } else afterMark(ctx, function () { window.location.href = link; });
    return true;
  }
  // Whether a click on a video opens the full-screen player: carousels, stories and spotlights do by default; banners and sections do not.
  function clicksOpenPlayer(ctx) {
    var ca = ctx.settings && ctx.settings.clickAction, type = ctx.widget && ctx.widget.type;
    if (ca === 'none') return false;
    if (ca === 'player') return true;
    return !(type === 'banner' || type === 'feature');
  }
  function openPlayer(ctx, videos, start) {
    if (clickThrough(ctx)) return;
    if (!clicksOpenPlayer(ctx)) return;
    var s = ctx.settings;
    var host = document.createElement('div');
    keepAlive(host);
    host.style.setProperty('display', 'block', 'important');
    var root = host.attachShadow({ mode: 'open' });
    // A Spotlight can open with sound at a low volume: tapping it counts as the shopper's go-ahead, so browsers allow sound.
    var spo = (ctx.widget && ctx.widget.type === 'spotlight' && s.spotlight) || null;
    var wantSound = !!(spo && spo.soundOnOpen);
    var vol = Math.min(1, Math.max(0, (spo && isFinite(Number(spo.openVolume)) ? Number(spo.openVolume) : 35) / 100));
    // iPhones ignore page volume (it follows the phone's volume buttons), so the slider is only offered where it works.
    var volOk = (function () { try { var t = document.createElement('video'); t.volume = 0.5; return t.volume === 0.5; } catch (e) { return false; } })();
    var muted = !wantSound;
    var productRow = function (p, cta) {
      var oos = p.soldOut;
      var pick = p.variants && p.variants.length > 1 ? '<select class="vsel" aria-label="Choose an option">' + p.variants.map(function (x) { return '<option value="' + esc(String(x.id)) + '"' + (x.available ? '' : ' disabled') + (String(x.id) === String(p.variantId) ? ' selected' : '') + '>' + esc(x.title + (s.showPrice && x.price ? ' - ' + x.price : '') + (x.available ? '' : ' (sold out)')) + '</option>'; }).join('') + '</select>' : '';
      return '<div class="p">' + '<img alt="" src="' + U(p.image) + '"><div class="pm"><b>' + esc(p.title) + '</b>' + (s.showPrice ? '<span>' + (p.from ? 'From ' : '') + esc(p.price || '') + '</span> ' : '') + pick +
        '<a href="' + esc(safeUrl(cta.url) || ('/products/' + encodeURIComponent(p.handle))) + '">' + esc(cta.text || s.shopNowText) + '</a></div>' + (s.showAtc ? '<button class="atc"' + (oos ? ' disabled' : '') + '>' + (oos ? 'Sold out' : 'Add to cart') + '</button>' : '') + '</div>';
    };
    root.innerHTML = '<style>' + cssVars(s) + PLAYER + '</style><div class="m" role="dialog" aria-modal="true" aria-label="Video player"><button class="b x" aria-label="Close">✕</button><button class="b s" aria-label="Sound">' + (muted ? '🔇' : '🔊') + '</button>' + (wantSound && volOk && spo.showVolume ? '<input class="vol" type="range" min="0" max="100" value="' + Math.round(vol * 100) + '" aria-label="Volume">' : '') + '<div class="reel">' +
      videos.map(function (v) {
        return '<div class="slide" data-id="' + esc(v.id) + '">' + (ytId(v.url) ? '<iframe data-yt="' + ytId(v.url) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>' : '<video src="' + U(v.url) + '" muted loop playsinline></video>') + '<div class="side"><button class="like" aria-label="Like">♡</button><button class="share" aria-label="Share">↗</button></div><div class="ui"><p class="t">' + esc(v.title) +
          '</p><div class="plist' + (v.products.length > 1 ? ' many' : '') + '">' + v.products.map(function (p) { return productRow(p, { text: v.ctaText, url: v.ctaUrl }); }).join('') + '</div></div></div>';
      }).join('') + '</div></div>';
    document.body.appendChild(host);
    var opener = document.activeElement, pushed = false;
    try { history.pushState({ tucoPlayer: 1 }, ''); pushed = true; } catch (err) { /* ignore */ }
    var prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    var reel = root.querySelector('.reel'), slides = [].slice.call(reel.children), watch = {};

    slides.forEach(function (sl, i) {
      var v = videos[i];
      [].slice.call(sl.querySelectorAll('.p')).forEach(function (row, j) {
        var p = v.products[j], btn = row.querySelector('.atc'), sel = row.querySelector('.vsel');
        // Spotlight: a click through to the product marks the cart first (once per visit), then goes on to the product page.
        var plink = row.querySelector('a');
        if (plink && !ctx.preview && ctx.widget && ctx.widget.type === 'spotlight') plink.addEventListener('click', function (e) {
          if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          if (plink.target === '_blank') { markSpotlight(ctx); return; }
          try { if (sessionStorage.getItem('tuco_spot_marked') === ctx.widgetId) return; } catch (x) { /* ignore */ }
          e.preventDefault(); afterMark(ctx, function () { window.location.href = plink.href; });
        });
        // Products with several sizes or shades: the shopper picks one, the price and the button follow the choice.
        if (sel && btn) sel.onchange = function () {
          var x = p.variants.filter(function (q) { return String(q.id) === sel.value; })[0];
          if (!x) return;
          p.variantId = x.id;
          var pr = row.querySelector('.pm span'); if (pr && s.showPrice) pr.textContent = x.price || '';
          btn.disabled = !x.available; btn.textContent = x.available ? 'Add to cart' : 'Sold out';
        };
        if (!btn || p.soldOut) return;
        btn.onclick = function () {
          btn.disabled = true; btn.textContent = 'Adding...';
          ctx.lastVideo = v.id;
          var done = function () { btn.textContent = 'Added ✓'; track(ctx, { type: 'atc', videoId: v.id, product: p.handle }); };
          if (ctx.preview) return done();
          var go = p.variantId ? Promise.resolve(p.variantId) : getProduct(p.handle).then(function (d) { var a = d && d.variants.filter(function (x) { return x.available; })[0]; return a && a.id; });
          go.then(function (id) { if (!id) throw new Error('no variant'); return addToCart(ctx, id); }).then(done).catch(function () { window.location.href = '/products/' + p.handle; });
        };
      });
      sl.querySelector('.like').onclick = function (e) { e.currentTarget.textContent = '♥'; track(ctx, { type: 'like', videoId: v.id }); };
      sl.querySelector('.share').onclick = function () {
        var link = location.origin + '/products/' + (v.products[0] ? v.products[0].handle : '');
        track(ctx, { type: 'share', videoId: v.id });
        if (navigator.share) navigator.share({ title: v.title, url: link }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(link);
      };
    });
    function flush(id) { if (watch[id]) { track(ctx, { type: 'watch', videoId: id, secs: (Date.now() - watch[id]) / 1000 }); delete watch[id]; } }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var vid = e.target.querySelector('video'), fr = e.target.querySelector('iframe'), id = e.target.getAttribute('data-id');
        if (e.isIntersecting) {
          if (vid) {
            vid.muted = muted; if (volOk) vid.volume = vol;
            vid.play().catch(function () { if (!vid.muted) { setMuted(true); vid.play().catch(function () {}); } });
          }
          if (fr) { fr.src = ytEmbed(fr.getAttribute('data-yt'), false, true); ytShow(fr); }
          watch[id] = Date.now(); track(ctx, { type: 'play', videoId: id });
        } else { if (vid) vid.pause(); if (fr) fr.removeAttribute('src'); flush(id); }
      });
    }, { root: reel, threshold: 0.7 });
    slides.forEach(function (sl) { io.observe(sl); });
    if (slides[start]) slides[start].scrollIntoView();
    // The phone's back button closes the player instead of leaving the page.
    var closed = false;
    function close(fromPop) {
      if (closed) return;
      closed = true;
      Object.keys(watch).forEach(flush); io.disconnect(); host.remove();
      document.documentElement.style.overflow = prev;
      document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop);
      if (pushed && fromPop !== true && history.state && history.state.tucoPlayer) history.back();
      try { if (opener && opener.focus) opener.focus(); } catch (err) { /* ignore */ }
    }
    function onPop() { close(true); }
    function onKey(e) {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowDown') reel.scrollBy({ top: reel.clientHeight, behavior: 'smooth' });
      else if (e.key === 'ArrowUp') reel.scrollBy({ top: -reel.clientHeight, behavior: 'smooth' });
    }
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onPop);
    root.querySelector('.x').onclick = function () { close(); };
    try { root.querySelector('.x').focus(); } catch (err) { /* ignore */ }
    var sndBtn = root.querySelector('.s'), volBar = root.querySelector('.vol');
    function setMuted(m) {
      muted = m; sndBtn.textContent = muted ? '🔇' : '🔊';
      slides.forEach(function (sl) {
        var vv = sl.querySelector('video'), f = sl.querySelector('iframe');
        if (vv) { vv.muted = muted; if (volOk) vv.volume = vol; }
        if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }), '*');
      });
    }
    sndBtn.onclick = function () { if (muted && vol === 0) { vol = 0.35; if (volBar) volBar.value = 35; } setMuted(!muted); };
    if (volBar) volBar.oninput = function () { vol = Number(volBar.value) / 100; setMuted(vol === 0); };
  }

  /* ---------- tiles ---------- */
  // Respect reduced-motion and data-saver: show posters only, load video when tapped.
  var calm = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || !!(navigator.connection && navigator.connection.saveData);
  // Sizes each banner tile to its video's own shape (taken from the poster image or the video's metadata), within sensible limits.
  function fitToVideos(root) {
    [].slice.call(root.querySelectorAll('.tile')).forEach(function (tile) {
      var set = function (w, h) {
        if (!(w > 0 && h > 0)) return;
        tile.style.aspectRatio = String(Math.min(2.4, Math.max(0.5, w / h)).toFixed(4));
        if (root.host) { root.host.__tucoFitted = true; root.host.classList.remove('loopy-hold'); }
      };
      var img = tile.querySelector('img.th'), vid = tile.querySelector('video');
      if (img) { if (img.complete && img.naturalWidth) set(img.naturalWidth, img.naturalHeight); else img.addEventListener('load', function () { set(img.naturalWidth, img.naturalHeight); }); }
      if (vid) { vid.addEventListener('loadedmetadata', function () { set(vid.videoWidth, vid.videoHeight); }); if (vid.readyState >= 1) set(vid.videoWidth, vid.videoHeight); }
    });
  }
  function lazyVideos(root, ctx) {
    [].slice.call(root.querySelectorAll('.tile.hasth video')).forEach(function (vv) {
      vv.addEventListener('playing', function () { var t = vv.closest ? vv.closest('.tile') : null; if (t) t.classList.add('pl'); }, { once: true });
    });
    root.addEventListener('pause', function (e) {
      var v = e.target;
      if (v && v.tagName === 'VIDEO' && v.__want && !calm) setTimeout(function () { if (v.__want && v.paused && !document.hidden) v.play().catch(function () {}); }, 200);
    }, true);
    resumers.push(function () { root.querySelectorAll('video').forEach(function (v) { if (v.__want && v.paused && !calm) v.play().catch(function () {}); }); });
    // A video that cannot be loaded (deleted file, expired link) would leave an empty box, so its tile is removed.
    root.addEventListener('error', function (e) {
      var t = e.target;
      if (!t || t.tagName !== 'VIDEO' || !t.getAttribute('src')) return;
      var card = t.closest ? t.closest('.card') : null;
      if (card) card.style.display = 'none';
    }, true);
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var vid = e.target;
        if (e.isIntersecting) {
          if (vid.tagName === 'VIDEO') vid.__want = true;
          if (vid.tagName === 'VIDEO' && !calm) { if (!vid.src) vid.src = vid.getAttribute('data-src') + '#t=0.1'; vid.play().catch(function () {}); }
          if (vid.tagName === 'IMG' && !calm) { var fr = vid.nextElementSibling; if (fr && fr.tagName === 'IFRAME' && !fr.getAttribute('src')) { fr.src = ytEmbed(fr.getAttribute('data-yt'), false, true); ytShow(fr, true); } }
          if (!vid.__seen) { vid.__seen = 1; track(ctx, { type: 'impression', videoId: vid.getAttribute('data-id') }); }
        } else if (vid.tagName === 'VIDEO') { vid.__want = false; vid.pause(); }
        else if (vid.tagName === 'IMG') { var f2 = vid.nextElementSibling; if (f2 && f2.tagName === 'IFRAME') f2.removeAttribute('src'); }
      });
    }, { rootMargin: '200px' });
    [].slice.call(root.querySelectorAll('video[data-src], img[data-yt]')).forEach(function (v) { io.observe(v); });
  }

  function tileHTML(v, i, s, type) {
    var c = s.carousel, p = v.products[0], tt = s.tileType;
    var yt = ytId(v.url), tsrc = thumbOf(v);
    var thumb = yt ? ytTile(v) : ((tsrc ? '<img class="th" src="' + U(tsrc) + '" alt="" ' + ((type === 'banner' || type === 'feature') && i === 0 ? 'loading="eager" fetchpriority="high" decoding="async"' : 'loading="lazy"') + '>' : '') + '<video data-id="' + esc(v.id) + '" data-src="' + U(v.url) + '" muted loop playsinline preload="none"></video>');
    var ov = c.overlayImage ? '<img class="ov ' + esc(c.overlayPlacement) + '" src="' + U(c.overlayImage) + '" alt="">' : '';
    var views = s.showViews ? '<span class="views">▶ ' + fmtViews(v.views || 0) + '</span>' : '';
    var sold = v.allSoldOut && s.oos.soldOutLabel ? '<span class="sold">Sold out</span>' : '';
    var priceTxt = p && s.showPrice ? '<b>' + (p.from ? 'From ' : '') + esc(p.price || '') + '</b>' : '';
    var inner = thumb + ov + views + sold;
    // A tile with a thumbnail keeps its video invisible until it is really playing, then fades it in over the thumbnail (no flash, and the thumbnail is what loads first).
    var open = function (body) { return '<button class="tile' + (tsrc && !yt ? ' hasth' : '') + '" data-i="' + i + '" aria-label="' + esc(v.title) + '">' + body + '</button>'; };
    if (type === 'stories') return '<div class="card">' + open(thumb) + '<span class="lbl">' + esc(v.title) + '</span></div>';
    if (type === 'banner') return '<div class="card">' + open(inner + (s.banner.showCta && p ? '<span class="cta">' + esc(v.ctaText || s.shopNowText) + '</span>' : '')) + '</div>';
    if (tt === 'below') {
      var atc = c.showAtcBelow && s.showAtc && p && !v.allSoldOut ? '<button class="abtn ' + (c.showAtcHover ? 'hov' : '') + '" data-atc="' + i + '">Add to cart</button>' : '';
      var deal = p && s.showPrice && p.compare ? '<s>' + esc(p.compare) + '</s>' + (p.off > 0 ? '<em>' + p.off + '% off</em>' : '') : '';
      return '<div class="card">' + open(inner) + '<div class="meta">' + (p ? '<b>' + esc(p.title) + '</b>' + (priceTxt ? '<span class="pr">' + priceTxt + deal + '</span>' : '') : '') + '</div>' + atc + '</div>';
    }
    if (tt === 'feed') {
      var fatc = s.showAtc && p && !v.allSoldOut ? '<span class="cta" style="bottom:8px;background:' + esc(c.feedAtcColor) + ';color:' + esc(c.feedAtcTextColor) + ';font-size:11px;padding:8px 16px">Add to cart</span>' : '';
      return '<div class="card">' + open(inner + '<span class="info" style="padding-bottom:44px">' + (p ? '<b>' + esc(p.title) + '</b>' : '') + priceTxt + '</span>' + fatc) + '</div>';
    }
    if (tt === 'minimal') return '<div class="card">' + open(inner + (p ? '<span class="chip">' + (s.showPrice ? (p.from ? 'From ' : '') + esc(p.price || '') : esc(p.title)) + '</span>' : '')) + '</div>';
    return '<div class="card">' + open(inner + '<span class="info">' + (p ? '<b>' + esc(p.title) + '</b>' : '') + priceTxt + '</span>') + '</div>';
  }

  function wire(root, ctx, list) {
    [].slice.call(root.querySelectorAll('.tile[data-i]')).forEach(function (t) { t.addEventListener('click', function () { openPlayer(ctx, list, Number(t.getAttribute('data-i'))); }); });
    [].slice.call(root.querySelectorAll('[data-atc]')).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var v = list[Number(b.getAttribute('data-atc'))], p = v.products[0];
        // A product with several sizes or shades needs a choice first, so the player (with its option picker) opens instead.
        if (p.variants && p.variants.length > 1 && !ctx.preview) { openPlayer(ctx, list, Number(b.getAttribute('data-atc'))); return; }
        ctx.lastVideo = v.id; b.disabled = true; b.textContent = 'Adding...';
        var done = function () { b.textContent = 'Added ✓'; track(ctx, { type: 'atc', videoId: v.id, product: p.handle }); };
        if (ctx.preview) return done();
        addToCart(ctx, p.variantId).then(done).catch(function () { window.location.href = '/products/' + p.handle; });
      });
    });
  }

  /* ---------- layouts ---------- */
  function renderRow(el, ctx, list, type) {
    var s = ctx.settings, w = ctx.widget || {};
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' });
    var banner = type === 'banner';
    // Desktop and mobile each have their own height mode ("exact height" or "shape"), video fit and crop focus. The older shared value is the fallback.
    var bb = s.banner, cc = s.carousel, mob = !!ctx.mobile;
    var bmode = (mob ? bb.heightModeMobile : bb.heightModeDesktop) || bb.heightMode;
    var ar = String((mob ? bb.aspectPortrait : bb.aspectLandscape) || '').replace(':', '/');
    // "auto" (Match the video): the banner takes the shape of its own video once that is known, so nothing is zoomed or cropped.
    var autoShape = banner && ar === 'auto';
    if (!/^[1-9]\d?\/[1-9]\d?$/.test(ar)) {
      ar = ctx.mobile ? '9/16' : '16/9';
      // While the video's own shape is not known yet, follow the space the theme kept for this banner, so nothing jumps when it appears.
      if (autoShape) { try { var held = String(getComputedStyle(el).aspectRatio || '').replace(/\s/g, ''); if (/^[1-9]\d*(\.\d+)?\/[1-9]\d*(\.\d+)?$/.test(held)) ar = held; } catch (e) { /* keep the default */ } }
    }
    el.__tucoAuto = autoShape;
    var fit = banner ? ((mob ? bb.fitMobile : bb.fitDesktop) || bb.fit) : ((mob ? cc.tileFitMobile : cc.tileFitDesktop) || cc.tileFit);
    var focusV = (mob ? bb.focusMobile : bb.focusDesktop) || bb.focus || 'center';
    var cls = type + (ctx.mobile ? ' mob' : '') + (!clicksOpenPlayer(ctx) && !(ctx.settings && ctx.settings.clickLink) ? ' nocl' : '') + (banner && s.banner.fullScreen ? ' full' : '') + (banner && bmode === 'fixed' && !s.banner.fullScreen ? ' fixed' : '') + (fit === 'contain' ? ' fitc' : '') + (banner ? ' focus-' + focusV : '');
    var head = w.heading && !banner ? '<div class="head"><h2 class="title">' + esc(w.heading) + '</h2></div>' : '';
    root.innerHTML = '<style>' + cssVars(s, { '--ar': ar.replace(':', '/') }, ctx.mobile) + BASE + '</style><div class="' + cls + '">' + head + '<div class="rail"><div class="track">' + list.map(function (v, i) { return tileHTML(v, i, s, type); }).join('') + '</div><button class="arr prev" aria-label="Previous">&#8249;</button><button class="arr next" aria-label="Next">&#8250;</button></div>' +
      (banner && s.banner.showDots && list.length > 1 ? '<div class="dots">' + list.map(function (_, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('') + '</div>' : '') + '</div>';
    lazyVideos(root, ctx);
    if (autoShape) fitToVideos(root);
    wire(root, ctx, list);
    // Desktop mouse users get prev/next arrows; touch devices just swipe.
    (function () {
      var tr = root.querySelector('.track'), prev = root.querySelector('.arr.prev'), next = root.querySelector('.arr.next');
      function upd() { prev.classList.toggle('show', tr.scrollLeft > 4); next.classList.toggle('show', tr.scrollLeft + tr.clientWidth < tr.scrollWidth - 4); }
      prev.onclick = function () { tr.scrollBy({ left: -tr.clientWidth * 0.8, behavior: 'smooth' }); };
      next.onclick = function () { tr.scrollBy({ left: tr.clientWidth * 0.8, behavior: 'smooth' }); };
      tr.addEventListener('scroll', upd, { passive: true });
      window.addEventListener('resize', upd);
      setTimeout(upd, 300);
    })();
    if (banner && list.length > 1) {
      var tr = root.querySelector('.track'), dots = [].slice.call(root.querySelectorAll('.dots i'));
      tr.addEventListener('scroll', function () { var i = Math.round(tr.scrollLeft / tr.clientWidth); dots.forEach(function (d, k) { d.className = k === i ? 'on' : ''; }); });
    }
  }

  // "Video section": a heading beside one video (stacked and centred on phones), like the Tara Mom Speak section. The video is drawn by the banner renderer.
  function renderFeature(el, ctx, list) {
    var s = ctx.settings, f = s.feature || {}, w = ctx.widget || {}, mob = !!ctx.mobile;
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' });
    var hex = function (c, d) { return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d; };
    var num = function (v, d) { v = Number(v); return isFinite(v) && v >= 0 ? v : d; };
    // Without a heading the widget is just the video, sized to the column the theme gives it. The admin preview adds an example heading beside it.
    var heading = w.heading || (ctx.preview ? 'Your heading goes here' : '');
    var left = f.videoSide === 'left';
    var share = heading ? Math.min(75, Math.max(25, num(f.videoWidthDesktop, 45))) : 100;
    var pad = mob ? num(f.paddingMobile, 20) : num(f.paddingDesktop, 40);
    var hs = mob ? num(f.headingSizeMobile, 28) : num(f.headingSizeDesktop, 48);
    var font = String(f.headingFont || '').replace(/[^\w .,'-]/g, '');
    var css = ':host{display:block}.ft{box-sizing:border-box;padding:' + (heading ? pad : 0) + 'px 0;background:' + hex(f.background, 'transparent') + '}' +
      '.row{display:flex;align-items:center;gap:' + (mob ? 16 : num(f.gapDesktop, 40)) + 'px;flex-direction:' + (mob ? 'column' : left ? 'row-reverse' : 'row') + '}' +
      '.h{margin:0;flex:1;min-width:0;font-size:' + hs + 'px;line-height:1.15;color:' + hex(f.headingColor, '#4d4747') + ';text-align:' + (mob ? 'center' : 'left') + ';font-family:' + (font ? "'" + font + "'," : '') + 'inherit;padding:0 ' + (mob ? 16 : 24) + 'px}' +
      '.v{min-width:0;width:' + (mob || !heading ? '100%' : share + '%') + ';flex:' + (mob || !heading ? '0 0 auto' : '0 0 ' + share + '%') + '}';
    root.innerHTML = '<style>' + css + '</style><div class="ft"><div class="row">' + (heading ? '<h2 class="h">' + esc(heading) + '</h2>' : '') + '<div class="v"></div></div></div>';
    var host = document.createElement('div');
    root.querySelector('.v').appendChild(host);
    // The video box follows the banner settings; a portrait box is the default for this layout.
    var s2 = JSON.parse(JSON.stringify(s)), b = s2.banner = s2.banner || {}, own = ((w.overrides || {}).banner) || {};
    if (!own.aspectLandscape) b.aspectLandscape = f.shapeDesktop || 'auto';
    if (!own.aspectPortrait) b.aspectPortrait = f.shapeMobile || 'auto';
    if (own.radiusDesktop === undefined && f.cornersDesktop != null) b.radiusDesktop = f.cornersDesktop;
    if (own.radiusMobile === undefined && f.cornersMobile != null) b.radiusMobile = f.cornersMobile;
    if (own.marginDesktop === undefined) b.marginDesktop = 0;
    if (own.marginMobile === undefined) b.marginMobile = 0;
    if (!own.desktopHeight && !own.mobileHeight) { b.heightModeDesktop = 'ratio'; b.heightModeMobile = 'ratio'; b.heightMode = 'ratio'; }
    if (own.showCta === undefined) b.showCta = false;
    b.showDots = false;
    var c2 = {}; for (var k in ctx) c2[k] = ctx[k]; c2.settings = s2;
    renderRow(host, c2, list.slice(0, 1), 'banner');
  }

  // "Product tabs": category tabs, each with a video as the first slide followed by product cards (picture, name, rating, price, add to cart).
  // The API sends everything resolved (prices, stock, ratings, the video), so this only draws it and handles tabs, arrows and add to cart.
  function renderTabs(el, ctx, cfg) {
    var s = ctx.settings, t = s.tabs || {}, w = ctx.widget || {}, content = (w.overrides && w.overrides.content) || {}, mob = !!ctx.mobile;
    var tabs = (cfg.tabs || []).filter(function (x) { return x && ((x.slide && x.slide.url) || (x.products && x.products.length)); });
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' });
    var hex = function (c, d) { return /^#[0-9a-fA-F]{6}$/.test(c || '') ? c : d; };
    if (!tabs.length) {
      root.innerHTML = ctx.preview ? '<p style="text-align:center;color:#999;font:13px sans-serif;padding:24px">Add a tab with a video or some products to see the preview.</p>' : '';
      if (!ctx.preview) el.style.setProperty('display', 'none', 'important');
      return;
    }
    var per = Math.min(6, Math.max(3, Number(t.cardsPerRow) || 4)), gap = mob ? 12 : 16;
    var font = String(t.font || s.brandFont || 'Poppins').replace(/[^\w .,'-]/g, '');
    var head = hex(t.headingColor, '#4d4747'), text = hex(t.textColor, '#4d4747'), acc = hex(t.accentColor, '#ffc732'), brand = hex(s.brandColor, '#ffd94a');
    var base = ctx.preview ? 'https://tucokids.com' : '';
    var inr = !(window.Shopify && window.Shopify.currency && window.Shopify.currency.active && window.Shopify.currency.active !== 'INR');
    var basis = mob ? 'calc((100% - ' + gap + 'px) / 2.15)' : 'calc((100% - ' + (gap * (per - 1)) + 'px) / ' + per + ')';
    var css = ':host{display:block;width:100%;min-width:0}*{box-sizing:border-box}[hidden]{display:none!important}' +
      '.tb{background:' + hex(t.background, '#ffffff') + ';color:' + text + ';font-family:\'' + font + '\',system-ui,sans-serif;padding:' + (Number(t.paddingTop) >= 0 ? Number(t.paddingTop) : 8) + 'px 0 ' + (Number(t.paddingBottom) >= 0 ? Number(t.paddingBottom) : 8) + 'px}' +
      '.hd{margin:0 0 4px;font-size:' + (mob ? 22 : 30) + 'px;font-weight:700;line-height:1.2;color:' + head + '}.sb{margin:0 0 14px;font-size:' + (mob ? 13 : 15) + 'px;line-height:1.4;opacity:.85}' +
      '.tabs{display:flex;gap:' + (mob ? 18 : 30) + 'px;overflow-x:auto;scrollbar-width:none;border-bottom:1px solid rgba(0,0,0,.1);margin:0 0 16px}.tabs::-webkit-scrollbar{display:none}' +
      '.tab{appearance:none;border:0;border-bottom:3px solid transparent;margin-bottom:-1px;background:none;cursor:pointer;font:600 ' + (mob ? 14 : 16) + 'px \'' + font + '\',sans-serif;color:' + head + ';padding:10px 2px;white-space:nowrap;display:flex;align-items:center;gap:8px;opacity:.65}' +
      '.tab.on{opacity:1;border-bottom-color:' + acc + '}.tab img{width:22px;height:22px;object-fit:contain}.tab:focus-visible{outline:2px solid ' + head + ';outline-offset:2px}' +
      '.panel{display:none}.panel.on{display:block}.sc{position:relative}' +
      '.track{display:flex;gap:' + gap + 'px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding:2px 0 6px}.track::-webkit-scrollbar{display:none}' +
      '.card{flex:0 0 ' + basis + ';min-width:0;scroll-snap-align:start;display:flex;flex-direction:column}' +
      '.media{position:relative;aspect-ratio:9/16;background:#f3f3f3;border-radius:16px;overflow:hidden}.media img,.media video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.media video{opacity:0;transition:opacity .3s}.media.pl video{opacity:1}' +
      '.ov{position:absolute;left:0;right:0;bottom:0;padding:18px 16px;background:linear-gradient(to top,rgba(0,0,0,.55),rgba(0,0,0,0));color:#fff;pointer-events:none;z-index:1}.ov b{display:block;font-size:' + (mob ? 16 : 20) + 'px;font-weight:700;margin:0 0 4px}.ov span{font-size:' + (mob ? 12 : 14) + 'px;font-weight:500;opacity:.95}.media>a{position:absolute;inset:0;z-index:2}' +
      '.pimg{display:block;aspect-ratio:1/1.1;background:#f3f3f3;border-radius:16px;overflow:hidden}.pimg img{width:100%;height:100%;object-fit:cover;display:block}' +
      '.p{padding:10px 2px 4px;display:flex;flex-direction:column;gap:7px;flex:1}.offer{align-self:flex-start;background:' + hex(t.badgeBg, '#eef6fc') + ';color:' + hex(t.badgeColor, '#4d4747') + ';font-size:12px;font-weight:600;padding:3px 10px;border-radius:8px}' +
      '.pt{font-size:' + (mob ? 14 : 16) + 'px;font-weight:700;line-height:1.25;color:' + head + ';text-decoration:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
      '.rt{display:flex;align-items:center;gap:8px;font-size:13px}.rn{display:inline-flex;align-items:center;gap:4px;background:#2e7d32;color:#fff;border-radius:999px;padding:3px 10px;font-weight:700}.rn svg{width:12px;height:12px;fill:#fff}.rc{opacity:.65}' +
      '.pr{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 8px}.pr b{font-size:' + (mob ? 16 : 18) + 'px;color:' + head + '}.pr s{opacity:.55;font-size:13px}.pr em{font-style:normal;color:#2e7d32;font-weight:600;font-size:13px}' +
      '.atc{margin-top:auto;appearance:none;border:0;border-radius:999px;background:' + brand + ';color:#222;font:600 ' + (mob ? 13 : 14) + 'px \'' + font + '\',sans-serif;padding:12px 14px;cursor:pointer;text-align:center;text-decoration:none;display:block;width:100%}.atc[disabled]{opacity:.5;cursor:not-allowed}' +
      '.va{display:flex;align-items:center;justify-content:center;text-align:center;background:#f6f6f6;border-radius:16px;font-weight:600;font-size:15px;line-height:1.4;color:' + head + ';text-decoration:none;padding:16px;min-height:200px}' +
      '.arr{position:absolute;top:35%;z-index:5;width:40px;height:40px;border-radius:50%;border:0;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.2);cursor:pointer;display:' + (mob ? 'none' : 'flex') + ';align-items:center;justify-content:center;padding:0}.arr svg{width:18px;height:18px;stroke:' + head + ';fill:none;stroke-width:2.4}.prev{left:-6px}.next{right:-6px}';
    var star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
    var img = function (u, wpx) { u = safeUrl(u); if (!u) return ''; return /cdn\.shopify\.com/.test(u) ? u + (u.indexOf('?') < 0 ? '?' : '&') + 'width=' + wpx : u; };
    var offers = String(content.offersHeading || '');
    var atcText = String(content.atcText || 'add to cart'), soldText = String(content.soldOutText || 'sold out');
    var pcard = function (p) {
      var href = base + '/products/' + encodeURIComponent(p.handle), multi = p.variants && p.variants.length > 1;
      var btn = p.soldOut ? '<button class="atc" disabled>' + esc(soldText) + '</button>' : multi ? '<a class="atc" href="' + esc(href) + '">choose options</a>' : '<button class="atc" data-add="' + esc(p.handle) + '" data-v="' + esc(p.variantId) + '">' + esc(atcText) + '</button>';
      return '<div class="card" data-h="' + esc(p.handle) + '"><a class="pimg" href="' + esc(href) + '"><img src="' + esc(img(p.image, 480)) + '" alt="" loading="lazy" decoding="async"></a><div class="p">' + (offers ? '<span class="offer">' + esc(offers) + '</span>' : '') +
        '<a class="pt" href="' + esc(href) + '">' + esc(p.title) + '</a>' +
        (p.rating ? '<div class="rt"><span class="rn">' + star + esc(p.rating.value) + '</span><span class="rc">(' + esc(p.rating.count) + ')</span></div>' : '') +
        (s.showPrice === false ? '' : '<div class="pr"><b class="pp">' + (p.from ? 'From ' : '') + esc(p.price) + '</b>' + (p.compare ? '<s class="pc">' + esc(p.compare) + '</s>' + (p.off > 0 ? '<em class="po">(' + esc(p.off) + '% off)</em>' : '') : '') + '</div>') + btn + '</div></div>';
    };
    var slide = function (x) {
      var sl = x.slide; if (!sl || !safeUrl(sl.url)) return '';
      return '<div class="card"><div class="media">' + (sl.poster ? '<img src="' + U(sl.poster) + '" alt="" loading="lazy" decoding="async">' : '') + '<video data-src="' + U(sl.url) + '" data-id="' + esc(sl.id) + '" muted loop playsinline preload="none" aria-label="' + esc(x.overlayHeading || sl.title || 'Video') + '"></video>' +
        ((x.overlayHeading || x.overlaySub) ? '<div class="ov">' + (x.overlayHeading ? '<b>' + esc(x.overlayHeading) + '</b>' : '') + (x.overlaySub ? '<span>' + esc(x.overlaySub) + '</span>' : '') + '</div>' : '') +
        (safeUrl(x.link) ? '<a href="' + U(x.link) + '" aria-label="' + esc(x.overlayHeading || 'Learn more') + '"></a>' : '') + '</div></div>';
    };
    var heading = content.heading || (ctx.preview ? 'Your heading goes here' : '');
    root.innerHTML = '<style>' + css + '</style><section class="tb">' + (heading ? '<h2 class="hd">' + esc(heading) + '</h2>' : '') + (content.subheading ? '<p class="sb">' + esc(content.subheading) + '</p>' : '') +
      '<div class="tabs" role="tablist">' + tabs.map(function (x, i) { return '<button class="tab' + (i ? '' : ' on') + '" role="tab" aria-selected="' + (i ? 'false' : 'true') + '" data-i="' + i + '">' + (safeUrl(x.icon) ? '<img src="' + U(x.icon) + '" alt="">' : '') + esc(x.title) + '</button>'; }).join('') + '</div>' +
      tabs.map(function (x, i) {
        return '<div class="panel' + (i ? '' : ' on') + '" role="tabpanel" data-i="' + i + '"><div class="sc"><button class="arr prev" aria-label="Previous" hidden><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div class="track">' + slide(x) + x.products.map(pcard).join('') +
          (x.viewAll && safeUrl(x.viewAll.url) ? '<a class="card va" href="' + esc(base + safeUrl(x.viewAll.url)) + '">' + esc(x.viewAll.text) + ' →</a>' : '') + '</div><button class="arr next" aria-label="Next" hidden><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div></div>';
      }).join('') + '</section>';
    var panels = [].slice.call(root.querySelectorAll('.panel')), tabBtns = [].slice.call(root.querySelectorAll('.tab')), active = 0;
    // Arrows (computers): shown only when there is more to scroll to
    panels.forEach(function (pn) {
      var tr = pn.querySelector('.track'), pv = pn.querySelector('.prev'), nx = pn.querySelector('.next');
      var upd = function () { pv.hidden = tr.scrollLeft < 8; nx.hidden = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 8; };
      tr.addEventListener('scroll', upd, { passive: true });
      pv.addEventListener('click', function () { tr.scrollBy({ left: -tr.clientWidth * 0.9, behavior: 'smooth' }); });
      nx.addEventListener('click', function () { tr.scrollBy({ left: tr.clientWidth * 0.9, behavior: 'smooth' }); });
      pn.__upd = upd;
    });
    // The first-slide video starts only when it is on screen and its tab is open, and stops otherwise (saves data and battery)
    var calmNow = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || !!(navigator.connection && navigator.connection.saveData);
    var io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var m = en.target, v = m.querySelector('video'), pn = m.closest ? m.closest('.panel') : null;
        if (!v) return;
        var on = en.isIntersecting && pn && pn.classList.contains('on');
        if (on && !calmNow) {
          if (!v.src) { v.addEventListener('playing', function () { m.classList.add('pl'); }, { once: true }); v.src = v.getAttribute('data-src') + '#t=0.1'; }
          v.play().catch(function () {});
          if (!m.__seen) { m.__seen = 1; track(ctx, { type: 'impression', videoId: v.getAttribute('data-id') }); }
        } else if (v.src) v.pause();
      });
    }, { rootMargin: '150px' }) : null;
    var watch = function () { root.querySelectorAll('.media').forEach(function (m) { if (io) { io.unobserve(m); io.observe(m); } }); };
    watch();
    var activate = function (i, focus) {
      active = i;
      tabBtns.forEach(function (b, k) { b.classList.toggle('on', k === i); b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
      panels.forEach(function (pn, k) { pn.classList.toggle('on', k === i); });
      if (focus) tabBtns[i].focus();
      panels[i].__upd();
      watch();
    };
    tabBtns.forEach(function (b, i) {
      b.tabIndex = i ? -1 : 0;
      b.addEventListener('click', function () { activate(i); });
      b.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); activate((i + 1) % tabBtns.length, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); activate((i + tabBtns.length - 1) % tabBtns.length, true); } });
    });
    setTimeout(function () { panels[active].__upd(); }, 60);
    // Add to cart: the real cart, with the video credited for the sale
    [].slice.call(root.querySelectorAll('[data-add]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var pn = b.closest('.panel'), x = tabs[Number(pn.getAttribute('data-i'))], h = b.getAttribute('data-add'), idle = b.textContent;
        b.disabled = true; b.textContent = 'Adding...';
        ctx.lastVideo = x.slide ? x.slide.id : '';
        var back = function () { setTimeout(function () { b.disabled = false; b.textContent = idle; }, 1800); };
        if (ctx.preview) { b.textContent = 'Added ✓'; back(); return; }
        addToCart(ctx, b.getAttribute('data-v')).then(function () { b.textContent = 'Added ✓'; if (x.slide) track(ctx, { type: 'atc', videoId: x.slide.id, product: h }); back(); }).catch(function () { window.location.href = '/products/' + encodeURIComponent(h); });
      });
    });
    // Visitors browsing in another currency: prices come straight from the store page for that currency
    if (!inr && !ctx.preview) {
      tabs.forEach(function (x) { x.products.forEach(function (p) {
        getProduct(p.handle).then(function (d) {
          if (!d || !d.variants || !d.variants.length) return;
          var av = d.variants.filter(function (v) { return v.available; })[0] || d.variants[0];
          root.querySelectorAll('.card[data-h="' + p.handle.replace(/"/g, '') + '"]').forEach(function (c) {
            var pp = c.querySelector('.pp'), pc = c.querySelector('.pc'), po = c.querySelector('.po');
            if (pp) pp.textContent = money(av.price);
            var was = Number(av.compare_at_price) > Number(av.price);
            if (pc) { pc.textContent = was ? money(av.compare_at_price) : ''; pc.hidden = !was; } if (po) po.hidden = !was;
          });
        });
      }); });
    }
  }

  // "Slide video": one video that fills a slot in the theme (for example the first slide of a product slider). Always the tall 9:16 shape.
  // It is a banner with the shape, margins and extras fixed; fit, crop and corners still follow the widget's own settings.
  function renderSlide(el, ctx, list) {
    var s2 = JSON.parse(JSON.stringify(ctx.settings)), b = s2.banner = s2.banner || {}, own = ((ctx.widget || {}).overrides || {}).banner || {};
    b.aspectLandscape = '9/16'; b.aspectPortrait = '9/16';
    b.heightModeDesktop = 'ratio'; b.heightModeMobile = 'ratio'; b.heightMode = 'ratio';
    b.marginDesktop = 0; b.marginMobile = 0; b.showCta = false; b.showDots = false; b.fullScreen = false;
    if (own.radiusDesktop === undefined) b.radiusDesktop = 0;
    if (own.radiusMobile === undefined) b.radiusMobile = 0;
    var c2 = {}; for (var k in ctx) c2[k] = ctx[k]; c2.settings = s2;
    renderRow(el, c2, list.slice(0, 1), 'banner');
  }

  // Corner video used for both Spotlight and the product-page Floating widget.
  function renderCorner(el, ctx, list, type) {
    var s = ctx.settings;
    var cfg = type === 'spotlight' ? s.spotlight : { position: 'right', sizeFactor: 1, ultraMinimize: s.product.ultraMinimize, enabled: true };
    if (!cfg.enabled) { el.style.display = 'none'; return; }
    try { if (!ctx.preview && sessionStorage.getItem('tuco_float_closed_' + type)) { el.style.display = 'none'; return; } } catch (e) { /* ignore */ }
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' });
    var v = list[0];
    root.innerHTML = '<style>' + cssVars(s, { '--size': cfg.sizeFactor }) + BASE + '</style><div class="fl ' + (cfg.position === 'left' ? 'left' : 'right') + '"><button class="tile" data-i="0" aria-label="' + esc(v.title) + '">' + (ytId(v.url) ? ytTile(v) : '<video data-id="' + esc(v.id) + '" data-src="' + U(v.url) + '" muted loop playsinline preload="none"' + (v.poster ? ' poster="' + U(v.poster) + '"' : '') + '></video>') + '</button><button class="fx" aria-label="Close">✕</button></div>';
    lazyVideos(root, ctx);
    wire(root, ctx, list);
    var box = root.querySelector('.fl');
    // A pinned corner video must not live inside a section: theme effects (a transform / rise-in animation on the section) turn "pinned to the
    // screen" into "pinned to that section", so the video sticks near its block while the page scrolls. On the live store the Spotlight is moved to
    // the page body. Not done in the theme editor (it re-draws blocks there) and not for any other widget.
    if (type === 'spotlight' && !ctx.preview && !(window.Shopify && window.Shopify.designMode) && el.parentNode !== document.body && document.body) document.body.appendChild(el);
    // Offer pop-ups (Nitro) blur the whole page. Some Android phones freeze or draw black blocks when a playing video sits under that blur,
    // so a Spotlight steps aside while one is open and comes back when it is closed. Spotlight only: no other widget is touched.
    if (type === 'spotlight' && !ctx.preview) {
      var offerOpen = function () {
        var o = document.getElementById('nitroPopUpIframeContainer');
        if (!o) return false;
        var cs = getComputedStyle(o);
        return cs.display !== 'none' && cs.visibility !== 'hidden' && o.offsetHeight > 0;
      };
      var held = false, vid0 = root.querySelector('video');
      var checkOffer = function () {
        var open = offerOpen();
        if (open === held) return;
        held = open;
        if (open) { box.style.setProperty('display', 'none', 'important'); if (vid0) vid0.pause(); }
        else { box.style.removeProperty('display'); if (vid0) vid0.play().catch(function () { /* the lazy loader starts it */ }); }
      };
      checkOffer();
      setInterval(checkOffer, 400);
    }
    root.querySelector('.fx').onclick = function (e) { e.stopPropagation(); try { sessionStorage.setItem('tuco_float_closed_' + type, '1'); } catch (err) { /* ignore */ } el.style.display = 'none'; };
    if (cfg.ultraMinimize && !ctx.preview) window.addEventListener('scroll', function () { box.classList.toggle('mini', window.scrollY > 200); }, { passive: true });
  }

  // Product-page gallery video: plays inline, optionally inserted into the theme gallery.
  function renderGallery(el, ctx, list) {
    var sel = el.getAttribute('data-insert-into'), target = sel && document.querySelector(sel);
    if (target && !ctx.preview) {
      var holder = /^(UL|OL)$/.test(target.tagName) ? document.createElement('li') : el;
      if (holder !== el) { holder.className = target.firstElementChild ? target.firstElementChild.className : ''; holder.appendChild(el); }
      if (el.getAttribute('data-insert-position') === 'last') target.appendChild(holder); else target.insertBefore(holder, target.firstChild);
    }
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' }), v = list[0];
    if (ytId(v.url)) {
      root.innerHTML = '<style>' + cssVars(ctx.settings) + BASE + '</style><div class="gal" style="background:#f3f3f3 url(\'' + esc(U(thumbOf(v))) + '\') center/cover"><iframe src="' + ytEmbed(ytId(v.url), false, true) + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>';
      var gf = root.querySelector('iframe'); if (gf) ytShow(gf, true);
      track(ctx, { type: 'play', videoId: v.id });
      return;
    }
    root.innerHTML = '<style>' + cssVars(ctx.settings) + BASE + '</style><div class="gal"><video data-src="' + U(v.url) + '" muted loop playsinline preload="none"' + (v.poster ? ' poster="' + U(v.poster) + '"' : '') + '></video><button class="snd" aria-label="Sound">🔇</button></div>';
    var vid = root.querySelector('video'), btn = root.querySelector('.snd'), started = 0, counted = false;
    var toggle = function () { vid.muted = !vid.muted; btn.textContent = vid.muted ? '🔇' : '🔊'; };
    btn.onclick = toggle; vid.onclick = toggle;
    function flush() { if (started) { track(ctx, { type: 'watch', videoId: v.id, secs: (Date.now() - started) / 1000 }); started = 0; } }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { if (!vid.src) vid.src = vid.getAttribute('data-src') + '#t=0.1'; vid.play().catch(function () {}); started = Date.now(); if (!counted) { counted = true; track(ctx, { type: 'play', videoId: v.id }); } }
        else { vid.pause(); flush(); }
      });
    }, { rootMargin: '100px' }).observe(vid);
    window.addEventListener('pagehide', flush);
  }

  // Per-embed overrides from data attributes (set by the Loopy Video theme section). They win over the widget's own settings.
  // Every value is range-checked; anything missing, blank, non-numeric or out of range is ignored, never trusted.
  function applyAttrOverrides(s, el) {
    var out = JSON.parse(JSON.stringify(s));
    ['carousel', 'stories', 'banner', 'spotlight'].forEach(function (k) { out[k] = out[k] || {}; });
    var g = function (n) { var v = el.getAttribute(n); return v == null ? '' : String(v).trim(); };
    var num = function (n, lo, hi) { var v = parseFloat(g(n)); return isFinite(v) && v >= lo && v <= hi ? v : null; };
    var put = function (obj, key, v) { if (v !== null) obj[key] = v; };
    var pick = function (n, allowed) { var v = g(n); return allowed.indexOf(v) > -1 ? v : null; };
    var ratio = function (n) { var v = g(n); if (v === 'auto') return v; return /^\d{1,2}\/\d{1,2}$/.test(v) && v.split('/')[0] !== '0' && v.split('/')[1] !== '0' ? v : null; };
    var c = out.carousel, st = out.stories, b = out.banner, sp = out.spotlight;

    // banner: an exact height wins over a ratio; with only a ratio the banner follows that shape
    var bhd = num('data-banner-h-desktop', 100, 1400), bhm = num('data-banner-h-mobile', 100, 1200);
    var brd = ratio('data-banner-ratio-desktop'), brm = ratio('data-banner-ratio-mobile');
    // each device decides for itself: an exact height there means "exact height", otherwise a shape there means "shape"
    if (bhd !== null) { b.heightModeDesktop = 'fixed'; put(b, 'desktopHeight', bhd); } else if (brd !== null) b.heightModeDesktop = 'ratio';
    if (bhm !== null) { b.heightModeMobile = 'fixed'; put(b, 'mobileHeight', bhm); } else if (brm !== null) b.heightModeMobile = 'ratio';
    put(b, 'aspectLandscape', brd); put(b, 'aspectPortrait', brm);
    // a value for "both" replaces what was saved for either device; a device value after it wins
    var bothDev = function (key, name, allowed) { var v = pick(name, allowed); if (v !== null) { b[key] = v; b[key + 'Desktop'] = ''; b[key + 'Mobile'] = ''; } put(b, key + 'Desktop', pick(name + '-desktop', allowed)); put(b, key + 'Mobile', pick(name + '-mobile', allowed)); };
    bothDev('fit', 'data-banner-fit', ['cover', 'contain']); bothDev('focus', 'data-banner-focus', ['center', 'top', 'bottom']);
    put(b, 'radiusDesktop', num('data-banner-radius-desktop', 0, 999)); put(b, 'radiusMobile', num('data-banner-radius-mobile', 0, 999));
    put(b, 'marginDesktop', num('data-banner-margin-desktop', 0, 200)); put(b, 'marginMobile', num('data-banner-margin-mobile', 0, 200));
    put(b, 'maxWidthDesktop', num('data-banner-max-desktop', 100, 2400));

    // video tiles (carousel)
    put(c, 'tileWidthDesktop', num('data-tile-w-desktop', 60, 700)); put(c, 'tileWidthMobile', num('data-tile-w-mobile', 60, 500));
    var both = ratio('data-tile-shape');
    put(c, 'tileAspectDesktop', ratio('data-tile-shape-desktop') || both); put(c, 'tileAspectMobile', ratio('data-tile-shape-mobile') || both);
    var tf = pick('data-tile-fit', ['cover', 'contain']); if (tf !== null) { c.tileFit = tf; c.tileFitDesktop = ''; c.tileFitMobile = ''; }
    put(c, 'tileFitDesktop', pick('data-tile-fit-desktop', ['cover', 'contain'])); put(c, 'tileFitMobile', pick('data-tile-fit-mobile', ['cover', 'contain']));
    put(c, 'tileRadiusDesktop', num('data-tile-radius-desktop', 0, 999)); put(c, 'tileRadiusMobile', num('data-tile-radius-mobile', 0, 999));
    put(c, 'tileGapDesktop', num('data-tile-gap-desktop', 0, 80)); put(c, 'tileGapMobile', num('data-tile-gap-mobile', 0, 80));
    put(c, 'sidePaddingDesktop', num('data-tile-pad-desktop', 0, 120)); put(c, 'sidePaddingMobile', num('data-tile-pad-mobile', 0, 120));

    // stories
    put(st, 'sizeDesktop', num('data-story-size-desktop', 30, 300)); put(st, 'sizeMobile', num('data-story-size-mobile', 30, 300));
    put(st, 'shape', pick('data-story-shape', ['circle', 'rounded', 'square']));
    put(st, 'gapDesktop', num('data-story-gap-desktop', 0, 80)); put(st, 'gapMobile', num('data-story-gap-mobile', 0, 80));

    // spotlight and floating video
    put(sp, 'widthDesktop', num('data-spot-w-desktop', 40, 500)); put(sp, 'widthMobile', num('data-spot-w-mobile', 40, 500));
    put(sp, 'radiusDesktop', num('data-spot-radius-desktop', 0, 999)); put(sp, 'radiusMobile', num('data-spot-radius-mobile', 0, 999));

    // colours, fonts and text (a #rrggbb colour, a plain font name, short text)
    var col = function (n) { var v = g(n); return /^#[0-9a-fA-F]{6}$/.test(v) ? v : null; };
    var fnt = function (n) { var v = g(n); return /^[\w .,'-]{1,60}$/.test(v) ? v : null; };
    var txt = function (n, max) { var v = g(n); return v && v.length <= max && !/[<>{};\\]/.test(v) ? v : null; };
    put(out, 'brandColor', col('data-brand-color')); put(out, 'brandFont', fnt('data-font')); put(out, 'shopNowText', txt('data-button-text', 40));
    put(c, 'headingColor', col('data-heading-color')); put(c, 'headingFont', fnt('data-heading-font')); put(c, 'detailsColor', col('data-text-color'));
    put(c, 'feedAtcColor', col('data-feed-button-color')); put(c, 'feedAtcTextColor', col('data-feed-button-text-color'));
    put(st, 'borderColor', col('data-story-ring-color')); put(st, 'titleColor', col('data-story-label-color'));
    put(b, 'background', col('data-banner-bg'));
    var lk = g('data-link');
    if (/^https?:\/\//i.test(lk) || /^\/(?!\/)/.test(lk)) out.clickLink = lk.slice(0, 2000);
    var lt = pick('data-link-target', ['same', 'new']); if (lt) out.clickTarget = lt;
    var ca = pick('data-click-action', ['player', 'none']); if (ca) out.clickAction = ca;
    return out;
  }

  /* ---------- entry points ---------- */
  function render(el, cfg, opts) {
    opts = opts || {};
    keepAlive(el);
    // Remembered so the widget can draw itself again when the screen changes between desktop and mobile (rotating a phone, the theme editor's device switch).
    if (!opts.device && !opts.preview) { el.__tuco_cfg = cfg; renderers.add(el); }
    var type = (cfg.widget && cfg.widget.type) || el.getAttribute('data-layout') || 'carousel';
    var ctx = { settings: cfg.settings, widget: cfg.widget, widgetId: cfg.widget ? cfg.widget.id : '', preview: !!opts.preview, mobile: opts.device ? opts.device === 'mobile' : isMobile() };
    // A video can be limited to one device (as Whatmore does for a desktop and a mobile banner): overrides.deviceOnly maps a video id to 'mobile' or 'desktop'.
    if (type === 'tabs') { el.style.setProperty('display', 'block', 'important'); return Promise.resolve(renderTabs(el, ctx, cfg)); }
    var only = (cfg.widget && cfg.widget.overrides && cfg.widget.overrides.deviceOnly) || {}, dev = ctx.mobile ? 'mobile' : 'desktop';
    var videos = (cfg.videos || []).filter(function (v) { return !only[v.id] || only[v.id] === dev; });
    return prepare(ctx, videos).then(function (list) {
      if (!list.length) {
        if (opts.preview) { var r = el.shadowRoot || el.attachShadow({ mode: 'open' }); r.innerHTML = '<style>' + BASE + '</style><p style="text-align:center;color:#999;font:13px sans-serif;padding:24px">No videos to show yet.</p>'; } else note(el, 'no live videos to show for this widget. Check the video is live and (for tagged widgets) has a product.');
        return;
      }
      el.style.setProperty('display', 'block', 'important');
      if (type === 'floating' || type === 'spotlight') return renderCorner(el, ctx, list, type);
      if (type === 'feature') return renderFeature(el, ctx, list);
      if (type === 'slide') return renderSlide(el, ctx, list);
      if (type === 'gallery') return renderGallery(el, ctx, list.slice(0, 1));
      renderRow(el, ctx, type === 'banner' ? list.slice(0, 8) : list.slice(0, 40), type === 'stories' || type === 'banner' ? type : 'carousel');
    });
  }
  window.TucoVideo = { render: render };

  function init(el) {
    if (el.__tuco || !API) return;
    el.__tuco = true;
    keepAlive(el);
    var q = [];
    var wid = el.getAttribute('data-widget');
    if (wid) q.push('widget=' + encodeURIComponent(wid));
    // Names in the address can be percent-encoded (letters of other languages, emoji); the API expects them decoded.
    var dec = function (s) { try { return decodeURIComponent(s); } catch (x) { return s; } };
    var cm = location.pathname.match(/\/collections\/([^/?#]+)(?:\/products\/[^/?#]+)?$/);
    var coll = el.getAttribute('data-collection') || (cm && dec(cm[1]));
    if (coll) q.push('collection=' + encodeURIComponent(coll));
    var pm = location.pathname.match(/\/pages\/([^/?#]+)/);
    var pg = el.getAttribute('data-page') || (pm && dec(pm[1]));
    if (pg) q.push('page=' + encodeURIComponent(pg));
    var m = location.pathname.match(/\/products\/([^/?#]+)/);
    var product = el.getAttribute('data-product') || (m && dec(m[1]));
    if (product) q.push('product=' + encodeURIComponent(product));
    ['placement', 'audience'].forEach(function (k) { var v = el.getAttribute('data-' + k); if (v) q.push(k + '=' + encodeURIComponent(v)); });
    // Reserve the height this widget had last time so the page does not jump when it appears.
    var hk = 'tuco_h_' + (wid || 'x') + (isMobile() ? 'm' : 'd');
    try { var hh = Number(localStorage.getItem(hk)); if (hh > 40) el.style.minHeight = hh + 'px'; } catch (err) { /* ignore */ }
    function settle(ok) {
      el.style.minHeight = '';
      // The kept space is released once the banner has its final shape (or after 4 seconds at the latest), so it never jumps.
      if (!el.__tucoAuto || el.__tucoFitted) el.classList.remove('loopy-hold'); else setTimeout(function () { el.classList.remove('loopy-hold'); }, 4000);
      if (ok) { try { var h = el.offsetHeight; if (h > 40) localStorage.setItem(hk, String(h)); } catch (err) { /* ignore */ } }
    }
    var url = API + '/api/public/config?' + q.join('&');
    // 8 second timeout, one retry, so a slow or failing API never hangs the page.
    function load(attempt) {
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var t = ctl ? setTimeout(function () { ctl.abort(); }, 8000) : 0;
      return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .catch(function (e) { clearTimeout(t); if (attempt < 1) return new Promise(function (res) { setTimeout(res, 1500); }).then(function () { return load(attempt + 1); }); throw e; });
    }
    // The last answer is kept in this browser, so on repeat visits the widget draws instantly and is refreshed quietly in the background.
    var ck = 'tuco_cfg_' + url;
    var cached = null;
    try { var raw = localStorage.getItem(ck); if (raw) { var o = JSON.parse(raw); if (o && o.c && Date.now() - o.t < 86400000) cached = o.c; } } catch (err) { /* ignore */ }
    var shownKey = '';
    function show(cfg) {
      cfg = JSON.parse(JSON.stringify(cfg));
      if (el.getAttribute('data-heading') && cfg.widget) cfg.widget.heading = el.getAttribute('data-heading');
      cfg.settings = applyAttrOverrides(cfg.settings, el);
      return render(el, cfg).then(function () { settle(true); });
    }
    if (cached && cached.widget) { shownKey = JSON.stringify(cached); show(cached).catch(function () { /* the fresh answer below will try again */ }); }
    load(0).then(function (cfg) {
      if (!cfg.widget && wid) {
        try { localStorage.removeItem(ck); } catch (err) { /* ignore */ }
        if (shownKey && el.shadowRoot) el.shadowRoot.innerHTML = '';
        settle(false); note(el, 'widget ' + wid + ' was not found or is switched off in Loopy.'); return;
      }
      try { var txt = JSON.stringify({ t: Date.now(), c: cfg }); if (txt.length < 200000) localStorage.setItem(ck, txt); } catch (err) { /* ignore */ }
      if (shownKey && JSON.stringify(cfg) === shownKey) return;
      return show(cfg);
    }).catch(function (e) { if (shownKey) return; settle(false); note(el, 'could not load from ' + API + ' (' + (e && e.message ? e.message : 'network or blocked store address') + ').'); });
  }
  // A bare widget id typed on its own (for example in a Custom Liquid box) becomes a widget.
  function scanBare(root) {
    var base = root || document.body;
    if (!base) return; // the script can load before the page body exists; the later boot() scans again
    var walker = document.createTreeWalker(base, NodeFilter.SHOW_TEXT), hits = [], n;
    while ((n = walker.nextNode())) {
      if (/^wgt_[a-z0-9]{4,}$/i.test(n.nodeValue.trim()) && !/^(SCRIPT|STYLE|TEXTAREA|CODE|PRE|NOSCRIPT|TITLE|OPTION)$/.test(n.parentNode.nodeName)) hits.push(n);
    }
    hits.forEach(function (t) {
      var d = document.createElement('div');
      d.setAttribute('data-tuco-video', '');
      d.setAttribute('data-widget', t.nodeValue.trim());
      t.parentNode.replaceChild(d, t);
    });
  }
  var renderers = typeof Set === 'function' ? new Set() : { add: function () {}, forEach: function () {} };
  (function () {
    var mq = window.matchMedia('(max-width: 749px)'), last = mq.matches;
    var again = function () {
      if (mq.matches === last) return;
      last = mq.matches;
      renderers.forEach(function (el) { if (el.isConnected && el.__tuco_cfg) { try { render(el, el.__tuco_cfg, {}); } catch (e) { /* ignore */ } } });
    };
    if (mq.addEventListener) mq.addEventListener('change', again); else if (mq.addListener) mq.addListener(again);
  })();
  // Widgets near the top of the page start at once. Widgets far below the fold wait until the shopper scrolls close, so the first screen is not slowed
  // by requests nobody has asked for yet (and the daily request budget is not spent on videos that are never seen).
  var lazyIO = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { lazyIO.unobserve(e.target); init(e.target); } });
  }, { rootMargin: '900px 0px' }) : null;
  function start(el) {
    if (el.__tuco || el.__tucoQ) return;
    if (!lazyIO || !API) { init(el); return; }
    keepAlive(el);
    var top = el.getBoundingClientRect().top;
    if (top < window.innerHeight * 2 || !isFinite(top)) { init(el); return; }
    // A Spotlight floats in the corner, so where its block sits on the page does not matter: start it at once (it would otherwise
    // wait for the shopper to scroll down to the block). Only Spotlight blocks are affected.
    var holder = el.closest ? el.closest('[id^="loopy-block-"]') : null;
    if (holder && /loopy_spotlight/.test(holder.id)) { init(el); return; }
    el.__tucoQ = true; lazyIO.observe(el);
  }
  function boot() { scanBare(); document.querySelectorAll('[data-tuco-video]').forEach(start); }
  // Start right away with what is already on the page (this script is loaded after its widget), and again when the page finishes loading.
  boot();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  document.addEventListener('shopify:section:load', boot);
  // Widgets that a theme adds later (quick view, infinite scroll, AJAX sections) start up too. Only newly added parts of the page are looked at.
  if (typeof MutationObserver === 'function') {
    var pending = [], timer = 0;
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { for (var i = 0; i < m.addedNodes.length && pending.length < 300; i++) if (m.addedNodes[i].nodeType === 1) pending.push(m.addedNodes[i]); });
      if (!pending.length || timer) return;
      timer = setTimeout(function () {
        var nodes = pending; pending = []; timer = 0;
        nodes.forEach(function (n) {
          if (!n.isConnected) return;
          try { scanBare(n); } catch (e) { /* ignore */ }
          if (n.matches && n.matches('[data-tuco-video]')) start(n);
          if (n.querySelectorAll) n.querySelectorAll('[data-tuco-video]').forEach(start);
        });
      }, 120);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
})();
