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

/** Today in Tbilisi as "24 დეკემბერი 2026". */
const todayGe = () => day(new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 10));
const LIMIT = { standard: 50, pro: 1000, max: 10000, studio: 1000 };

const PLAN = { standard: 'ეკონომი', pro: 'Pro', max: 'Max', studio: 'Studio' };
const PERIOD = { month: '1 თვე', year: '1 წელი' };
/** What each plan switches on, as the pricing page says it. */
const PERKS = {
  standard: ['50 ფოტო', '5 ალბომი', '3 პაკეტი', 'დაკავებული დღეების კალენდარი', 'ნახვებისა და ზარების სტატისტიკა', 'უფასო პროფილებზე მაღლა სიაში'],
  pro: ['1 000 ფოტო', '30 ალბომი', '6 პაკეტი', 'მოთხოვნის ფორმა', 'დეტალური სტატისტიკა', 'საკუთარი ბმული', 'გაზიარების ბარათები', 'მაღალი ადგილი სიაში', 'Pro ნიშანი'],
  studio: ['3 ფოტოგრაფი ერთი გადახდით', 'თითოეულს საკუთარი გვერდი', 'თითოეულს Pro-ს ყველა შესაძლებლობა', '1 000 ფოტო და 30 ალბომი თითოს', 'მოთხოვნის ფორმა და დეტალური სტატისტიკა', 'გუნდის მართვა კაბინეტიდან'],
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
    case 'studio_joined':
      return {
        subject: `${b.member} შემოუერთდა შენს სტუდიას`,
        badge: 'Studio',
        title: `${b.member} ახლა შენი სტუდიის წევრია`,
        lead: 'მას უკვე აქვს Pro-ს ყველა შესაძლებლობა, საკუთარ გვერდზე. გუნდის მართვა შეგიძლია კაბინეტში, გეგმის ბლოკში.',
        rows: [['წევრი', b.member], ['მისი გვერდი', b.slug ? `photohub.ge/${b.slug}` : '']],
        button: ['გუნდის ნახვა', `${SITE}/studio`],
        foot: 'თუ ეს ადამიანი არ იცნობ, კაბინეტიდან ერთი დაჭერით მოაშორებ და ბმულს განაახლებ.',
      };
    case 'photo_review':
      return {
        subject: `ფოტო განხილვაზეა: ${who}`,
        title: 'ახალი ფოტო ელოდება განხილვას',
        lead: 'ატვირთვისას ავტომატურმა შემოწმებამ შესაძლო მგრძნობიარე შინაარსი შენიშნა. ფოტო საიტზე არ ჩანს, სანამ არ გამოაქვეყნებ.',
        rows: [['ფოტოგრაფი', who], ['პროფილი', b.slug ? `photohub.ge/${b.slug}` : '']],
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
      const rows = [
        ['გეგმა', name],
        ['პერიოდი', PERIOD[b.period] ?? ''],
        ['თანხა', b.amount ? `${Number(b.amount)} ₾` : ''],
        ['გადახდის თარიღი', todayGe()],
        ['გადახდის მეთოდი', 'ბარათი, საქართველოს ბანკი'],
        ['მოქმედებს', day(b.until) ? `${day(b.until)}-მდე` : ''],
      ];
      const steps = b.plan === 'studio' ? [
        'კაბინეტში, გეგმის ბლოკში, დააკოპირე მოწვევის ბმული',
        'გაუგზავნე ის 2 კოლეგას: ბმულით ისინი თავიანთი ანგარიშით შემოგიერთდებიან',
        'თითოეულმა ატვირთოს საკუთარი ნამუშევრები და დაამატოს პაკეტები',
      ] : [
        `ატვირთე საუკეთესო ფოტოები და დაალაგე ალბომებად${LIMIT[b.plan] ? ` (${LIMIT[b.plan].toLocaleString('en-US').replace(',', ' ')}-მდე)` : ''}`,
        'დაამატე პაკეტები ფასებით, რომ კლიენტმა მაშინვე დაინახოს, რა ღირს',
        'გაუზიარე შენი გვერდის ბმული Instagram-ზე და Facebook-ზე',
      ];
      if (b.auto) {
        return {
          subject: `${name} განახლდა`,
          badge: 'გადახდა მიღებულია',
          title: `${who ? `${who}, ` : ''}შენი ${name} განახლდა`,
          lead: `თანხა ჩამოიჭრა შენახული ბარათიდან. გეგმა უწყვეტად აგრძელებს მუშაობას${day(b.until) ? ` ${day(b.until)}-მდე` : ''}.`,
          section: 'გადახდის დეტალები',
          rows,
          perks: PERKS[b.plan], perksTitle: `რა შედის ${name}-ში`,
          button: ['კაბინეტში გადასვლა', `${SITE}/studio`],
          foot: 'გამოწერის გაუქმება შეგიძლია კაბინეტში, გადახდების ბლოკში. გაუქმების შემდეგ გეგმა ბოლო დღემდე იმუშავებს.',
        };
      }
      const big = b.plan === 'pro' || b.plan === 'max' || b.plan === 'studio';
      return {
        subject: big ? `გილოცავ, ახლა გაქვს ${name}!` : `გადახდა მიღებულია: ${name}`,
        badge: 'გადახდა მიღებულია',
        title: big ? `${who ? `${who}, ` : ''}გილოცავ! ახლა გაქვს ${name}` : `${who ? `${who}, ` : ''}მადლობა! ${name} ჩართულია`,
        lead: `შენი გეგმა უკვე მუშაობს${day(b.until) ? ` და მოქმედებს ${day(b.until)}-მდე` : ''}. ქვემოთ ნახავ გადახდის დეტალებს და იმას, რა ჩაირთო.`,
        section: 'გადახდის დეტალები',
        rows,
        perks: PERKS[b.plan], perksTitle: 'რა ჩაირთო',
        steps, stepsTitle: 'შემდეგი ნაბიჯები',
        button: ['კაბინეტში გადასვლა', `${SITE}/studio`],
        foot: 'გეგმის მართვა და გამოწერის გაუქმება შეგიძლია კაბინეტში, გადახდების ბლოკში. ეს წერილი შეინახე როგორც გადახდის დადასტურება.',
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

const C = { bg: '#0B0C0E', card: '#15171B', line: '#24272D', ink: '#F2F0EC', muted: '#9A968E', accent: '#5B85F5', good: '#3FB97A' };

export function html(m) {
  const rows = m.rows.filter(([, v]) => v != null && String(v).trim() !== '');
  const rowsHtml = rows.map(([k, v], i) => `<tr>
      <td style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.muted};font-size:13px;vertical-align:top;white-space:nowrap;padding-right:16px">${esc(k)}</td>
      <td align="right" style="padding:12px 0;${i ? `border-top:1px solid ${C.line};` : ''}color:${C.ink};font-size:14px;font-weight:600;white-space:${String(v).length <= 22 ? 'nowrap' : 'pre-line'}">${esc(v)}</td></tr>`).join('');
  const label = t => `<p style="margin:0 0 12px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${C.muted};font-weight:600">${esc(t)}</p>`;
  const box = inner => `<div style="margin-top:20px;background:${C.bg};border:1px solid ${C.line};border-radius:16px;padding:18px 20px">${inner}</div>`;
  const perks = m.perks?.length ? box(label(m.perksTitle || '') + `<table role="presentation" width="100%" style="border-collapse:collapse">${
    m.perks.map(p => `<tr><td width="26" style="padding:5px 0;vertical-align:top"><span style="display:inline-block;width:18px;height:18px;line-height:18px;border-radius:9px;background:${C.accent};color:#fff;font-size:11px;text-align:center">✓</span></td><td style="padding:5px 0;font-size:14px;color:${C.ink}">${esc(p)}</td></tr>`).join('')}</table>`) : '';
  const steps = m.steps?.length ? box(label(m.stepsTitle || '') + `<table role="presentation" width="100%" style="border-collapse:collapse">${
    m.steps.map((p, i) => `<tr><td width="30" style="padding:6px 0;vertical-align:top"><span style="display:inline-block;width:20px;height:20px;line-height:20px;border-radius:10px;border:1px solid ${C.line};color:${C.ink};font-size:11px;font-weight:600;text-align:center">${i + 1}</span></td><td style="padding:6px 0;font-size:14px;line-height:1.5;color:${C.ink}">${esc(p)}</td></tr>`).join('')}</table>`) : '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:${C.ink}">
<table role="presentation" width="100%" style="border-collapse:collapse;background:${C.bg}"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" style="max-width:540px;border-collapse:collapse"><tr><td>
  <table role="presentation" style="border-collapse:collapse;margin:0 0 20px"><tr>
    <td style="vertical-align:middle"><img src="${SITE}/icon-192.png" width="30" height="30" alt="" style="display:block;border-radius:8px"></td>
    <td style="vertical-align:middle;padding-left:10px;font-size:16px;font-weight:700;color:${C.ink};letter-spacing:-.01em">photohub.ge</td>
  </tr></table>
  <div style="background:${C.card};border:1px solid ${C.line};border-radius:22px;padding:28px 24px">
    ${m.badge ? `<span style="display:inline-block;margin:0 0 16px;padding:5px 11px;border-radius:999px;background:rgba(63,185,122,.14);color:${C.good};font-size:12px;font-weight:600">● ${esc(m.badge)}</span>` : ''}
    <h1 style="margin:0;font-size:24px;line-height:1.3;color:${C.ink};font-weight:700">${esc(m.title)}</h1>
    ${m.lead ? `<p style="margin:12px 0 0;font-size:15px;line-height:1.55;color:${C.muted}">${esc(m.lead)}</p>` : ''}
    ${rows.length ? box((m.section ? label(m.section) : '') + `<table role="presentation" width="100%" style="border-collapse:collapse">${rowsHtml}</table>`) : ''}
    ${perks}${steps}
    <a href="${esc(m.button[1])}" style="display:block;margin-top:24px;background:${C.accent};color:#fff;text-decoration:none;padding:15px 22px;border-radius:999px;font-size:15px;font-weight:600;text-align:center">${esc(m.button[0])} →</a>
    ${m.foot ? `<p style="margin:18px 0 0;font-size:13px;line-height:1.55;color:${C.muted}">${esc(m.foot)}</p>` : ''}
  </div>
  <p style="margin:20px 4px 0;font-size:12px;line-height:1.6;color:${C.muted}">კითხვა გაქვს? მოგვწერე: <a href="mailto:photohubgeo@gmail.com" style="color:${C.ink}">photohubgeo@gmail.com</a><br>ეს წერილი ავტომატურად გამოიგზავნა photohub.ge-დან. შეტყობინებების გამორთვა შეგიძლია პროფილის „მოთხოვნები“ გვერდზე.</p>
</td></tr></table>
</td></tr></table></body></html>`;
}

const text = m => [m.title, ...(m.lead ? ['', m.lead] : []), '', ...m.rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`), ...(m.perks?.length ? ['', `${m.perksTitle}:`, ...m.perks.map(x => `✓ ${x}`)] : []), ...(m.steps?.length ? ['', `${m.stepsTitle}:`, ...m.steps.map((x, i) => `${i + 1}. ${x}`)] : []), '', `${m.button[0]}: ${m.button[1]}`].join('\n');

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
