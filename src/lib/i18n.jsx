import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BRAND } from './brand';

/**
 * Client-side dictionary. t('key', { n }) interpolates {vars};
 * when n === 1 an optional "<key>_one" form is used (English only —
 * Georgian nouns do not inflect after numerals).
 */
export const DICT = {
  ka: {
    'meta.title': `${BRAND.ka} — ფოტოგრაფები და ვიდეოგრაფები საქართველოში`,
    'a11y.skip': 'გადასვლა შინაარსზე',

    'nav.films': 'ფილმები',
    'nav.work': 'ნამუშევრები',
    'nav.creators': 'ავტორები',
    'nav.search': 'ძებნა',
    'nav.login': 'შესვლა',
    'nav.join': 'გახდი ავტორი',
    'nav.menu': 'მენიუ',
    'nav.close': 'დახურვა',
    'nav.theme': 'თემის შეცვლა',
    'nav.language': 'ენა',

    'hero.eyebrow': 'კურირებული პლატფორმა · 2026',
    'hero.title': 'საქართველოს ფოტოგრაფები და ვიდეოგრაფები.',
    'hero.lede': 'ავტორები, რომლებსაც ნამუშევრებით ვარჩევთ. თითოეულს აქვს საკუთარი გვერდი, ფასები და პირდაპირი კონტაქტი — შუამავლის გარეშე.',
    'hero.explore': 'ნამუშევრების ნახვა',
    'hero.live': 'ახლა ჯავშნისთვის თავისუფალია {n} ავტორი',
    'hero.scroll': 'ჩამოსქროლე',

    'stats.creators': 'ავტორი',
    'stats.works': 'ნამუშევარი',
    'stats.cities': 'ქალაქი',

    'films.title': 'რჩეული ფილმები',
    'films.sub': 'გადაათრიე, ან გამოიყენე ისრები',
    'films.play': 'ფილმის ნახვა',

    'close.title': 'ახლო ხედით',
    'close.sub': 'მიიტანე კურსორი ან შეეხე ზოლს',
    'close.open': 'სრულად ნახვა',

    'feed.title': 'აღმოაჩინე',
    'feed.sub': 'ყველა ნამუშევარი, ჟანრისა და ქალაქის მიხედვით',
    'feed.searchPh': 'ავტორი, ქალაქი ან ჟანრი',
    'feed.count': '{n} ნამუშევარი',
    'feed.empty': 'ამ ფილტრებით ნამუშევარი ვერ მოიძებნა.',
    'feed.reset': 'ფილტრების გასუფთავება',
    'filters.category': 'ჟანრი',
    'filters.city': 'ქალაქი',
    'filters.allCats': 'ყველა',
    'filters.allCities': 'ყველგან',

    'spot.title': 'ავტორი ფოკუსში',
    'spot.sub': 'ამ თვის რჩეული ავტორები',
    'spot.since': '{n} წლიდან',
    'spot.rate': '{n} ₾-დან',
    'spot.profile': 'პროფილის ნახვა',
    'spot.contact': 'დაკავშირება',

    'creators.title': 'ავტორები',
    'creators.sub': 'ანბანის მიხედვით',
    'creators.works': '{n} ნამუშევარი',

    'cat.wedding': 'ქორწილი',
    'cat.commercial': 'კომერციული',
    'cat.street': 'ქუჩის',
    'cat.portrait': 'პორტრეტი',
    'cat.drone': 'დრონი',
    'cat.video': 'ვიდეო',

    'city.tbilisi': 'თბილისი',
    'city.batumi': 'ბათუმი',
    'city.kutaisi': 'ქუთაისი',
    'city.telavi': 'თელავი',
    'city.mestia': 'მესტია',
    'city.stepantsminda': 'სტეფანწმინდა',
    'city.borjomi': 'ბორჯომი',

    'role.photographer': 'ფოტოგრაფი',
    'role.videographer': 'ვიდეოგრაფი',
    'role.hybrid': 'ფოტო და ვიდეო',

    'status.available': 'თავისუფალია',
    'status.busy': 'დაკავებულია',

    'lb.close': 'დახურვა',
    'lb.prev': 'წინა',
    'lb.next': 'შემდეგი',
    'lb.profile': 'პროფილი',

    'footer.ask': 'ხარ ფოტოგრაფი ან ვიდეოგრაფი?',
    'footer.askSub': 'გამოგვიგზავნე პორტფოლიო. ყველა განაცხადს ვათვალიერებთ ორ კვირაში.',
    'footer.about': 'ჩვენ შესახებ',
    'footer.contact': 'კონტაქტი',
    'footer.terms': 'წესები',
    'footer.made': `© 2026 ${BRAND.ka} · თბილისი`,
    'footer.sample': 'ფოტოები და ვიდეოები დროებითი ნიმუშებია.',

    'profile.back': 'ყველა ავტორი',
    'profile.availableLong': 'თავისუფალია ჯავშნისთვის',
    'profile.busyLong': 'ამჟამად დაკავებულია',
    'profile.works': 'ნამუშევარი',
    'profile.years': 'გამოცდილება',
    'profile.yearsN': '{n} წელი',
    'profile.from': 'ფასი',
    'profile.reply': 'პასუხობს',
    'profile.replyN': '~{n} საათში',
    'profile.langs': 'ენები',
    'profile.share': 'ბმულის კოპირება',
    'profile.copied': 'დაკოპირდა',
    'profile.notFound': 'ავტორი ვერ მოიძებნა.',
    'profile.home': 'მთავარზე დაბრუნება',
    'contact.title': 'დაკავშირება',
    'contact.sub': 'პირდაპირ ავტორთან, საკომისიოს გარეშე.',
    'contact.phone': 'ტელეფონი',
    'contact.show': 'ნომრის ჩვენება',
    'contact.email': 'ელფოსტა',
    'contact.copy': 'კოპირება',
    'contact.open': 'გახსნა',
    'contact.book': 'პაკეტის არჩევა',
    'tab.photos': 'ფოტოები',
    'tab.videos': 'ვიდეოები',
    'tab.packages': 'პაკეტები და ტექნიკა',
    'videos.empty': '{name} ძირითადად ფოტოს იღებს და ვიდეოები ჯერ არ დაუმატებია.',
    'pkg.title': 'პაკეტები',
    'pkg.duration': 'ხანგრძლივობა',
    'pkg.delivery': 'მიწოდება',
    'pkg.book': 'დაჯავშნა',
    'pkg.popular': 'ყველაზე ხშირად ჯავშნიან',
    'pkg.note': 'ფასები ლარშია. საბოლოო ფასი დამოკიდებულია თარიღსა და ლოკაციაზე.',
    'gear.title': 'ტექნიკა',
    'gear.camera': 'კამერები',
    'gear.lenses': 'ობიექტივები',
    'gear.film': 'ფირი',
    'gear.light': 'განათება',
    'gear.drone': 'დრონები',
    'gear.sound': 'ხმა',
    'gear.support': 'სტაბილიზაცია',
    'similar.title': 'მსგავსი ავტორები',
    'similar.sub': 'იგივე ქალაქი ან სპეციალობა',
    'lang.ka': 'ქართული',
    'lang.en': 'ინგლისური',
    'lang.ru': 'რუსული',
    'lang.tr': 'თურქული',
    'lang.fr': 'ფრანგული',
  },

  en: {
    'meta.title': `${BRAND.en} — Photographers and filmmakers in Georgia`,
    'a11y.skip': 'Skip to content',

    'nav.films': 'Films',
    'nav.work': 'Work',
    'nav.creators': 'Creators',
    'nav.search': 'Search',
    'nav.login': 'Log in',
    'nav.join': 'Become a creator',
    'nav.menu': 'Menu',
    'nav.close': 'Close',
    'nav.theme': 'Switch theme',
    'nav.language': 'Language',

    'hero.eyebrow': 'A curated platform · 2026',
    'hero.title': 'Photographers and filmmakers of Georgia.',
    'hero.lede': 'Creators we select by their work. Each has their own page, rates and direct contact — no middlemen.',
    'hero.explore': 'Explore the work',
    'hero.live': '{n} creators available to book now',
    'hero.scroll': 'Scroll',

    'stats.creators': 'Creators',
    'stats.works': 'Works',
    'stats.cities': 'Cities',

    'films.title': 'Featured films',
    'films.sub': 'Drag, or use the arrow keys',
    'films.play': 'Watch film',

    'close.title': 'Up close',
    'close.sub': 'Hover or tap a strip',
    'close.open': 'View full size',

    'feed.title': 'Discover',
    'feed.sub': 'Every work, by genre and city',
    'feed.searchPh': 'Creator, city or genre',
    'feed.count': '{n} works',
    'feed.count_one': '{n} work',
    'feed.empty': 'Nothing matches these filters.',
    'feed.reset': 'Clear filters',
    'filters.category': 'Genre',
    'filters.city': 'City',
    'filters.allCats': 'All',
    'filters.allCities': 'Everywhere',

    'spot.title': 'Creators in focus',
    'spot.sub': 'Selected this month',
    'spot.since': 'Since {n}',
    'spot.rate': 'From ₾{n}',
    'spot.profile': 'View profile',
    'spot.contact': 'Get in touch',

    'creators.title': 'Creators',
    'creators.sub': 'A–Z',
    'creators.works': '{n} works',
    'creators.works_one': '{n} work',

    'cat.wedding': 'Wedding',
    'cat.commercial': 'Commercial',
    'cat.street': 'Street',
    'cat.portrait': 'Portrait',
    'cat.drone': 'Drone',
    'cat.video': 'Video',

    'city.tbilisi': 'Tbilisi',
    'city.batumi': 'Batumi',
    'city.kutaisi': 'Kutaisi',
    'city.telavi': 'Telavi',
    'city.mestia': 'Mestia',
    'city.stepantsminda': 'Stepantsminda',
    'city.borjomi': 'Borjomi',

    'role.photographer': 'Photographer',
    'role.videographer': 'Videographer',
    'role.hybrid': 'Photo & video',

    'status.available': 'Available',
    'status.busy': 'Busy',

    'lb.close': 'Close',
    'lb.prev': 'Previous',
    'lb.next': 'Next',
    'lb.profile': 'Profile',

    'footer.ask': 'Photographer or filmmaker?',
    'footer.askSub': 'Send us your portfolio. We review every application within two weeks.',
    'footer.about': 'About',
    'footer.contact': 'Contact',
    'footer.terms': 'Terms',
    'footer.made': `© 2026 ${BRAND.en} · Tbilisi`,
    'footer.sample': 'Photos and videos are placeholder samples.',

    'profile.back': 'All creators',
    'profile.availableLong': 'Available for booking',
    'profile.busyLong': 'Currently booked',
    'profile.works': 'Works',
    'profile.years': 'Experience',
    'profile.yearsN': '{n} years',
    'profile.from': 'Rates',
    'profile.reply': 'Replies',
    'profile.replyN': 'within ~{n} h',
    'profile.langs': 'Languages',
    'profile.share': 'Copy link',
    'profile.copied': 'Copied',
    'profile.notFound': 'Creator not found.',
    'profile.home': 'Back to home',
    'contact.title': 'Get in touch',
    'contact.sub': 'Directly with the creator, no commission.',
    'contact.phone': 'Phone',
    'contact.show': 'Show number',
    'contact.email': 'Email',
    'contact.copy': 'Copy',
    'contact.open': 'Open',
    'contact.book': 'Choose a package',
    'tab.photos': 'Photos',
    'tab.videos': 'Videos',
    'tab.packages': 'Packages & equipment',
    'videos.empty': '{name} works mainly in photography and hasn’t added videos yet.',
    'pkg.title': 'Packages',
    'pkg.duration': 'Duration',
    'pkg.delivery': 'Delivery',
    'pkg.book': 'Book',
    'pkg.popular': 'Most booked',
    'pkg.note': 'Prices in GEL. The final price depends on date and location.',
    'gear.title': 'Equipment',
    'gear.camera': 'Cameras',
    'gear.lenses': 'Lenses',
    'gear.film': 'Film',
    'gear.light': 'Lighting',
    'gear.drone': 'Drones',
    'gear.sound': 'Sound',
    'gear.support': 'Support',
    'similar.title': 'Similar creators',
    'similar.sub': 'Same city or speciality',
    'lang.ka': 'Georgian',
    'lang.en': 'English',
    'lang.ru': 'Russian',
    'lang.tr': 'Turkish',
    'lang.fr': 'French',
  },
};

export function translate(lang, key, vars = {}) {
  const table = DICT[lang] ?? DICT.ka;
  const str = (vars.n === 1 && table[`${key}_one`]) || table[key] || DICT.ka[key] || key;
  return str.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const I18nContext = createContext(null);
const KEY = 'khedi:lang';

function initialLang() {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'ka' || stored === 'en') return stored;
  } catch { /* storage unavailable */ }
  return 'ka';
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translate(lang, 'meta.title');
    try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  }, [lang]);

  const t = useCallback((key, vars) => translate(lang, key, vars), [lang]);
  /** Pick the current language from a { ka, en } field. */
  const L = useCallback(field => (field == null || typeof field === 'string' ? field ?? '' : field[lang] ?? field.ka), [lang]);

  const value = useMemo(() => ({ lang, setLang: setLangState, t, L, brand: BRAND[lang] }), [lang, t, L]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
