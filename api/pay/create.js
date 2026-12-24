// POST /api/pay/create { id } — the photographer's browser, after pay_create() in the
// database. Makes the BOG order for that payment and answers with BOG's page.
import { UUID, configured, createOrder, db, health, readBody, saveCard, warm } from '../_bog.js';

export default async function handler(req, res) {
  // Opening this address in a browser shows a self-check: which settings are there, and
  // whether BOG and the database accept them. Values are never shown.
  if (req.method === 'GET') return res.status(200).json(await health());
  // The pricing page knocks once when it opens, so the server and the bank's key are ready by the click.
  if (req.method === 'HEAD') { if (configured()) await warm().catch(() => {}); return res.status(204).end(); }
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured()) return res.status(503).json({ error: 'payments_off' });
  const { id, save = true } = readBody(req);
  if (!UUID.test(String(id ?? ''))) return res.status(400).json({ error: 'bad_id' });
  try {
    const pay = await db('pay_get', { p_id: id });
    // Only a fresh, untouched payment: an hour is plenty to reach the bank's page.
    if (!pay || pay.status !== 'created' || pay.bog_order_id || Date.now() - Date.parse(pay.created_at) > 3600_000) {
      return res.status(409).json({ error: 'pay_state' });
    }
    const order = await createOrder(pay);
    // Keep the card for automatic renewals (not for the 10 ₾ first month: the bank would
    // repeat that amount, and not when the photographer chose to pay without it, e.g. after
    // a card refused that). If this fails, the payment still goes ahead, renewal is by hand.
    const keep = save !== false && !pay.intro
      ? saveCard(order.orderId).then(ok => ok && db('pay_saved', { p_id: id })).catch(e => console.error('pay/create save card', e.message))
      : null;
    await Promise.all([db('pay_attach', { p_id: id, p_order: order.orderId }), keep]);
    return res.status(200).json({ url: order.url });
  } catch (e) {
    console.error('pay/create', e.message);
    return res.status(502).json({ error: 'bank', step: e.message.slice(0, 160) });
  }
}
