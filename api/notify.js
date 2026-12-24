// POST /api/notify — called by the database (see "email alerts" in supabase/schema.sql),
// never by visitors. Checks the shared secret, then sends one email through Resend.
//
// Vercel settings: RESEND_API_KEY, NOTIFY_SECRET; optional NOTIFY_FROM
// (default "photohub.ge <hello@photohub.ge>") and VITE_SITE_URL.
import { timingSafeEqual } from 'node:crypto';

const SITE = (process.env.VITE_SITE_URL || 'https://www.photohub.ge').replace(/\/+$/, '');
const FROM = process.env.NOTIFY_FROM || 'photohub.ge <hello@photohub.ge>';

const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const sameSecret = (a, b) => {
  const x = Buffer.from(String(a ?? '')); const y = Buffer.from(String(b ?? ''));
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
};
const day = iso => {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  const months = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
  return months[m - 1] ? `${d} ${months[m - 1]} ${y}` : '';
};

const PLAN = { standard: 'ეკონომი', pro: 'Pro', max: 'Max', studio: 'Studio' };
const PERIOD = { month: '1 თვე', year: '1 წელი' };
/** What Pro and Max switch on, as the pricing page says it. */
const PERKS = {
  pro: ['1 000 ფოტო', '30 ალბომი', '6 პაკეტი', 'მოთხოვნის ფორმა', 'დეტალური სტატისტიკა', 'საკუთარი ბმული', 'გაზიარების ბარათები', 'მაღალი ადგილი სიაში', 'Pro ნიშანი'],
  max: ['10 000 ფოტო', 'ულიმიტო ალბომი', 'ულიმიტო პაკეტი', 'მოთხოვნის ფორმა', 'დეტალური სტატისტიკა', 'საკუთარი ბმული', 'გაზიარების ბარათები', 'პირველი ადგილი სიაში და ფიდში', 'მთავარ გვერდზე ჩვენება', 'Max ნიშანი'],
};

/** Subject, a few lines of text, and one button: [subject, rows, button label, button link, reply-to]. */
export function compose(b) {
  const who = b.photographer || '';
  switch (b.kind) {
    case 'request': {
      const email = /@/.test(b.contact || '') ? b.contact.trim() : undefined;
      return {
        subject: `ახალი მოთხოვნა: ${b.client}`,
        title: `${who ? `${who}, ` : ''}ახალი მოთხოვნა გაქვს`,
        rows: [['სახელი', b.client], ['კონტაქტი', b.contact], ['თარიღი', day(b.date)], ['პაკეტი', b.package], ['შეტყობინება', b.message]],
        button: ['მოთხოვნების ნახვა', `${SITE}/studio`],
        foot: 'უპასუხე რაც შეიძლება მალე: კლიენტები, როგორც წესი, რამდენიმე ფოტოგრაფს წერენ ერთდროულად.',
        replyTo: email,
      };
    }
    case 'review':
      return {
        subject: `ახალი შეფასება: ${who}`,
        title: 'ახალი შეფასება ელოდება შემოწმებას',
        rows: [['ფოტოგრაფი', who], ['ვინ', b.client], ['შეფასება', '★'.repeat(Number(b.rating) || 0)], ['ტექსტი', b.message]],
        button: ['ადმინში გახსნა', `${SITE}/admin`],
      };
    case 'profile':
      return {
        subject: `ახალი პროფილი: ${who}`,
        title: 'საიტზე ახალი პროფილია',
        rows: [['ფოტოგრაფი', who], ['მისამართი', b.slug ? `photohub.ge/${b.slug}` : '']],
        button: ['ადმინში გახსნა', `${SITE}/admin`],
      };
    case 'approved':
      return {
        subject: 'შენი პროფილი გამოქვეყნდა',
        title: `${who ? `${who}, ` : ''}შენი პროფილი უკვე ჩანს საიტზე`,
        rows: [['მისამართი', b.slug ? `photohub.ge/${b.slug}` : '']],
        button: ['პროფილის ნახვა', b.slug ? `${SITE}/${b.slug}` : SITE],
        foot: 'გაუზიარე ბმული Instagram-ზე, ასე ყველაზე სწრაფად გიპოვიან კლიენტები.',
      };
    case 'rejected':
      return {
        subject: 'პროფილს ცოტა რამ აკლია',
        title: `${who ? `${who}, ` : ''}პროფილი ჯერ ვერ გამოქვეყნდა`,
        rows: [['შენიშვნა', b.message || 'გადახედე პროფილს და ფოტოებს, შემდეგ ხელახლა გაგზავნე.']],
        button: ['პროფილის გასწორება', `${SITE}/studio`],
      };
    case 'paid': {
      const name = PLAN[b.plan] ?? b.plan;
      const rows = [['გეგმა', `${name} · ${PERIOD[b.period] ?? ''}`], ['თანხა', b.amount ? `${Number(b.amount)} ₾` : ''], ['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : '']];
      if (b.auto) {
        return {
          subject: `${name} განახლდა`,
          title: `${who ? `${who}, ` : ''}შენი ${name} განახლდა`,
          rows,
          button: ['კაბინეტში გადასვლა', `${SITE}/studio`],
          foot: 'თანხა ჩამოიჭრა შენახული ბარათიდან. გამოწერის გაუქმება შეგიძლია კაბინეტში, გადახდების ბლოკში.',
        };
      }
      const perks = PERKS[b.plan];
      return {
        subject: perks ? `გილოცავ, ახლა გაქვს ${name}!` : `გადახდა მიღებულია: ${name}`,
        title: perks ? `${who ? `${who}, ` : ''}გილოცავ! ახლა გაქვს ${name}` : `${who ? `${who}, ` : ''}მადლობა! ${name} ჩართულია`,
        rows: perks ? [...rows, ['რა ჩაირთო', perks.map(x => `✓ ${x}`).join('\n')]] : rows,
        button: ['კაბინეტში გადასვლა', `${SITE}/studio`],
        foot: 'გეგმის მართვა და გამოწერის გაუქმება შეგიძლია კაბინეტში, გადახდების ბლოკში.',
      };
    }
    case 'plan_ending': {
      const left = Number(b.days);
      const when = left <= 0 ? 'დღეს' : left === 1 ? 'ხვალ' : `${left} დღეში`;
      return {
        subject: `${PLAN[b.plan] ?? b.plan} მთავრდება ${when}`,
        title: `${who ? `${who}, ` : ''}შენი ${PLAN[b.plan] ?? b.plan} ${when} მთავრდება`,
        rows: [['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : ''], ['პროფილი', b.slug ? `photohub.ge/${b.slug}` : '']],
        button: ['გაგრძელება', `${SITE}/pricing`],
        foot: 'თუ არ გააგრძელებ, გვერდი დარჩება, მაგრამ უფასო გეგმის ლიმიტზე მეტი ფოტო დროებით დაიმალება. გაგრძელებისას ყველაფერი დაბრუნდება.',
      };
    }
    case 'renew_soon':
      return {
        subject: `${PLAN[b.plan] ?? b.plan} ავტომატურად განახლდება 3 დღეში`,
        title: `${who ? `${who}, ` : ''}შენი ${PLAN[b.plan] ?? b.plan} ავტომატურად განახლდება`,
        rows: [['თანხა', b.amount ? `${Number(b.amount)} ₾` : ''], ['ჩამოჭრის დღე', day(b.date)], ['გეგმა', `${PLAN[b.plan] ?? b.plan} · ${PERIOD[b.period] ?? ''}`]],
        button: ['კაბინეტში გადასვლა', `${SITE}/studio`],
        foot: 'თანხა ჩამოიჭრება იმავე ბარათიდან. თუ არ გინდა გაგრძელება, გამოწერა გააუქმე კაბინეტში ჩამოჭრამდე: გეგმა ბოლო დღემდე იმუშავებს.',
      };
    case 'renew_retry':
      return {
        subject: `${PLAN[b.plan] ?? b.plan}: გადახდა ვერ მოხერხდა`,
        title: `${who ? `${who}, ` : ''}გეგმის განახლებისას გადახდა ვერ მოხერხდა`,
        rows: [['გეგმა', `${PLAN[b.plan] ?? b.plan} · ${PERIOD[b.period] ?? ''}`], ['თანხა', b.amount ? `${Number(b.amount)} ₾` : ''], ['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : '']],
        button: ['ახლავე გადახდა', `${SITE}/pricing`],
        foot: 'ბარათიდან თანხა ვერ ჩამოიჭრა: შესაძლოა ანგარიშზე საკმარისი თანხა არ იყო, ბარათს ვადა გაუვიდა ან ბანკმა უარი თქვა. ხვალ ავტომატურად კიდევ ერთხელ ვცდით, ამიტომ შეავსე ანგარიში. ან გადაიხადე ახლავე ხელით.',
      };
    case 'renew_failed':
      return {
        subject: `${PLAN[b.plan] ?? b.plan}: გადახდა ვერ მოხერხდა`,
        title: `${who ? `${who}, ` : ''}გეგმის ავტომატური განახლება ვერ მოხერხდა`,
        rows: [['გეგმა', `${PLAN[b.plan] ?? b.plan} · ${PERIOD[b.period] ?? ''}`], ['თანხა', b.amount ? `${Number(b.amount)} ₾` : ''], ['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : '']],
        button: ['ხელით გადახდა', `${SITE}/pricing`],
        foot: 'ბარათიდან თანხის ჩამოჭრა 5-ჯერ ვცადეთ და ვერ მოხერხდა: შესაძლოა ანგარიშზე საკმარისი თანხა არ იყო ან ბარათს ვადა გაუვიდა. გეგმის გასაგრძელებლად გადაიხადე ხელით. თუ არ გადაიხდი, ბოლო დღის შემდეგ პროფილი უფასო გეგმაზე გადავა, არაფერი წაიშლება.',
      };
    case 'sale':
      return {
        subject: `ახალი გადახდა: ${Number(b.amount)} ₾`,
        title: `${who} · ${PLAN[b.plan] ?? b.plan} (${PERIOD[b.period] ?? ''})`,
        rows: [['თანხა', `${Number(b.amount)} ₾`], ['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : ''], ['პროფილი', b.slug ? `photohub.ge/${b.slug}` : '']],
        button: ['ადმინში გახსნა', `${SITE}/admin`],
      };
    default:
      return null;
  }
}

export function html(m) {
  const rows = m.rows.filter(([, v]) => v != null && String(v).trim() !== '')
    .map(([k, v]) => `<tr><td style="width:1%;padding:6px 18px 6px 0;color:#8a857d;font-size:13px;vertical-align:top;white-space:nowrap">${esc(k)}</td><td style="padding:6px 0;font-size:15px;color:#141414;white-space:pre-line">${esc(v)}</td></tr>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#f4f2ee;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
  <p style="margin:0 0 24px;font-size:15px;font-weight:600;color:#141414">photohub.ge</p>
  <div style="background:#fff;border-radius:18px;padding:28px">
    <h1 style="margin:0 0 18px;font-size:21px;line-height:1.3;color:#141414;font-weight:600">${esc(m.title)}</h1>
    <table style="border-collapse:collapse;width:100%">${rows}</table>
    <a href="${esc(m.button[1])}" style="display:inline-block;margin-top:22px;background:#141414;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px">${esc(m.button[0])}</a>
    ${m.foot ? `<p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#8a857d">${esc(m.foot)}</p>` : ''}
  </div>
  <p style="margin:18px 0 0;font-size:12px;color:#8a857d">ეს წერილი ავტომატურად გამოიგზავნა photohub.ge-დან. შეტყობინებების გამორთვა შეგიძლია პროფილის „მოთხოვნები“ გვერდზე.</p>
</div></body></html>`;
}

const text = m => [m.title, '', ...m.rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), '', `${m.button[0]}: ${m.button[1]}`].join('\n');

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!sameSecret(req.headers['x-notify-secret'], process.env.NOTIFY_SECRET)) return res.status(401).end();
  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(503).json({ error: 'email not configured' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body ?? {});
  const to = (Array.isArray(b.to) ? b.to : [b.to]).filter(x => typeof x === 'string' && /@/.test(x)).slice(0, 10);
  const m = compose(b);
  if (!m || !to.length) return res.status(400).json({ error: 'nothing to send' });

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to, subject: m.subject, html: html(m), text: text(m), ...(m.replyTo ? { reply_to: m.replyTo } : {}) }),
  });
  if (!r.ok) {
    // Resend's own reason (e.g. an unverified sending domain), so it shows in net._http_response.
    const detail = (await r.text().catch(() => '')).slice(0, 300);
    console.error('notify: resend refused', b.kind, r.status, detail);
    return res.status(502).json({ error: 'send failed', status: r.status, detail });
  }
  return res.status(200).json({ ok: true });
}
