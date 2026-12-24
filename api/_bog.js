import { randomUUID } from 'node:crypto';
// Shared by api/pay/*: BOG Payments API and our database's payment functions.
// Vercel settings: BOG_CLIENT_ID, BOG_CLIENT_SECRET, NOTIFY_SECRET (shared with
// the database), plus the Supabase URL and anon key the site already uses.
const SB_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const SB_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
export const SITE = (process.env.VITE_SITE_URL || 'https://www.photohub.ge').replace(/\/+$/, '');
const BOG_AUTH = 'https://oauth2.bog.ge/auth/realms/bog/protocol/openid-connect/token';
const BOG_API = 'https://api.bog.ge/payments/v1';

/** Which settings are present (never their values) and whether BOG accepts our keys. */
export async function health() {
  const has = {
    supabase: !!(SB_URL && SB_KEY),
    BOG_CLIENT_ID: !!process.env.BOG_CLIENT_ID,
    BOG_CLIENT_SECRET: !!process.env.BOG_CLIENT_SECRET,
    NOTIFY_SECRET: !!process.env.NOTIFY_SECRET,
  };
  let bank = 'skipped';
  if (has.BOG_CLIENT_ID && has.BOG_CLIENT_SECRET) {
    cached = null;
    try { await token(); bank = 'ok'; } catch (e) { bank = e.message; }
  }
  let database = 'skipped';
  if (has.supabase && has.NOTIFY_SECRET) {
    try { await db('pay_get', { p_id: '00000000-0000-0000-0000-000000000000' }); database = 'ok'; } catch (e) { database = /forbidden/.test(e.message) ? 'NOTIFY_SECRET does not match the database' : e.message.slice(0, 160); }
  }
  return { ...has, bank, database };
}

export const configured = () => !!(SB_URL && SB_KEY && process.env.BOG_CLIENT_ID && process.env.BOG_CLIENT_SECRET && process.env.NOTIFY_SECRET);

/** Call one of the database's pay_* functions with the server secret. */
export async function db(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: process.env.NOTIFY_SECRET, ...args }),
  });
  const text = await r.text();
  if (!r.ok) throw Object.assign(new Error(`db ${fn}: ${text.slice(0, 200)}`), { status: r.status });
  return text ? JSON.parse(text) : null;
}

let cached = null;
/** Fetch the bank's key ahead of time (kept for a few minutes). */
export const warm = () => token();
async function token() {
  if (cached && cached.until > Date.now() + 30_000) return cached.value;
  const basic = Buffer.from(`${process.env.BOG_CLIENT_ID}:${process.env.BOG_CLIENT_SECRET}`).toString('base64');
  const r = await fetch(BOG_AUTH, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error(`bog auth ${r.status}`);
  const j = await r.json();
  cached = { value: j.access_token, until: Date.now() + (Number(j.expires_in) || 300) * 1000 };
  return cached.value;
}

const NAMES = { standard: 'ეკონომი', pro: 'Pro', max: 'Max', studio: 'Studio' };
const PERIODS = { month: '1 თვე', year: '1 წელი' };

/** Create the BOG order for one of our payments; returns BOG's payment page address. */
export async function createOrder(pay) {
  const amount = Number(pay.amount);
  const description = `photohub.ge ${NAMES[pay.plan] ?? pay.plan}, ${PERIODS[pay.period] ?? pay.period}${pay.intro ? ' (პირველი თვე)' : ''}`;
  const back = fail => `${SITE}/studio?pay=${pay.id}${fail ? '&fail=1' : ''}`;
  const r = await fetch(`${BOG_API}/ecommerce/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await token()}`,
      'Content-Type': 'application/json',
      'Accept-Language': 'ka',
      'Idempotency-Key': pay.id,
    },
    body: JSON.stringify({
      callback_url: `${SITE}/api/pay/callback`,
      external_order_id: pay.id,
      purchase_units: {
        currency: 'GEL',
        total_amount: amount,
        basket: [{ product_id: `${pay.plan}-${pay.period}`, description, quantity: 1, unit_price: amount }],
      },
      redirect_urls: { success: back(false), fail: back(true) },
      ttl: 30,
    }),
  });
  if (!r.ok) throw new Error(`bog order ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const url = j?._links?.redirect?.href;
  if (!j?.id || !url) throw new Error('bog order: no id or redirect');
  return { orderId: String(j.id), url };
}

/**
 * Ask BOG to keep the card of this order for automatic charges (before the photographer
 * reaches the payment page). True when BOG agreed; false never stops the payment.
 */
export async function saveCard(orderId) {
  const r = await fetch(`${BOG_API}/orders/${encodeURIComponent(orderId)}/subscriptions`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await token()}`, 'Idempotency-Key': randomUUID() },
  });
  if (!r.ok) console.error('bog save card', r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

/**
 * Charge a kept card again, without the photographer. BOG takes the amount, plan and
 * period from the order the card was kept on (parent_order). Returns the new order's id.
 */
export async function charge({ id, parent_order }) {
  const r = await fetch(`${BOG_API}/ecommerce/orders/${encodeURIComponent(parent_order)}/subscribe`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', 'Idempotency-Key': id },
    body: JSON.stringify({ callback_url: `${SITE}/api/pay/callback`, external_order_id: id }),
  });
  if (!r.ok) throw new Error(`bog subscribe ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  if (!j?.id) throw new Error('bog subscribe: no id');
  return String(j.id);
}

/** BOG's own record of an order: never trust what a callback says without asking. */
export async function receipt(orderId) {
  const r = await fetch(`${BOG_API}/receipt/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${await token()}`, 'Accept-Language': 'ka' },
  });
  if (!r.ok) throw new Error(`bog receipt ${r.status}`);
  return r.json();
}

/** The bank's own words for a refused payment (its code and text; never card numbers). */
export async function refusal(orderId) {
  const d = (await receipt(orderId))?.payment_detail ?? {};
  const text = [d.code, d.code_description].filter(Boolean).join(' · ');
  return text ? text.slice(0, 160) : null;
}

const STATUS = { completed: 'completed', rejected: 'rejected', refunded: 'refunded', refunded_partially: 'refunded' };

/** Ask BOG how an order stands and write the outcome to our database. */
export async function sync(orderId) {
  const rec = await receipt(orderId);
  const status = STATUS[rec?.order_status?.key];
  const id = rec?.external_order_id;
  if (!id) throw new Error('bog receipt: no external_order_id');
  if (!status) return { status: 'pending', id };
  // Why the bank said no (its own code and words; never card numbers), to read in the Vercel logs.
  if (status === 'rejected') {
    const d = rec.payment_detail ?? {};
    console.warn('bog rejected', JSON.stringify({ order: String(orderId), code: d.code, reason: d.code_description, method: d.transfer_method?.key, card: d.card_type, saved: rec.actions?.length ?? undefined }));
  }
  const units = rec.purchase_units ?? {};
  const amount = Number(units.transfer_amount ?? units.request_amount ?? 0);
  if (units.currency_code && units.currency_code !== 'GEL') throw new Error('bog receipt: currency');
  const out = await db('pay_complete', { p_id: id, p_order: String(orderId), p_status: status, p_amount: amount });
  return { ...out, id };
}

export const readBody = req => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {}));
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
