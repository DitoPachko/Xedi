// 1.3px-stroke line icons, sized by the parent's font-size via size-[1em] or classes.
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const PhoneIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden><path {...base} d="M6.2 2.8h-2a1.4 1.4 0 0 0-1.4 1.5c.6 7 6 12.3 12.9 12.9a1.4 1.4 0 0 0 1.5-1.4v-2l-3.4-1.4-1.6 1.6a10.4 10.4 0 0 1-4.6-4.6l1.6-1.6z" /></svg>
);
export const WhatsAppIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden>
    <path {...base} d="M3.4 16.6l1-3.4a7 7 0 1 1 2.6 2.5z" />
    <path {...base} d="M7.6 7.2c.2 2.6 2.4 4.9 5.2 5.2l.8-1.2-1.4-.8-.7.6a4 4 0 0 1-2.3-2.3l.6-.7-.8-1.4z" />
  </svg>
);
export const InstagramIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden>
    <rect {...base} x="3" y="3" width="14" height="14" rx="4" />
    <circle {...base} cx="10" cy="10" r="3.2" />
    <circle cx="14.2" cy="5.8" r=".9" fill="currentColor" />
  </svg>
);
export const MailIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden><rect {...base} x="2.8" y="4.5" width="14.4" height="11" rx="1.6" /><path {...base} d="M3.4 5.4L10 10.6l6.6-5.2" /></svg>
);
export const LinkIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden><path {...base} d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.3-2.3a3.5 3.5 0 0 0-5-5l-.9.9M11.5 8.5a3.5 3.5 0 0 0-5 0l-2.3 2.3a3.5 3.5 0 0 0 5 5l.9-.9" /></svg>
);
export const CheckIcon = p => (
  <svg viewBox="0 0 20 20" {...p} aria-hidden><path {...base} d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
);
export const ArrowLeftIcon = p => (
  <svg viewBox="0 0 16 16" {...p} aria-hidden><path {...base} d="M13 8H3M7 4L3 8l4 4" /></svg>
);
export const PlayIcon = p => (
  <svg viewBox="0 0 12 12" {...p} aria-hidden><path d="M2.5 1.2l8.3 4.8-8.3 4.8z" fill="currentColor" /></svg>
);
