// Spotlight order attribution: the cart gets loopy_source / loopy_widget attributes (once per visit, keeping the cart's other attributes).
// A made-up cart is used, so no real store is involved. Needs Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import { CHROME, haveChrome, startPageServer, seedVideos, api, B, PORT } from './lib-browser.mjs';

let browser, srv, ids;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
test.before(async () => {
  if (!haveChrome) return;
  srv = await startPageServer(); ids = await seedVideos(1);
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
});
test.after(async () => { if (browser) await browser.close(); if (srv) srv.close(); });
const CORS = { 'access-control-allow-origin': '*' };
const PROD = { handle: 'mock-big', title: 'Big one', price: '₹1,299', from: false, compare: '', off: 0, image: '', soldOut: false, variantId: 21, live: true, variants: [] };

async function open(type, { updateFails = false } = {}) {
  const w = await api('POST', '/api/widgets', { name: 'QA attrib ' + Math.random().toString(36).slice(2, 7), type, page: 'home', scope: 'custom', enabled: true, videoIds: [ids[0]], heading: 'Shop' });
  const cfg = await (await fetch(`${B}/api/public/config?widget=${w.json.id}`)).json();
  cfg.videos[0].products = [PROD];
  const page = await browser.newPage(); const log = { add: 0, update: [], cartReads: 0 };
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: false });
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.includes('/api/public/config')) return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(cfg) });
    if (u.includes('/cart/add.js')) { log.add++; return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' }); }
    if (u.includes('/cart/update.js')) { log.update.push(JSON.parse(r.postData() || '{}')); return r.respond({ status: updateFails ? 500 : 200, contentType: 'application/json', headers: CORS, body: '{}' }); }
    if (u.endsWith('/cart.js')) { log.cartReads++; return r.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ attributes: { gift_note: 'hi' } }) }); }
    r.continue();
  });
  await page.goto(`http://localhost:${PORT}/page?w=${w.json.id}&attrs=%7B%7D`, { waitUntil: 'load' });
  await page.waitForFunction(() => { const h = document.querySelector('[data-tuco-video]'); return h && h.shadowRoot && h.shadowRoot.querySelector('.tile'); }, { timeout: 10000 });
  await sleep(300);
  return { page, log };
}
const player = (page, fn) => page.evaluate((src) => { const h = [...document.body.children].find((e) => e.shadowRoot && e.shadowRoot.querySelector('.reel')); return new Function('root', 'return (' + src + ')(root)')(h.shadowRoot); }, fn.toString());
const openPlayer = async (page) => { await page.evaluate(() => document.querySelector('[data-tuco-video]').shadowRoot.querySelector('.tile').click()); await sleep(500); };

test('attribution: spotlight add to cart marks the cart once, keeping the other attributes', { skip: !haveChrome && 'Chrome is not installed' }, async () => {
  const { page, log } = await open('spotlight');
  try {
    await openPlayer(page);
    await player(page, (root) => root.querySelector('.atc').click()); await sleep(900);
    assert.equal(log.add, 1);
    assert.equal(log.update.length, 1, 'one cart update');
    const a = log.update[0].attributes;
    assert.equal(a.loopy_source, 'spotlight'); assert.match(a.loopy_widget, /^wgt_/); assert.equal(a.gift_note, 'hi', 'existing attribute kept');
    await player(page, (root) => { const b = root.querySelector('.atc'); b.disabled = false; b.click(); }); await sleep(900);
    assert.equal(log.add, 2); assert.equal(log.update.length, 1, 'not marked again in the same visit');
  } finally { await page.close(); }
});

test('attribution: spotlight click through to the product marks the cart first, then goes to the product page', { skip: !haveChrome && 'Chrome is not installed' }, async () => {
  const { page, log } = await open('spotlight');
  try {
    await openPlayer(page);
    await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 8000 }).catch(() => null), player(page, (root) => root.querySelector('.p a').click())]);
    assert.match(page.url(), /\/products\/mock-big/, 'went on to the product page');
    assert.equal(log.update.length, 1); assert.equal(log.update[0].attributes.loopy_source, 'spotlight');
  } finally { await page.close(); }
});

test('attribution: a failing cart update never blocks the shopper', { skip: !haveChrome && 'Chrome is not installed' }, async () => {
  const { page, log } = await open('spotlight', { updateFails: true });
  try {
    await openPlayer(page);
    await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 8000 }).catch(() => null), player(page, (root) => root.querySelector('.p a').click())]);
    assert.match(page.url(), /\/products\/mock-big/); assert.ok(log.update.length >= 1);
  } finally { await page.close(); }
});

test('attribution: carousels do not mark the cart', { skip: !haveChrome && 'Chrome is not installed' }, async () => {
  const { page, log } = await open('carousel');
  try {
    await openPlayer(page);
    await player(page, (root) => root.querySelector('.atc').click()); await sleep(900);
    assert.equal(log.add, 1); assert.equal(log.update.length, 0); assert.equal(log.cartReads, 0);
  } finally { await page.close(); }
});
