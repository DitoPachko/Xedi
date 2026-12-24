// POST /api/pay/renew — once a day, from the database (pg_cron, private.renew_tick),
// never by visitors. Charges the kept cards of the plans that end today or tomorrow;
// each result comes back through /api/pay/callback like any other payment.
import { timingSafeEqual } from 'node:crypto';
import { charge, configured, db, sync } from '../_bog.js';

const sameSecret = (a, b) => {
  const x = Buffer.from(String(a ?? '')); const y = Buffer.from(String(b ?? ''));
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured()) return res.status(503).end();
  if (!sameSecret(req.headers['x-notify-secret'], process.env.NOTIFY_SECRET)) return res.status(403).end();
  let due;
  try { due = await db('pay_due', {}); } catch (e) { console.error('pay/renew due', e.message); return res.status(500).end(); }
  let started = 0; let failed = 0;
  for (const d of Array.isArray(due) ? due : []) {
    try {
      const orderId = await charge(d);
      await db('pay_attach', { p_id: d.id, p_order: orderId }).catch(() => db('pay_attach', { p_id: d.id, p_order: orderId }));
      started += 1;
      // Often settled at once: record it now rather than wait for the callback.
      await sync(orderId).catch(() => {});
    } catch (e) {
      failed += 1;
      console.error('pay/renew', d.id, e.message);
      // Refused before an order existed (e.g. an expired card): count it as a failed try.
      if (/bog subscribe/.test(e.message)) await db('pay_fail', { p_id: d.id }).catch(() => {});
    }
  }
  return res.status(200).json({ due: Array.isArray(due) ? due.length : 0, started, failed });
}
