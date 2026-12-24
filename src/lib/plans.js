/**
 * Plans for photographers. Clients never pay.
 *
 * Payment is manual for now: a photographer pays by bank transfer and an
 * admin sets their plan and an end date. Paid plans renew automatically until cancelled in the studio. 
 * date passes the profile behaves as Free again: nothing is deleted, the
 * photos and packages over the Free limits are just not shown, and they come
 * back as soon as the plan is renewed.
 *
 * The database (supabase/schema.sql) enforces the same limits, so a
 * photographer can't upload past them or change their own plan.
 */

// works / packages / albums: the limits (the database caps "unlimited" albums and
// packages at 100 and 20). rank: order in the list and the feed (higher first).
// calendar: free-days calendar on the profile. stats: 'basic' (30-day totals) or
// 'full' (plus daily chart). requests: clients can send a request from the profile.
// badge: a mark next to the name. spotlight: in the home page's "In focus" rotation.
// Free is never sold: it is what a photographer has before paying, shown in Studio only.
export const PLANS = {
  free: { id: 'free', rank: 0, works: 15, packages: 1, albums: 1, seats: 1, price: { month: 0, year: 0 } },
  standard: { id: 'standard', rank: 1, works: 50, packages: 3, albums: 5, seats: 1, calendar: true, stats: 'basic', price: { month: 10, year: 100 } },
  pro: { id: 'pro', rank: 2, works: 1000, packages: 6, albums: 30, seats: 1, calendar: true, stats: 'full', requests: true, badge: true, custom: true, price: { month: 20, year: 200 }, was: { month: 39, year: 390 } },
  max: { id: 'max', rank: 3, works: 10000, packages: 20, albums: 100, seats: 1, calendar: true, stats: 'full', requests: true, badge: true, custom: true, first: true, spotlight: true, price: { month: 149, year: 1490 } },
  studio: { id: 'studio', rank: 2, works: 1000, packages: 6, albums: 30, seats: 3, calendar: true, stats: 'full', requests: true, badge: true, custom: true, price: { month: 99, year: 990 } },
};
export const PLAN_IDS = Object.keys(PLANS);
/** The plans on the Pricing page, cheapest first. */
export const SOLD = ['standard', 'pro', 'max'];
/** Max places per genre: "first place" only means something when few have it. */
export const MAX_SEATS = 3;
/** Higher plans first: for sorting photographers. */
export const rankOf = plan => PLANS[plan]?.rank ?? 0;
/** The free-days calendar shows on a page from Standard up (sample pages always). */
export const hasCalendar = c => !c.fromDb || !!PLANS[c.plan]?.calendar;

/** The first 50 individual photographers can take their first month of Pro for the price of Standard (10 ₾). */
export const INTRO = { plan: 'pro', price: 10, slots: 50 };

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

// custom: a chosen address (photohub.ge/name) and the image share card, from Pro up.
// Everyone else gets a name-k4x7 address at sign-up (src/lib/username.js).
/** Can this profile pick its own address? */
export const hasCustomLink = p => !!p?.is_admin || !!PLANS[planOf(p).id]?.custom;
/** Does this photographer's share sheet make the image card? (sample pages always) */
export const hasShareCard = c => !c?.fromDb || !!PLANS[c.plan]?.custom;

/** Days back from today as YYYY-MM-DD, oldest first: the statistics window. */
export const lastDays = (n, now = today()) => Array.from({ length: n }, (_, i) => addTime(now, { days: i - n + 1 }));
