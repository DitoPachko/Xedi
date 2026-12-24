export const cn = (...c) => c.filter(Boolean).join(' ');
export const pad = n => String(n).padStart(2, '0');
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const initials = name => name.split(/\s+/).slice(0, 2).map(p => p[0]).join('');

/** Turns a photo's (often muddy) average colour into a usable ambient glow. */
export function glow(hex, alpha = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0; const l = (max + min) / 2; const d = max - min;
  let s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) {
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60;
  }
  s = Math.min(0.75, s * 1.8 + 0.12);
  return `hsl(${Math.round((h + 360) % 360)} ${Math.round(s * 100)}% 55% / ${alpha})`;
}

/** 1200 → "1 200" in Georgian (space grouping), "1,200" in English. */
export const money = (n, lang) => {
  const s = Math.round(n).toLocaleString('en-US');
  return lang === 'ka' ? s.replace(/,/g, '\u00a0') : s;
};

const KA_MONTHS = ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'];
/** "2027-03-03" → "3 მარტი 2027" / "3 March 2027". Georgian months are spelled out because browsers often lack them. */
/** "2026-06" → "ივნისი 2026" / "June 2026" (an album's month). */
export const fmtMonth = (ym, lang) => {
  const [y, m] = String(ym ?? '').split('-').map(Number);
  if (!y) return '';
  if (!m || m > 12) return String(y);
  return lang === 'ka' ? `${KA_MONTHS[m - 1]} ${y}` : new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
};
export const fmtDay = (ymd, lang) => {
  if (!ymd) return '';
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return lang === 'ka' ? `${d} ${KA_MONTHS[m - 1]} ${y}` : new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
};
