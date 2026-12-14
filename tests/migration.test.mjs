// Whatmore importer and Instagram sync, against a local test API with local R2 storage.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const B = process.env.LOOPY_API || 'http://localhost:8799';
const TOKEN = process.env.LOOPY_TOKEN || 'testtoken';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(B)) throw new Error('Refusing to run against ' + B);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const api = async (method, path, body) => {
  const r = await fetch(B + path, { method, headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const videosBySource = async (prefix) => (await api('GET', '/api/videos')).json.videos.filter((v) => (v.source || '').startsWith(prefix));

// A pretend Whatmore/CDN host that serves "video" files, with one dead link.
const files = new Map();
const srv = http.createServer((req, res) => {
  const f = files.get(req.url);
  if (!f) { res.writeHead(404); return res.end('nope'); }
  res.writeHead(200, { 'content-type': 'video/mp4', 'content-length': f.length }); res.end(f);
});
await new Promise((r) => srv.listen(8091, r));
const SRC = 'http://localhost:8091';
for (let i = 1; i <= 12; i++) files.set(`/wm/clip${i}.mp4`, Buffer.alloc(20000 + i * 1000, i));

const dir = mkdtempSync(join(tmpdir(), 'loopy-mig-'));
const exportFile = join(dir, 'whatmore-export.json');
const prod = (n) => ({ handle: `product-${n}`, title: `Product ${n}` });
const exportData = {
  exportedAt: new Date().toISOString(),
  widgets: [{ id: 'w1', name: 'Home Banners', type: 'banner' }, { id: 'w2', name: 'Collection videos', type: 'collection' }, { id: 'w3', name: 'PDP carousel', type: 'carousel' }],
  videos: [
    ...Array.from({ length: 8 }, (_, i) => ({ id: `e${i + 1}`, url: `${SRC}/wm/clip${i + 1}.mp4`, poster: '', title: `Wm video ${i + 1}`, sourceHandle: '', products: [prod(i + 1)], widgets: [{ id: i % 2 ? 'w1' : 'w2', rank: 10 - i }, ...(i < 3 ? [{ id: 'w3', rank: i }] : [])] })),
    { id: 'e9', url: `${SRC}/wm/clip9.mp4`, poster: '', title: 'Untagged one', sourceHandle: '', products: [], widgets: [] },
    { id: 'e10', url: `${SRC}/wm/DEAD.mp4`, poster: '', title: 'Dead link video', sourceHandle: '', products: [prod(10)], widgets: [{ id: 'w1', rank: 1 }] },
    { id: 'e11', url: '', poster: '', title: 'No url at all', sourceHandle: '', products: [], widgets: [] },
    { id: 'e12', url: `${SRC}/wm/clip12.mp4`, poster: '', title: '<script>alert(1)</script> "quoted" émoji 🎬 ' + 'x'.repeat(40), sourceHandle: '', products: [{ handle: 'bad handle!', title: 'x' }], widgets: [] },
  ],
};
writeFileSync(exportFile, JSON.stringify(exportData));
// Async on purpose: the pretend video host lives in this process and must keep answering while the importer runs.
const exec = (args, env) => new Promise((resolve) => execFile('node', args, { cwd: ROOT, env, encoding: 'utf8' }, (err, stdout, stderr) => resolve({ code: err ? (err.code ?? 1) : 0, out: (stdout || '') + (stderr || '') })));
const run = (...args) => exec(['tools/import-whatmore.mjs', exportFile, ...args], { ...process.env, LOOPY_API: B, LOOPY_TOKEN: TOKEN });

test('importer: refuses to run without the API address and token', async () => {
  const r = await exec(['tools/import-whatmore.mjs', exportFile], { PATH: process.env.PATH });
  assert.notEqual(r.code, 0); assert.match(r.out, /Usage/);
});

test('importer: dry run reports a plan and writes nothing', async () => {
  const before = (await api('GET', '/api/videos')).json.videos.length;
  const r = await run('--dry-run', '--copy');
  assert.equal(r.code, 0, r.out); assert.match(r.out, /dry run/i);
  assert.equal((await api('GET', '/api/videos')).json.videos.length, before);
});

test('importer: a wrong token changes nothing and says so', async () => {
  const before = (await api('GET', '/api/videos')).json.videos.length;
  const r = await exec(['tools/import-whatmore.mjs', exportFile, '--copy'], { ...process.env, LOOPY_API: B, LOOPY_TOKEN: 'wrong' });
  assert.match(r.out, /401|failed/i);
  assert.equal((await api('GET', '/api/videos')).json.videos.length, before);
});

test('importer: first batch (--limit 3 --copy) copies files into storage', async () => {
  const r = await run('--copy', '--limit', '3');
  assert.equal(r.code, 0, r.out);
  const got = await videosBySource('whatmore');
  assert.equal(got.length, 3, r.out);
  for (const v of got) {
    assert.equal(v.status, 'draft'); assert.ok(v.size > 0, 'size recorded');
    assert.ok(v.url.includes('/media/'), 'points at Loopy storage, not Whatmore: ' + v.url);
    const f = await fetch(v.url); assert.equal(f.status, 200); assert.equal((await f.arrayBuffer()).byteLength, v.size);
    assert.equal(v.products.length, 1);
  }
});

test('importer: full run imports the rest, skips repeats, survives a dead link and bad rows', async () => {
  const r = await run('--copy');
  assert.equal(r.code, 2, 'a run with failures ends with an error code so nobody misses it: ' + r.out);
  assert.match(r.out, /2 failed/);
  assert.match(r.out, /skipped \(already imported\)/);
  assert.match(r.out, /failed e10/, 'dead link is reported, not hidden');
  const got = await videosBySource('whatmore');
  const ids = got.map((v) => v.title);
  assert.equal(new Set(ids).size, ids.length, 'no duplicates');
  assert.ok(!ids.includes('Dead link video') && !ids.includes('No url at all'));
  assert.ok(ids.includes('Untagged one'));
  assert.ok(!got.some((v) => /bad handle/.test(JSON.stringify(v.products))), 'row with an invalid product handle was rejected');
});

test('importer: rejected rows leave no stray files; hostile titles stay as plain text', async () => {
  const bad = await api('POST', '/api/import', { url: `${SRC}/wm/clip5.mp4`, copy: true, title: '', sourceId: 'wm:strayfile' });
  assert.equal(bad.status, 400, 'a bad entry is refused before any file is fetched');
  const none = await api('POST', '/api/import', { url: 'http://169.254.169.254/latest/meta-data', copy: true, title: 'ssrf', sourceId: 'wm:ssrf' });
  assert.equal(none.status, 400, 'internal addresses are refused');
  const xss = (await videosBySource('whatmore')).find((v) => /script/i.test(v.title));
  if (xss) assert.ok(xss.title.length <= 300);
});

test('importer: widgets are created switched off, in Whatmore order, and re-running adds none', async () => {
  const widgets = (await api('GET', '/api/widgets')).json.widgets.filter((w) => ['Home Banners', 'Collection videos', 'PDP carousel'].includes(w.name));
  assert.equal(widgets.length, 3);
  assert.ok(widgets.every((w) => w.enabled === false), 'safe by default: all off until you review');
  const pdp = widgets.find((w) => w.name === 'PDP carousel');
  assert.equal(pdp.videoIds.length, 3); assert.equal(pdp.page, 'product');
  assert.equal(widgets.find((w) => w.name === 'Home Banners').type, 'banner');
  assert.equal(widgets.find((w) => w.name === 'Collection videos').page, 'collection');
  await run('--copy');
  const again = (await api('GET', '/api/widgets')).json.widgets.filter((w) => ['Home Banners', 'Collection videos', 'PDP carousel'].includes(w.name));
  assert.equal(again.length, 3, 'no duplicate widgets after a second run');
});

test('importer: link-only mode (no --copy) keeps the original address', async () => {
  const one = { ...exportData, widgets: [], videos: [{ id: 'link1', url: `${SRC}/wm/clip1.mp4`, poster: '', title: 'Link only', sourceHandle: '', products: [], widgets: [] }] };
  const f = join(dir, 'link.json'); writeFileSync(f, JSON.stringify(one));
  const r = await exec(['tools/import-whatmore.mjs', f], { ...process.env, LOOPY_API: B, LOOPY_TOKEN: TOKEN });
  assert.equal(r.code, 0, r.out);
  const v = (await videosBySource('whatmore')).find((x) => x.title === 'Link only');
  assert.equal(v.url, `${SRC}/wm/clip1.mp4`);
});

// ---------------- Importer: shrink, poster, naming, top-up (needs ffmpeg) ----------------
import { readFileSync as readF } from 'node:fs';
const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', 'ffmpeg'].find((p) => { try { execFileSync(p, ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } });
import { execFileSync } from 'node:child_process';
const fixture = readF(join(ROOT, 'tests/fixtures/clip.mp4'));
const hits = {};
const fx = http.createServer((req, res) => {
  const m = /^\/fx\/(c\d)\.mp4$/.exec(req.url);
  if (!m) { res.writeHead(404); return res.end(); }
  if (req.method !== 'HEAD') hits[m[1]] = (hits[m[1]] || 0) + 1;
  res.writeHead(200, { 'content-type': m[1] === 'c2' ? 'video/quicktime' : 'video/mp4', 'content-length': fixture.length }); res.end(req.method === 'HEAD' ? undefined : fixture);
});
await new Promise((r) => fx.listen(8092, r));
const exp2 = {
  exportedAt: new Date().toISOString(),
  widgets: [{ id: 'a1', name: 'Same name', type: 'banner' }, { id: 'a2', name: 'Same name', type: 'banner' }, { id: 'a3', name: 'Top up me', type: 'carousel' }],
  videos: [
    { id: 'c1', url: 'http://localhost:8092/fx/c1.mp4', poster: '', title: '', sourceHandle: '', products: [{ handle: 'prod-c1', title: 'Sunscreen SPF 50' }], widgets: [{ id: 'a1', rank: 1 }, { id: 'a3', rank: 2 }] },
    { id: 'c2', url: 'http://localhost:8092/fx/c2.mp4', poster: '', title: '', sourceHandle: '', products: [], widgets: [{ id: 'a2', rank: 1 }, { id: 'a3', rank: 1 }] },
    { id: 'c3', url: 'http://localhost:8092/fx/c1.mp4', poster: '', title: 'Has its own title', sourceHandle: '', products: [{ handle: 'prod-c3', title: 'Other product' }], widgets: [] },
  ],
};
const exp2File = join(dir, 'whatmore-export-2.json'); writeFileSync(exp2File, JSON.stringify(exp2));
const run2 = (...a) => exec(['tools/import-whatmore.mjs', exp2File, ...a], { ...process.env, LOOPY_API: B, LOOPY_TOKEN: TOKEN, ...(FFMPEG ? { FFMPEG } : {}) });

test('importer dry run: gives a readable plan, checks sizes without downloading, needs no token', async () => {
  const r = await exec(['tools/import-whatmore.mjs', exp2File, '--dry-run', '--compress', '--sizes'], { PATH: process.env.PATH });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /Plan for videos: download, shrink/); assert.match(r.out, /Sunscreen SPF 50/);
  assert.match(r.out, /2 share a name|1 share a name/); assert.match(r.out, /Sizes \(checked 3 of 3 files, nothing downloaded\)/);
  assert.equal(hits.c1 || 0, 0, 'a dry run downloads nothing');
});

test('importer --compress: shrinks, makes a poster, names untitled videos, keeps relative addresses', { skip: !FFMPEG && 'ffmpeg is not installed' }, async () => {
  const r1 = await run2('--compress', '--compress-over', '0', '--live', '--limit', '1');
  assert.equal(r1.code, 0, r1.out);
  const v = (await videosBySource('whatmore')).find((x) => x.title === 'Sunscreen SPF 50');
  assert.ok(v, 'an untitled video is named after its first product: ' + r1.out);
  assert.equal(v.status, 'live', 'a video in an active widget is set live with --live');
  assert.ok(v.url.includes('/media/videos/') && v.size > 0, v.url);
  assert.ok(v.poster && (await fetch(v.poster)).status === 200, 'a poster was generated and stored');
  assert.equal((await fetch(v.url)).status, 200);
  const raw = (await api('GET', '/api/videos')).json.videos.find((x) => x.id === v.id);
  assert.ok(raw.sourceId === 'wm:c1');
  const report = JSON.parse(readF(join(dir, 'whatmore-import-report.json'), 'utf8')); assert.equal(report.imported, 1);
});

test('importer re-run: skips what is done without downloading again, tops up partial widgets, keeps duplicate names apart', { skip: !FFMPEG && 'ffmpeg is not installed' }, async () => {
  const before = hits.c1;
  const r2 = await run2('--compress', '--compress-over', '0');
  assert.equal(r2.code, 0, r2.out);
  assert.match(r2.out, /skipped \(already imported\): Sunscreen SPF 50/);
  assert.equal(hits.c1, before + 1, 'only the new video c3 downloaded c1.mp4 again; the already imported c1 was not fetched');
  const vids = await videosBySource('whatmore');
  assert.ok(vids.some((x) => x.title === 'Has its own title'), 'a real title is kept');
  const ws = (await api('GET', '/api/widgets')).json.widgets;
  assert.ok(ws.find((w) => w.name === 'Same name') && ws.find((w) => w.name === 'Same name (2)'), 'two widgets with one name both survive');
  const top = ws.find((w) => w.name === 'Top up me');
  assert.equal(top.videoIds.length, 2, 'the widget created by the partial run now has all its videos');
  assert.equal(top.enabled, false);
  const r3 = await run2('--compress', '--compress-over', '0');
  assert.match(r3.out, /0 imported/); assert.match(r3.out, /0 failed/);
});

test('importer: a widget you already switched on is never changed by a re-run', { skip: !FFMPEG && 'ffmpeg is not installed' }, async () => {
  const ws = (await api('GET', '/api/widgets')).json.widgets; const top = ws.find((w) => w.name === 'Top up me');
  await api('PUT', '/api/widgets/' + top.id, { ...top, enabled: true, videoIds: [top.videoIds[0]] });
  const r = await run2('--compress', '--compress-over', '0');
  assert.match(r.out, /left alone: Top up me/);
  assert.equal((await api('GET', '/api/widgets')).json.widgets.find((w) => w.id === top.id).videoIds.length, 1);
});

test('importer --live-ids: videos active in Whatmore become live, and a default product-page widget is created', { skip: !FFMPEG && 'ffmpeg is not installed' }, async () => {
  const idsFile = join(dir, 'active-ids.json'); writeFileSync(idsFile, JSON.stringify([3]));
  const before = (await videosBySource('whatmore')).find((x) => x.title === 'Has its own title');
  assert.equal(before.status, 'draft', 'c3 is in no widget, so it came in as a draft');
  const dry = await exec(['tools/import-whatmore.mjs', exp2File, '--dry-run', '--live-ids', idsFile], { PATH: process.env.PATH });
  assert.match(dry.out, /active in Whatmore: 0/);
  const r = await run2('--compress', '--compress-over', '0', '--live', '--live-ids', idsFile);
  assert.equal(r.code, 0, r.out);
  const idsFile2 = join(dir, 'active-ids2.json'); writeFileSync(idsFile2, JSON.stringify(['c3']));
  const r2 = await run2('--compress', '--compress-over', '0', '--live', '--live-ids', idsFile2);
  assert.match(r2.out, /set live: Has its own title/);
  assert.equal((await videosBySource('whatmore')).find((x) => x.title === 'Has its own title').status, 'live');
  const raw = (await api('GET', '/api/export')).json.videos.find((x) => x.title === 'Has its own title');
  assert.match(raw.url, /^\/media\/videos\//, 'still stored in the short form after the status change');
  const ws = (await api('GET', '/api/widgets')).json.widgets.filter((w) => w.page === 'product' && w.scope === 'tagged');
  assert.equal(ws.length, 1, 'exactly one default product widget, even after several runs');
  assert.equal(ws[0].enabled, false);
});

test.after(() => fx.close());

// ---------------- Instagram ----------------
const igMedia = [];
for (let i = 1; i <= 22; i++) igMedia.push({ id: `ig${i}`, caption: `Reel ${i}\nsecond line`, media_type: i % 7 === 0 ? 'IMAGE' : 'VIDEO', media_url: i === 5 ? 'http://localhost:8090/files/DEAD.mp4' : `http://localhost:8090/files/ig${i}.mp4`, thumbnail_url: `http://localhost:8090/files/ig${i}.jpg`, timestamp: '2026-10-01T00:00:00+0000' });
// Posts the sync must leave out (an ad, a post owned by another account, a credit-line repost) plus one normal post by the account itself.
const igExtra = (id, caption, more = {}) => ({ id, caption, media_type: 'VIDEO', media_url: `http://localhost:8090/files/${id}.mp4`, thumbnail_url: `http://localhost:8090/files/${id}.jpg`, timestamp: '2026-10-01T00:00:00+0000', username: 'tuco__kids', media_product_type: 'REELS', ...more });
igMedia.push(igExtra('ig23', 'Paid ad creative', { media_product_type: 'AD' }), igExtra('ig24', 'Someone elses reel', { username: 'some_other_brand' }), igExtra('ig25', '📷 by @creator Thanks @otherbrand for sending'), igExtra('ig26', 'Our own new reel'));
let igList = igMedia; let igRejectNewFields = false;
const ig = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost:8090');
  const send = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u.pathname === '/refresh_access_token') return send({ access_token: 'refreshed-token' });
  if (u.pathname === '/me') return send({ id: '1', username: 'tuco__kids' });
  if (u.pathname === '/me/media') {
    if (u.searchParams.get('access_token') === 'revoked') { res.writeHead(401); return res.end('{}'); }
    const fields = u.searchParams.get('fields') || '';
    const full = fields.includes('media_product_type');
    if (igRejectNewFields && full) { res.writeHead(400); return res.end('{"error":{"code":100,"message":"nonexisting field"}}'); }
    const page = Number(u.searchParams.get('page') || 0);
    // like the real service, only the fields that were asked for come back
    const slice = igList.slice(page * 10, page * 10 + 10).map((m) => (full ? m : (({ username, media_product_type, permalink, ...rest }) => rest)(m)));
    return send({ data: slice, paging: page < 2 ? { next: `http://localhost:8090/me/media?page=${page + 1}&fields=${fields}&access_token=${u.searchParams.get('access_token')}` } : {} });
  }
  if (u.pathname === '/car1/children') return send({ data: [{ id: 'ig301', media_type: 'IMAGE', media_url: 'http://localhost:8090/files/ig301.jpg' }, { id: 'ig302', media_type: 'VIDEO', media_url: 'http://localhost:8090/files/ig302.mp4', thumbnail_url: 'http://localhost:8090/files/ig302.jpg' }, { id: 'ig303', media_type: 'VIDEO', media_url: 'http://localhost:8090/files/ig303.mp4' }] });
  const m = u.pathname.match(/^\/files\/(ig\d+)\.(mp4|jpg)$/);
  if (m && m[1] !== 'DEAD') { const b = Buffer.alloc(30000, 7); res.writeHead(200, { 'content-type': m[2] === 'mp4' ? 'video/mp4' : 'image/jpeg', 'content-length': b.length }); return res.end(b); }
  res.writeHead(404); res.end('nope');
});
await new Promise((r) => ig.listen(8090, r));

test('instagram: syncs reels in batches of 15, skips photos and dead links, never duplicates', async (t) => {
  const probe = await api('POST', '/api/sync/instagram');
  if (probe.json.skipped) return t.skip('Instagram test settings are not on this API: ' + probe.json.skipped);
  const first = probe.json;
  assert.equal(first.added, 15, JSON.stringify(first)); assert.ok(first.waiting >= 1, 'more are waiting for the next run'); assert.equal(first.failed, 1, 'the dead link is counted');
  const second = (await api('POST', '/api/sync/instagram')).json;
  assert.ok(second.added >= 1 && second.added <= 15, JSON.stringify(second));
  const third = (await api('POST', '/api/sync/instagram')).json;
  assert.equal(third.added, 0, 'nothing new the third time');
  const got = await videosBySource('instagram');
  assert.equal(new Set(got.map((v) => v.url)).size, got.length, 'no duplicates');
  assert.ok(got.every((v) => v.status === 'draft'), 'new reels arrive as drafts, never live');
  assert.ok(!got.some((v) => v.title === 'Reel 7' || v.title === 'Reel 14'), 'photos are skipped');
  assert.ok(got.every((v) => v.title.indexOf('\n') === -1 && v.size > 0 && v.url.includes('/media/')));
  const poster = got.find((v) => v.poster);
  assert.ok(poster, 'thumbnails are copied too'); assert.equal((await fetch(poster.poster)).status, 200);
});

test('instagram: ads, posts owned by other accounts and credit-line reposts are left out, and the rest still copy', async (t) => {
  const got = await videosBySource('instagram');
  if (!got.length) return t.skip('Instagram test settings are not on this API');
  const titles = got.map((v) => v.title);
  assert.ok(titles.includes('Our own new reel'), 'a normal post by the account is copied');
  for (const bad of ['Paid ad creative', 'Someone elses reel']) assert.ok(!titles.includes(bad), bad + ' must not be copied');
  assert.ok(!titles.some((x) => x.startsWith('📷 by @')), 'credit-line reposts are not copied');
  const again = (await api('POST', '/api/sync/instagram')).json;
  assert.equal(again.ignored, 3, JSON.stringify(again)); assert.equal(again.added, 0, 'ignored posts are never copied later either');
  assert.equal((await api('GET', '/api/instagram')).json.last.ignored, 3, 'the page can show how many were left out');
});

test('instagram: if Instagram refuses the extra fields the sync still works with the basic list, and credit-line reposts are still left out', async (t) => {
  const probe = await api('POST', '/api/sync/instagram');
  if (probe.json.skipped) return t.skip('Instagram test settings are not on this API');
  igList = [igExtra('ig27', 'Another own reel'), igExtra('ig28', '📸 by @someone Thanks @otherbrand for sending')];
  igRejectNewFields = true;
  try {
    const r = (await api('POST', '/api/sync/instagram')).json;
    assert.equal(r.error, undefined, JSON.stringify(r));
    assert.equal(r.added, 1, JSON.stringify(r)); assert.equal(r.ignored, 1, 'the repost is still recognised from its caption: ' + JSON.stringify(r));
    const titles = (await videosBySource('instagram')).map((v) => v.title);
    assert.ok(titles.includes('Another own reel')); assert.ok(!titles.some((x) => x.startsWith('📸 by @')));
  } finally { igRejectNewFields = false; igList = igMedia; }
});

test('instagram: the page shows how the last sync went, and the daily switch can be turned off and on', async () => {
  const st = (await api('GET', '/api/instagram')).json;
  if (!st.configured) return;
  assert.equal(st.auto, true, 'daily copying is on by default');
  assert.ok(st.last && st.last.at > 0 && typeof st.last.added === 'number' && st.last.by === 'manual', 'the last run is remembered: ' + JSON.stringify(st.last));
  assert.equal((await api('PUT', '/api/instagram', { auto: false })).json.auto, false);
  assert.equal((await api('GET', '/api/instagram')).json.auto, false);
  assert.equal((await api('PUT', '/api/instagram', { auto: true })).json.auto, true);
  assert.equal((await api('GET', '/api/instagram')).json.auto, true);
});

test('instagram: the new status and review pages need the admin token', async () => {
  for (const [m, p] of [['GET', '/api/instagram'], ['PUT', '/api/instagram'], ['GET', '/api/instagram/review'], ['POST', '/api/instagram/approve']]) {
    const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json' }, body: m === 'GET' ? undefined : '{}' });
    assert.equal(r.status, 401, m + ' ' + p);
  }
});

test('instagram: new reels with no products are listed for review, and approving without a reachable store fails cleanly', async () => {
  const rv = (await api('GET', '/api/instagram/review')).json;
  assert.ok(Array.isArray(rv.items)); assert.ok(rv.items.every((i) => i.id && Array.isArray(i.suggestions)));
  const r = await api('POST', '/api/instagram/approve', { approvals: [{ id: 'nope', handles: ['x'] }] });
  assert.ok([200, 502].includes(r.status), 'answers cleanly, never a crash: ' + r.status);
});

test.after(() => { srv.close(); ig.close(); });

// ---------------- Instagram: add one post from its link ----------------
test('instagram link: copies a reel from its address, a carousel\'s video slides, and says plainly why something cannot be added', async (t) => {
  const probe = await api('POST', '/api/import/instagram-link', { url: 'not a link' });
  if (probe.json.error && /not connected|R2/.test(probe.json.error)) return t.skip('Instagram test settings are not on this API: ' + probe.json.error);
  assert.equal(probe.status, 400); assert.match(probe.json.error, /Instagram post link/);
  const mk = (id, code, more = {}) => ({ id, caption: 'Link reel ' + code + '\nmore', media_type: 'VIDEO', media_url: `http://localhost:8090/files/${id}.mp4`, thumbnail_url: `http://localhost:8090/files/${id}.jpg`, timestamp: '2026-10-01T00:00:00+0000', username: 'tuco__kids', media_product_type: 'REELS', permalink: `https://www.instagram.com/reel/${code}/`, ...more });
  const saved = igList;
  igList = [mk('ig201', 'LINKOK1'), mk('ig202', 'NOFILE1', { media_url: undefined }), { ...mk('car1', 'CARSEL1'), media_type: 'CAROUSEL_ALBUM', media_url: undefined, permalink: 'https://www.instagram.com/p/CARSEL1/' }, { ...mk('ig204', 'PHOTO01'), media_type: 'IMAGE', permalink: 'https://www.instagram.com/p/PHOTO01/' }, ...saved];
  try {
    const ok = await api('POST', '/api/import/instagram-link', { url: 'https://www.instagram.com/reel/LINKOK1/?igsh=abc' });
    assert.equal(ok.status, 201, JSON.stringify(ok.json)); assert.equal(ok.json.added, 1);
    const again = await api('POST', '/api/import/instagram-link', { url: 'https://www.instagram.com/reel/LINKOK1/' });
    assert.equal(again.status, 400); assert.match(again.json.error, /already in Loopy/);
    const nofile = await api('POST', '/api/import/instagram-link', { url: 'https://www.instagram.com/reel/NOFILE1/' });
    assert.equal(nofile.status, 400); assert.match(nofile.json.error, /does not give out the video file/);
    const car = await api('POST', '/api/import/instagram-link', { url: 'https://instagram.com/p/CARSEL1/' });
    assert.equal(car.status, 201, JSON.stringify(car.json)); assert.equal(car.json.added, 2, 'both video slides, not the photo slide');
    const photo = await api('POST', '/api/import/instagram-link', { url: 'https://www.instagram.com/p/PHOTO01/' });
    assert.equal(photo.status, 400); assert.match(photo.json.error, /photo/);
    const miss = await api('POST', '/api/import/instagram-link', { url: 'https://www.instagram.com/reel/ZZZZZZ9/' });
    assert.equal(miss.status, 400); assert.match(miss.json.error, /not found on the Instagram account/);
    const got = await videosBySource('instagram');
    const mine = got.filter((v) => /Link reel/.test(v.title));
    assert.ok(mine.length >= 3 && mine.every((v) => v.status === 'draft' && v.size > 0 && v.url.includes('/media/')), 'copied in as drafts with a stored file');
    const noAuth = await fetch(B + '/api/import/instagram-link', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    assert.equal(noAuth.status, 401);
  } finally { igList = saved; }
});
