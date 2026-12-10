// Nector loyalty points for orders that contain a product added from a Spotlight video.
// Runs from the Shopify order webhook, so points are only given for real orders (never from the browser).
// Needs three values on the Worker: NECTOR_API_KEY (secret), NECTOR_WORKSPACE_ID and NECTOR_TRIGGER_ID.
// If any is missing nothing happens. Nector's own rule decides how many points and how often (e.g. 50 points, once a year).

const WID = /^wgt_[a-z0-9]+$/;

export function nectorOn(env) {
  return !!(env.NECTOR_API_KEY && env.NECTOR_WORKSPACE_ID && env.NECTOR_TRIGGER_ID);
}

async function record(env, orderId, customerId, status, detail) {
  await env.DB.prepare('INSERT OR REPLACE INTO nector_rewards (order_id,customer_id,status,detail,at) VALUES (?,?,?,?,?)')
    .bind(String(orderId), String(customerId || ''), status, String(detail || '').slice(0, 300), Date.now()).run();
}

// Returns a short word for what happened: off | none | already | guest | ok | failed
export async function rewardSpotlightOrder(env, order) {
  if (!nectorOn(env)) return 'off';
  const wids = [...new Set((order.line_items || []).map((li) => (li.properties || []).find((x) => x.name === '_tuco_widget')?.value).filter((v) => typeof v === 'string' && WID.test(v)))];
  if (!wids.length) return 'none';
  const sp = await env.DB.prepare(`SELECT id FROM widgets WHERE type='spotlight' AND id IN (${wids.map(() => '?').join(',')}) LIMIT 1`).bind(...wids).first();
  if (!sp) return 'none';

  await env.DB.prepare('CREATE TABLE IF NOT EXISTS nector_rewards (order_id TEXT PRIMARY KEY, customer_id TEXT, status TEXT, detail TEXT, at INTEGER)').run();
  const prev = await env.DB.prepare('SELECT status FROM nector_rewards WHERE order_id=?').bind(String(order.id)).first();
  if (prev && (prev.status === 'ok' || prev.status === 'guest')) return 'already';

  const cid = order.customer && order.customer.id ? String(order.customer.id) : '';
  // Nector needs a customer id of at least 8 characters; guest checkouts have none, so they are skipped.
  if (cid.length < 8) { await record(env, order.id, cid, 'guest', 'No signed-in customer on this order'); return 'guest'; }

  const base = String(env.NECTOR_URL || 'https://platform.nector.io').replace(/\/+$/, '');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(base + '/api/v2/merchant/activities', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-apikey': env.NECTOR_API_KEY, 'x-workspaceid': env.NECTOR_WORKSPACE_ID, 'x-source': 'web' },
      body: JSON.stringify({ trigger_id: env.NECTOR_TRIGGER_ID, customer_id: cid }),
      signal: ctl.signal,
    });
    const text = await r.text();
    if (r.ok) { await record(env, order.id, cid, 'ok', text); return 'ok'; }
    await record(env, order.id, cid, 'failed', 'HTTP ' + r.status + ' ' + text);
    return 'failed';
  } catch (e) {
    await record(env, order.id, cid, 'failed', String((e && e.message) || e));
    return 'failed';
  } finally { clearTimeout(timer); }
}
