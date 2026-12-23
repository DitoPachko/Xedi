// POST /api/pay/callback — BOG tells us an order changed. We don't take its word:
// sync() asks BOG for the order again with our own key, then updates the database.
import { configured, readBody, sync } from '../_bog.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured()) return res.status(503).end();
  let body;
  try { body = readBody(req); } catch { return res.status(400).end(); }
  const orderId = body?.body?.order_id ?? body?.order_id;
  if (!orderId || !/^[\w-]{1,80}$/.test(String(orderId))) return res.status(400).end();
  try {
    await sync(String(orderId));
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('pay/callback', e.message);
    return res.status(500).end();                  // BOG tries again later
  }
}
