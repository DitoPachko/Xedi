/**
 * Plans for photographers. Clients never pay.
 *
 * Payment is manual for now: a photographer pays by bank transfer and an
 * admin sets their plan and an end date. Nothing renews by itself. When the
 * date passes the profile behaves as Free again: nothing is deleted, the
 * photos and packages over the Free limits are just not shown, and they come
 * back as soon as the plan is renewed.
 *
 * The database (supabase/schema.sql) enforces the same limits, so a
 * photographer can't upload past them or change their own plan.
 */

// albums: how many albums a photographer can make. Max has no practical limit
// (the database caps it at 100). first: shown first in the feed and the list.
// stats: the daily statistics in Studio. requests: clients can send a request from the profile.
export const PLANS = {
  free: { id: 'free', works: 50, packages: 2, albums: 2, seats: 1, price: { month: 0, year: 0 } },
  pro: { id: 'pro', works: 500, packages: 4, albums: 10, seats: 1, stats: true, requests: true, price: { month: 19, year: 190 } },
  max: { id: 'max', works: 1500, packages: 4, albums: 100, seats: 1, stats: true, requests: true, first: true, badge: true, price: { month: 49, year: 490 } },
  studio: { id: 'studio', works: 500, packages: 4, albums: 10, seats: 3, stats: true, requests: true, price: { month: 49, year: 490 } },
};
export const PLAN_IDS = Object.keys(PLANS);

/** The first 50 individual photographers can take their first month of Pro at half price (9 ₾). */
export const INTRO = { plan: 'pro', price: 9, slots: 50 };

/** Days before the end date when Studio starts reminding. */
export const REMIND_DAYS = 7;

const DAY = 86400000;
/** Today as YYYY-MM-DD in local time; plan end dates are whole days, inclusive. */
export const today = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
/** A YYYY-MM-DD date moved by whole months (clamped to the month's last day) or days. */
export function addTime(from, { months = 0, days = 0 }) {
  const [y, m, d] = from.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return new Date(target.getTime() + days * DAY).toISOString().slice(0, 10);
}
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

/**
 * Where a profile's plan stands today.
 * id: the plan in force ('free' once a paid plan has ended).
 * paid: the plan that was bought, even if it has ended.
 */
export function planOf(p, now = today()) {
  const paid = PLANS[p?.plan] && p.plan !== 'free' ? p.plan : null;
  const until = paid ? p.plan_until ?? null : null;
  const active = !!(paid && until && until >= now);
  return {
    id: active ? paid : 'free',
    paid,
    until,
    active,
    ended: !!(paid && until && until < now),
    daysLeft: active ? daysBetween(now, until) : null,
    endingSoon: active && daysBetween(now, until) <= REMIND_DAYS,
    intro: !!p?.intro_offer,
  };
}

export const limitsOf = p => PLANS[planOf(p).id];

/** Days back from today as YYYY-MM-DD, oldest first: the statistics window. */
export const lastDays = (n, now = today()) => Array.from({ length: n }, (_, i) => addTime(now, { days: i - n + 1 }));
