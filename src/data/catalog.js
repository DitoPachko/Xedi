/**
 * Placeholder catalogue, shaped like the future Supabase rows.
 * `tone` is each photo's average colour, precomputed at build time
 * (ffmpeg scale=1:1) and used for the ambient hover tint.
 */
const base = import.meta.env.BASE_URL;
export const img = (id, size = 'lg') => `${base}media/${size === 'sm' ? 'sm/' : ''}${id}.jpg`;
const clip = id => `${base}media/${id}.mp4`;

export const CATEGORIES = ['wedding', 'commercial', 'street', 'portrait', 'drone', 'video'];
export const CITIES = ['tbilisi', 'batumi', 'kutaisi', 'telavi', 'mestia', 'stepantsminda', 'borjomi'];

export const CREATORS = [
  { slug: 'nino-beridze', name: { ka: 'ნინო ბერიძე', en: 'Nino Beridze' }, role: 'photographer', city: 'tbilisi', available: true, rate: 1200, since: 2014,
    bio: { ka: 'ქორწილები და პორტრეტები ბუნებრივ შუქზე. იღებს ფირზე და ციფრულად.', en: 'Weddings and portraits in natural light. Shoots on film and digital.' } },
  { slug: 'giorgi-kavtaradze', name: { ka: 'გიორგი ქავთარაძე', en: 'Giorgi Kavtaradze' }, role: 'videographer', city: 'tbilisi', available: false, rate: 3500, since: 2012,
    bio: { ka: 'სარეკლამო და დოკუმენტური ფილმები. ათი წელი ქართულ ბრენდებთან.', en: 'Commercial and documentary film. Ten years with Georgian brands.' } },
  { slug: 'ana-lomidze', name: { ka: 'ანა ლომიძე', en: 'Ana Lomidze' }, role: 'photographer', city: 'batumi', available: true, rate: 600, since: 2018,
    bio: { ka: 'ქუჩის ფოტოგრაფია და პორტრეტები ბათუმიდან. ზღვა, ქარი და ადამიანები.', en: 'Street photography and portraits from Batumi. Sea, wind and people.' } },
  { slug: 'levan-tsertsvadze', name: { ka: 'ლევან ცერცვაძე', en: 'Levan Tsertsvadze' }, role: 'hybrid', city: 'kutaisi', available: true, rate: 900, since: 2016,
    bio: { ka: 'საჰაერო გადაღება დასავლეთ საქართველოში. ლანდშაფტი და არქიტექტურა.', en: 'Aerial work across western Georgia. Landscape and architecture.' } },
  { slug: 'tamar-japaridze', name: { ka: 'თამარ ჯაფარიძე', en: 'Tamar Japaridze' }, role: 'photographer', city: 'tbilisi', available: true, rate: 1500, since: 2015,
    bio: { ka: 'საპროდუქტო, ინტერიერის და მოდის გადაღებები სტუდიაში და ლოკაციაზე.', en: 'Product, interiors and fashion, in the studio and on location.' } },
  { slug: 'davit-makharadze', name: { ka: 'დავით მახარაძე', en: 'Davit Makharadze' }, role: 'videographer', city: 'batumi', available: true, rate: 2000, since: 2017,
    bio: { ka: 'ქორწილის ფილმები და FPV ფრენები აჭარის სანაპიროზე.', en: 'Wedding films and FPV flights along the Adjara coast.' } },
  { slug: 'elene-kobakhidze', name: { ka: 'ელენე კობახიძე', en: 'Elene Kobakhidze' }, role: 'photographer', city: 'kutaisi', available: false, rate: 700, since: 2019,
    bio: { ka: 'პორტრეტები და ოჯახური ისტორიები იმერეთში.', en: 'Portraits and family stories in Imereti.' } },
  { slug: 'irakli-gogoladze', name: { ka: 'ირაკლი გოგოლაძე', en: 'Irakli Gogoladze' }, role: 'hybrid', city: 'stepantsminda', available: true, rate: 1100, since: 2013,
    bio: { ka: 'მთის ლანდშაფტი ჰაერიდან და მიწიდან. ყაზბეგი, სვანეთი, თუშეთი.', en: 'Mountain landscapes from the air and the ground. Kazbegi, Svaneti, Tusheti.' } },
  { slug: 'mariam-kharazishvili', name: { ka: 'მარიამ ხარაზიშვილი', en: 'Mariam Kharazishvili' }, role: 'photographer', city: 'telavi', available: true, rate: 1000, since: 2016,
    bio: { ka: 'კახური ქორწილები, ვენახები და მეღვინეები.', en: 'Kakhetian weddings, vineyards and winemakers.' } },
  { slug: 'saba-nozadze', name: { ka: 'საბა ნოზაძე', en: 'Saba Nozadze' }, role: 'photographer', city: 'tbilisi', available: false, rate: 500, since: 2020,
    bio: { ka: 'თბილისის ქუჩები, დილის შუქზე.', en: 'Tbilisi streets, in morning light.' } },
];

const TONES = {
  w01: '#505346', w02: '#aba38c', w03: '#737274', w04: '#bdb39e', w05: '#9c968f', w06: '#2e282f', w07: '#7b6a4a', w08: '#65948e',
  w09: '#5f6e81', w10: '#f9c402', w11: '#d3cebb', w12: '#8f6f56', w13: '#192334', w14: '#969286', w15: '#c6a785', w16: '#c2c2c2',
  w17: '#7a7b7d', w18: '#72838e', w19: '#457192', w20: '#6e8db9', w21: '#aca7a1', w22: '#96947c', w23: '#2e6da4', w24: '#989b96',
  w25: '#ceccd1', w26: '#7e7e7c', w27: '#68877f', w28: '#502b25', w29: '#a2937d', w30: '#a09a89', w31: '#99b0bc', w32: '#3d332e',
  p01: '#7a7a7c', p02: '#60656c', p03: '#4f504e', p04: '#676561', p05: '#211b18', p06: '#cfc6c1', p07: '#8e8f90', p08: '#6e7775',
  p09: '#7d817f', p10: '#506a78', p11: '#787069', p12: '#a8947a', p13: '#514b42', p14: '#3c2c47', p15: '#616962', p16: '#66635f',
  p17: '#939aa7', p18: '#dbd9a5', p19: '#bdb8b6', p20: '#104b86', p21: '#8497a3', p22: '#919192', p23: '#939597', p24: '#a9a095',
  p25: '#bea074', p26: '#a5a2a6', p27: '#878683', p28: '#8d8583', p29: '#838689', p30: '#8996a5', p31: '#82412b', p32: '#bcc4c4',
  p33: '#9e7a3a', p34: '#868695', p35: '#594e34', p36: '#666a69', p37: '#993248', p38: '#cbdde7', p39: '#aeabac', p40: '#b5a8a4',
};

// [id, creator, kind, categories, city, w, h, title ka, title en, duration?]
const ROWS = [
  ['w01', 'nino-beridze', 'photo', ['wedding'], 'tbilisi', 4, 5, 'ქორწილი ბეთლემის ქუჩაზე', 'Wedding on Betlemi Street'],
  ['w02', 'ana-lomidze', 'photo', ['street'], 'batumi', 3, 2, 'ბულვარი, ნოემბრის წვიმა', 'The boulevard, November rain'],
  ['w03', 'irakli-gogoladze', 'photo', ['drone'], 'stepantsminda', 3, 2, 'გერგეტის სამება ზემოდან', 'Gergeti Trinity from above'],
  ['w04', 'giorgi-kavtaradze', 'video', ['video', 'commercial'], 'tbilisi', 16, 9, 'საფერავი — სარეკლამო ფილმი', 'Saperavi — campaign film', '1:24'],
  ['w05', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 2, 3, 'ფაბრიკა, ლუქბუქი SS27', 'Fabrika, SS27 lookbook'],
  ['w06', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 4, 5, 'დეზერტირების ბაზარი, 07:10', 'Dezertirebi market, 7:10 am'],
  ['w07', 'elene-kobakhidze', 'photo', ['portrait'], 'kutaisi', 4, 5, 'ბებია ლამარა', 'Grandmother Lamara'],
  ['w08', 'mariam-kharazishvili', 'photo', ['wedding'], 'telavi', 3, 2, 'ვენახში, ოქტომბერი', 'In the vineyard, October'],
  ['w09', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 1, 1, 'რიონის მეანდრები', 'Meanders of the Rioni'],
  ['w10', 'davit-makharadze', 'video', ['video', 'wedding'], 'batumi', 16, 9, 'ქორწილის ფილმი — მახინჯაური', 'Wedding film — Makhinjauri', '3:58'],
  ['w11', 'ana-lomidze', 'photo', ['portrait'], 'batumi', 2, 3, 'მეთევზე, ძველი პორტი', 'Fisherman, the old port'],
  ['w12', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 2, 3, 'სოლოლაკის სადარბაზო', 'A Sololaki stairwell'],
  ['w13', 'nino-beridze', 'photo', ['portrait'], 'tbilisi', 4, 5, 'ნატალია, სტუდიაში', 'Natalia, in the studio'],
  ['w14', 'irakli-gogoladze', 'video', ['video', 'drone'], 'stepantsminda', 16, 9, 'დარიალის ხეობა, ნისლი', 'Dariali Gorge in fog', '0:58'],
  ['w15', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 1, 1, 'ჩურჩხელა — საპროდუქტო გადაღება', 'Churchkhela — product shoot'],
  ['w16', 'giorgi-kavtaradze', 'video', ['video'], 'tbilisi', 16, 9, 'ღია ცის ქვეშ — ფესტივალის ფილმი', 'Open air — festival aftermovie', '2:10'],
  ['w17', 'mariam-kharazishvili', 'photo', ['wedding'], 'telavi', 4, 5, 'ალავერდის ეზოში', 'In the Alaverdi courtyard'],
  ['w18', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 3, 2, 'მოწამეთა, შემოდგომა', 'Motsameta in autumn'],
  ['w19', 'elene-kobakhidze', 'photo', ['portrait'], 'kutaisi', 2, 3, 'კოლხური პორტრეტები, I', 'Colchian portraits, I'],
  ['w20', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 3, 2, 'მეტრო „რუსთაველი“, 18:40', 'Rustaveli metro, 6:40 pm'],
  ['w21', 'davit-makharadze', 'video', ['video', 'drone'], 'batumi', 9, 16, 'ბათუმი ღამით — FPV', 'Batumi at night — FPV', '0:32'],
  ['w22', 'ana-lomidze', 'photo', ['street'], 'batumi', 4, 5, 'ალი და ნინო, ქარიანი დღე', 'Ali and Nino on a windy day'],
  ['w23', 'nino-beridze', 'photo', ['wedding'], 'tbilisi', 3, 2, 'ნიშნობა მთაწმინდაზე', 'Engagement on Mtatsminda'],
  ['w24', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 4, 5, 'სასტუმროს ინტერიერი, ვერა', 'Hotel interiors, Vera'],
  ['w25', 'irakli-gogoladze', 'photo', ['drone'], 'mestia', 4, 5, 'უშგულის კოშკები', 'The towers of Ushguli'],
  ['w26', 'giorgi-kavtaradze', 'video', ['video', 'portrait'], 'tbilisi', 16, 9, 'ხელოსანი — მოკლე დოკუმენტური', 'The Craftsman — short documentary', '6:12'],
  ['w27', 'mariam-kharazishvili', 'photo', ['portrait'], 'telavi', 2, 3, 'მერაბი, მეღვინე', 'Merab, winemaker'],
  ['w28', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 4, 5, 'ვაკის პარკი, პირველი თოვლი', 'Vake Park, first snow'],
  ['w29', 'elene-kobakhidze', 'photo', ['wedding'], 'kutaisi', 3, 2, 'ქორწილი გელათში', 'A wedding at Gelati'],
  ['w30', 'levan-tsertsvadze', 'photo', ['drone'], 'borjomi', 16, 9, 'ბორჯომის ხეობა', 'The Borjomi gorge'],
  ['w31', 'davit-makharadze', 'video', ['video', 'wedding'], 'batumi', 9, 16, 'ნიშნობა — ტიზერი', 'Engagement — teaser', '0:45'],
  ['w32', 'ana-lomidze', 'photo', ['portrait'], 'batumi', 3, 2, 'ზღვის ბიჭები', 'Boys of the sea'],
  // portfolio depth — shown on profiles and in the feed
  ['p01', 'nino-beridze', 'photo', ['wedding'], 'tbilisi', 2, 3, 'ფიცის წამი, სამების ტაძარი', 'The vows, Sameba Cathedral'],
  ['p02', 'nino-beridze', 'photo', ['portrait'], 'tbilisi', 4, 5, 'მარიამი, ფანჯრის შუქზე', 'Mariam by the window'],
  ['p03', 'nino-beridze', 'photo', ['wedding'], 'tbilisi', 3, 2, 'საქორწილო სუფრა, ორბელიანის ეზო', 'Wedding supra, an Orbeliani courtyard'],
  ['p04', 'nino-beridze', 'photo', ['portrait'], 'tbilisi', 4, 5, 'ლუკა, ფირზე', 'Luka, on film'],
  ['p05', 'giorgi-kavtaradze', 'photo', ['commercial'], 'tbilisi', 16, 9, 'გადასაღები მოედანი, ღვინის მარანი', 'On set, a wine cellar'],
  ['p06', 'giorgi-kavtaradze', 'photo', ['commercial'], 'tbilisi', 3, 2, 'ბრენდის პორტრეტი — მეჩაიე', 'Brand portrait — tea grower'],
  ['p07', 'giorgi-kavtaradze', 'photo', ['portrait'], 'tbilisi', 4, 5, 'ხელოსნის სახელოსნო', 'The craftsman’s workshop'],
  ['p08', 'giorgi-kavtaradze', 'photo', ['commercial'], 'tbilisi', 16, 9, 'ღამის გადაღება, აღმაშენებლის გამზირი', 'Night shoot, Aghmashenebeli Avenue'],
  ['p09', 'ana-lomidze', 'photo', ['street'], 'batumi', 4, 5, 'ძველი ბათუმი, წვიმის შემდეგ', 'Old Batumi after rain'],
  ['p10', 'ana-lomidze', 'photo', ['street'], 'batumi', 3, 2, 'თევზის ბაზარი, დილა', 'Fish market, morning'],
  ['p11', 'ana-lomidze', 'photo', ['portrait'], 'batumi', 4, 5, 'ქეთი, სანაპიროზე', 'Keti on the shore'],
  ['p12', 'ana-lomidze', 'photo', ['street'], 'batumi', 2, 3, 'ასტრონომიული საათი', 'The astronomical clock'],
  ['p13', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 16, 9, 'ბაგრატის ტაძარი ზემოდან', 'Bagrati Cathedral from above'],
  ['p14', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 1, 1, 'იმერეთის ვენახები', 'Imereti vineyards'],
  ['p15', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 3, 2, 'ოკაცეს კანიონი', 'Okatse Canyon'],
  ['p16', 'levan-tsertsvadze', 'photo', ['drone'], 'kutaisi', 4, 5, 'თეთრი ხიდი, ღამე', 'The White Bridge at night'],
  ['p17', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 4, 5, 'ქართული კერამიკა — კატალოგი', 'Georgian ceramics — catalogue'],
  ['p18', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 2, 3, 'ქსოვილები, AW26', 'Textiles, AW26'],
  ['p19', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 1, 1, 'ხაჭაპური — მენიუს გადაღება', 'Khachapuri — menu shoot'],
  ['p20', 'tamar-japaridze', 'photo', ['commercial'], 'tbilisi', 3, 2, 'კაფე ვაკეში — ინტერიერი', 'A café in Vake — interiors'],
  ['p21', 'davit-makharadze', 'photo', ['wedding'], 'batumi', 3, 2, 'ქორწილი ბოტანიკურ ბაღში', 'Wedding at the Botanical Garden'],
  ['p22', 'davit-makharadze', 'photo', ['drone'], 'batumi', 16, 9, 'მწვანე კონცხი, FPV კადრი', 'Green Cape, an FPV still'],
  ['p23', 'davit-makharadze', 'photo', ['wedding'], 'batumi', 4, 5, 'პირველი ცეკვა', 'First dance'],
  ['p24', 'davit-makharadze', 'photo', ['wedding'], 'batumi', 3, 2, 'გონიოს ციხე, მზის ჩასვლა', 'Gonio Fortress at sunset'],
  ['p25', 'elene-kobakhidze', 'photo', ['portrait'], 'kutaisi', 4, 5, 'ბაბუა გიორგი, ბაღში', 'Grandfather Giorgi in the garden'],
  ['p26', 'elene-kobakhidze', 'photo', ['portrait'], 'kutaisi', 2, 3, 'სამი თაობა', 'Three generations'],
  ['p27', 'elene-kobakhidze', 'photo', ['wedding'], 'kutaisi', 3, 2, 'ნიშნობა, წყალტუბო', 'Engagement, Tskaltubo'],
  ['p28', 'elene-kobakhidze', 'photo', ['portrait'], 'kutaisi', 4, 5, 'ნინო, სახელოსნოში', 'Nino in her workshop'],
  ['p29', 'irakli-gogoladze', 'photo', ['drone'], 'stepantsminda', 16, 9, 'მყინვარწვერი, პირველი შუქი', 'Kazbek at first light'],
  ['p30', 'irakli-gogoladze', 'photo', ['drone'], 'mestia', 3, 2, 'ლატპარის უღელტეხილი', 'Latpari Pass'],
  ['p31', 'irakli-gogoladze', 'photo', ['drone'], 'stepantsminda', 4, 5, 'ჯუთა და ჩაუხის მასივი', 'Juta and the Chaukhi massif'],
  ['p32', 'irakli-gogoladze', 'photo', ['drone'], 'mestia', 3, 2, 'შხარა, ღრუბლებში', 'Shkhara in cloud'],
  ['p33', 'mariam-kharazishvili', 'photo', ['wedding'], 'telavi', 4, 5, 'რთველი, ოქტომბერი', 'Harvest, October'],
  ['p34', 'mariam-kharazishvili', 'photo', ['wedding'], 'telavi', 3, 2, 'ქორწილი ძველ მარანში', 'Wedding in an old marani'],
  ['p35', 'mariam-kharazishvili', 'photo', ['portrait'], 'telavi', 2, 3, 'ნათია, ქვევრთან', 'Natia by the qvevri'],
  ['p36', 'mariam-kharazishvili', 'photo', ['wedding'], 'telavi', 3, 2, 'ალაზნის ველი, საღამო', 'Alazani Valley, evening'],
  ['p37', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 3, 2, 'მშრალი ხიდი, კვირა', 'Dry Bridge, Sunday'],
  ['p38', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 4, 5, 'აბანოთუბანი, ორთქლი', 'Abanotubani, steam'],
  ['p39', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 2, 3, 'ფუნიკულიორი, ბოლო რეისი', 'Funicular, last run'],
  ['p40', 'saba-nozadze', 'photo', ['street'], 'tbilisi', 3, 2, 'მარჯანიშვილის მოედანი, 06:30', 'Marjanishvili Square, 6:30 am'],
];

const bySlug = new Map(CREATORS.map(c => [c.slug, c]));

export const WORKS = ROWS.map(([id, creator, kind, categories, city, w, h, ka, en, duration]) => ({
  id,
  no: (id[0] === 'p' ? 100 + +id.slice(1) : +id.slice(1)).toString().padStart(3, '0'),
  creator: bySlug.get(creator),
  kind,
  categories,
  city,
  w,
  h,
  title: { ka, en },
  tone: TONES[id],
  thumb: img(id, 'sm'),
  src: img(id),
  video: kind === 'video' ? { url: clip(id), duration } : null,
}));

CREATORS.forEach(c => { c.works = WORKS.filter(w => w.creator === c); });

export const FILMS = WORKS.filter(w => w.kind === 'video');
export const UP_CLOSE = ['w07', 'w03', 'w11', 'w23', 'w25', 'w06', 'w15'].map(id => WORKS.find(w => w.id === id));
export const SPOTLIGHT = ['nino-beridze', 'irakli-gogoladze', 'davit-makharadze', 'tamar-japaridze'].map(s => bySlug.get(s));

/* ------------------------------------------------------------ profile data */

export const creatorBySlug = slug => bySlug.get(slug);

// Sample contact details. Numbers are hidden until the visitor asks for them.
const CONTACTS = {
  'nino-beridze':         { phone: '+995 555 11 24 07', instagram: 'nino.beridze.photo' },
  'giorgi-kavtaradze':    { phone: '+995 555 30 18 62', instagram: 'kavtaradze.films' },
  'ana-lomidze':          { phone: '+995 555 47 02 91', instagram: 'ana.lomidze.batumi' },
  'levan-tsertsvadze':    { phone: '+995 555 62 77 13', instagram: 'levan.aerial' },
  'tamar-japaridze':      { phone: '+995 555 08 45 30', instagram: 'tamar.japaridze.studio' },
  'davit-makharadze':     { phone: '+995 555 93 16 48', instagram: 'makharadze.wedding.films' },
  'elene-kobakhidze':     { phone: '+995 555 24 69 05', instagram: 'elene.kobakhidze' },
  'irakli-gogoladze':     { phone: '+995 555 71 33 82', instagram: 'gogoladze.mountains' },
  'mariam-kharazishvili': { phone: '+995 555 56 90 14', instagram: 'mariam.kakheti.weddings' },
  'saba-nozadze':         { phone: '+995 555 15 82 76', instagram: 'saba.streets' },
};

const LANGUAGES = {
  default: ['ka', 'en'],
  'ana-lomidze': ['ka', 'en', 'tr'],
  'davit-makharadze': ['ka', 'en', 'ru'],
  'tamar-japaridze': ['ka', 'en', 'fr'],
};

export const PHOTO_PACKAGES = rate => [
  { id: 'mini', name: { ka: 'მინი სესია', en: 'Mini session' }, price: Math.round(rate * 0.4 / 50) * 50,
    time: { ka: '1 საათი', en: '1 hour' }, delivery: { ka: '5 დღეში', en: 'In 5 days' },
    items: [{ ka: '30 დამუშავებული ფოტო', en: '30 edited photos' }, { ka: 'ერთი ლოკაცია', en: 'One location' }, { ka: 'ონლაინ გალერეა', en: 'Online gallery' }] },
  { id: 'day', featured: true, name: { ka: 'სრული დღე', en: 'Full day' }, price: rate,
    time: { ka: '8 საათამდე', en: 'Up to 8 hours' }, delivery: { ka: '14 დღეში', en: 'In 14 days' },
    items: [{ ka: '300+ დამუშავებული ფოტო', en: '300+ edited photos' }, { ka: 'ორი ლოკაცია', en: 'Two locations' }, { ka: 'პრევიუ 48 საათში', en: 'Preview within 48 hours' }, { ka: 'ბეჭდვის უფლება', en: 'Print rights' }] },
  { id: 'premium', name: { ka: 'პრემიუმი', en: 'Premium' }, price: Math.round(rate * 1.8 / 50) * 50,
    time: { ka: '2 დღე', en: '2 days' }, delivery: { ka: '21 დღეში', en: 'In 21 days' },
    items: [{ ka: 'ორი ფოტოგრაფი', en: 'Two photographers' }, { ka: 'ფირის ფოტოები', en: 'Film photographs' }, { ka: 'ხელნაკეთი ალბომი', en: 'Handmade album' }, { ka: 'წინასწარი სესია', en: 'Pre-shoot session' }] },
];

export const VIDEO_PACKAGES = rate => [
  { id: 'reel', name: { ka: 'რილი', en: 'Reel' }, price: Math.round(rate * 0.3 / 50) * 50,
    time: { ka: '4 საათი', en: '4 hours' }, delivery: { ka: '7 დღეში', en: 'In 7 days' },
    items: [{ ka: '30–60 წამიანი ვერტიკალური ვიდეო', en: '30–60 s vertical video' }, { ka: 'ფერის კორექცია', en: 'Colour grade' }, { ka: 'ლიცენზირებული მუსიკა', en: 'Licensed music' }] },
  { id: 'film', featured: true, name: { ka: 'მოკლე ფილმი', en: 'Short film' }, price: rate,
    time: { ka: 'სრული დღე', en: 'Full day' }, delivery: { ka: '21 დღეში', en: 'In 21 days' },
    items: [{ ka: '3–5 წუთიანი ფილმი', en: '3–5 minute film' }, { ka: 'ტიზერი სოციალური ქსელებისთვის', en: 'Social teaser' }, { ka: 'ორი კამერა', en: 'Two cameras' }, { ka: 'ხმის ჩაწერა', en: 'Location sound' }] },
  { id: 'campaign', name: { ka: 'კამპანია', en: 'Campaign' }, price: Math.round(rate * 2.2 / 50) * 50,
    time: { ka: '2–3 დღე', en: '2–3 days' }, delivery: { ka: '30 დღეში', en: 'In 30 days' },
    items: [{ ka: 'სცენარი და კასტინგი', en: 'Script and casting' }, { ka: 'დრონი და FPV', en: 'Drone and FPV' }, { ka: '4K მასტერი + ვერსიები', en: '4K master + cut-downs' }, { ka: 'ორი რედაქცია', en: 'Two revision rounds' }] },
];

export const GEAR = {
  photographer: [
    ['camera', ['Leica M11', 'Sony α7R V']],
    ['lenses', ['Summilux 35mm f/1.4', 'Sony 85mm f/1.4 GM', 'Sony 24–70mm f/2.8 GM II']],
    ['film', ['Contax T2', 'Kodak Portra 400']],
    ['light', ['Profoto B10X', 'Godox AD200 Pro']],
  ],
  videographer: [
    ['camera', ['Sony FX6', 'Sony FX3']],
    ['lenses', ['Sigma Cine 18–35mm T2', 'Sony 50mm f/1.2 GM']],
    ['drone', ['DJI Inspire 3', 'DJI Avata 2 (FPV)']],
    ['sound', ['Sennheiser MKH 416', 'Zoom F6']],
    ['light', ['Aputure 600d', 'Amaran 200x S']],
  ],
  hybrid: [
    ['camera', ['Sony α7S III', 'Fujifilm GFX 100S']],
    ['drone', ['DJI Mavic 3 Pro', 'DJI Air 3S']],
    ['lenses', ['Sony 16–35mm f/2.8 GM II', 'GF 45mm f/2.8']],
    ['support', ['DJI RS 4 Pro', 'Peak Design Travel Tripod']],
  ],
};

CREATORS.forEach((c, i) => {
  c.contacts = { ...CONTACTS[c.slug], email: `${c.slug.split('-')[0]}@khedi.ge` };
  c.languages = LANGUAGES[c.slug] ?? LANGUAGES.default;
  c.packages = (c.role === 'videographer' ? VIDEO_PACKAGES : PHOTO_PACKAGES)(c.rate);
  c.gear = GEAR[c.role];
  c.response = [2, 4, 1, 6, 3, 2, 12, 5, 3, 8][i];          // typical reply time, hours
  c.cover = c.works.find(w => w.kind === 'photo' && w.w >= w.h) ?? c.works[0];
});
