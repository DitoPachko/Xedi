// POST /api/pay/check { id } — the photographer is back from the bank's page.
// If BOG's callback hasn't arrived yet, ask BOG now, so the plan turns on at once.
import { UUID, configured, db, readBody, sync } from '../_bog.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured()) return res.status(503).json({ error: 'payments_off' });
  const { id } = readBody(req);
  if (!UUID.test(String(id ?? ''))) return res.status(400).json({ error: 'bad_id' });
  try {
    const pay = await db('pay_get', { p_id: id });
    if (!pay) return res.status(404).json({ error: 'not_found' });
    if (pay.status !== 'created' || !pay.bog_order_id) return res.status(200).json({ status: pay.status });
    const out = await sync(pay.bog_order_id);
    return res.status(200).json({ status: out.status });
  } catch (e) {
    console.error('pay/check', e.message);
    return res.status(502).json({ error: 'bank' });
  }
}
