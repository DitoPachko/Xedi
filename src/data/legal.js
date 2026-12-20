// About, Terms and Privacy. Each page: a lede and sections of
// { h, p: [paragraphs] } in both languages. Plain text only.
import { BRAND } from '../lib/brand';

export const LEGAL_UPDATED = '2026-12-20';

export const LEGAL = {
  about: {
    title: { ka: 'ჩვენ შესახებ', en: 'About' },
    lede: {
      ka: `${BRAND.ka} არის შერჩეული ფოტოგრაფების კატალოგი საქართველოში. აქ ფოტოგრაფს ირჩევ მისი ნამუშევრებით — არა რეკლამით.`,
      en: `${BRAND.en} is a curated catalogue of photographers in Georgia. You choose a photographer by their work, not by their ad budget.`,
    },
    sections: [
      {
        h: { ka: 'რატომ', en: 'Why' },
        p: {
          ka: [
            'საქართველოში კარგი ფოტოგრაფის პოვნა ჯერ კიდევ Instagram-ის უსასრულო გადაფურცვლას და ნაცნობების რეკომენდაციებს ნიშნავს. ფასები დამალულია, პორტფოლიოები — მიმოფანტული.',
            `${BRAND.ka} ამას ერთ ადგილას აგროვებს: თითოეულ ფოტოგრაფს აქვს საკუთარი გვერდი ნამუშევრებით, ფოტოისტორიებით, ფასებით და პირდაპირი კონტაქტით.`,
          ],
          en: [
            'Finding a good photographer in Georgia still means endless Instagram scrolling and asking friends. Prices are hidden and portfolios are scattered.',
            `${BRAND.en} brings it into one place: every photographer has their own page with work, photo stories, rates and direct contact.`,
          ],
        },
      },
      {
        h: { ka: 'როგორ ვარჩევთ', en: 'How we select' },
        p: {
          ka: [
            'ყველა განაცხადს ადამიანი ათვალიერებს. ვუყურებთ სინათლეს, კომპოზიციას, თანმიმდევრულობას და იმას, ჰყავს თუ არა ფოტოგრაფს საკუთარი ხელწერა. ფასიანი ადგილები და „პრემიუმ“ განთავსება არ არსებობს.',
          ],
          en: [
            'A person reviews every application. We look at light, composition, consistency and whether the photographer has a voice of their own. There are no paid placements and no “premium” listings.',
          ],
        },
      },
      {
        h: { ka: 'შუამავლის გარეშე', en: 'No middlemen' },
        p: {
          ka: [
            `კლიენტი ფოტოგრაფს პირდაპირ უკავშირდება — ტელეფონით, WhatsApp-ით, Telegram-ით ან Instagram-ით. ${BRAND.ka} არ იღებს საკომისიოს და არ ერევა შეთანხმებაში.`,
          ],
          en: [
            `Clients reach photographers directly by phone, WhatsApp, Telegram or Instagram. ${BRAND.en} takes no commission and stays out of the deal.`,
          ],
        },
      },
    ],
  },

  terms: {
    title: { ka: 'წესები', en: 'Terms of use' },
    lede: {
      ka: `ეს წესები ეხება ${BRAND.ka}-ის ყველა მომხმარებელს — ვინც ათვალიერებს საიტს და ვინც მასზე პროფილს ქმნის.`,
      en: `These terms apply to everyone who uses ${BRAND.en} — people browsing the site and photographers who create a profile.`,
    },
    sections: [
      {
        h: { ka: '1. სერვისი', en: '1. The service' },
        p: {
          ka: [`${BRAND.ka} არის კატალოგი. ჩვენ არ ვართ ფოტოგრაფების დამსაქმებელი, აგენტი ან შეკვეთის მხარე. ფოტოგრაფსა და კლიენტს შორის ყველა შეთანხმება, გადახდა და დავა მათ შორის რჩება.`],
          en: [`${BRAND.en} is a catalogue. We are not the photographers' employer, agent or a party to any booking. Every agreement, payment and dispute between a photographer and a client stays between them.`],
        },
      },
      {
        h: { ka: '2. ანგარიში', en: '2. Accounts' },
        p: {
          ka: [
            'პროფილის შესაქმნელად უნდა იყო მინიმუმ 18 წლის და მიუთითო ნამდვილი სახელი და საკონტაქტო მონაცემები. ანგარიშის უსაფრთხოებაზე — პაროლის ჩათვლით — პასუხისმგებელი შენ ხარ.',
            'პროფილი საჯაროდ ჩანს მხოლოდ მოდერაციის შემდეგ. შეგვიძლია უარი ვთქვათ განაცხადზე ან მოვხსნათ პროფილი, თუ ის ამ წესებს არღვევს.',
          ],
          en: [
            'To create a profile you must be at least 18 and give your real name and contact details. You are responsible for keeping your account, including your password, secure.',
            'A profile becomes public only after review. We may decline an application or remove a profile that breaks these terms.',
          ],
        },
      },
      {
        h: { ka: '3. შენი ფოტოები', en: '3. Your photos' },
        p: {
          ka: [
            'ატვირთავ მხოლოდ საკუთარ ნამუშევრებს, ან ისეთს, რომლის გამოქვეყნების უფლებაც გაქვს. ფოტოზე გამოსახული ადამიანების თანხმობაზე პასუხისმგებელი ხარ შენ.',
            `საავტორო უფლება შენთან რჩება. ატვირთვით ${BRAND.ka}-ს აძლევ არაექსკლუზიურ, უფასო ნებართვას, აჩვენოს ფოტოები საიტზე და მის გასაზიარებელ ბარათებში, სანამ ისინი შენს პროფილზეა. ფოტოს წაშლისთანავე ნებართვა წყდება.`,
          ],
          en: [
            'Upload only your own work, or work you have the right to publish. You are responsible for consent from the people in your photos.',
            `You keep the copyright. By uploading you give ${BRAND.en} a non-exclusive, free permission to show the photos on the site and in its share cards for as long as they are on your profile. The permission ends when you delete the photo.`,
          ],
        },
      },
      {
        h: { ka: '4. რა არ შეიძლება', en: '4. Not allowed' },
        p: {
          ka: ['სხვისი ნამუშევრების საკუთარად გასაღება; შეუსაბამო ან უკანონო შინაარსი; ყალბი ფასები და შეფასებები; საიტის ავტომატური შეგროვება (scraping) ან მისი მუშაობის შეფერხება.'],
          en: ['Passing off someone else\'s work as your own; explicit or illegal content; fake prices or reviews; scraping the site automatically or disrupting how it works.'],
        },
      },
      {
        h: { ka: '5. პასუხისმგებლობა', en: '5. Liability' },
        p: {
          ka: ['ვცდილობთ, საიტი სწორად და შეუფერხებლად მუშაობდეს, მაგრამ ვერ ვიძლევით გარანტიას. ფოტოგრაფების მიერ მითითებული ფასები და ინფორმაცია მათი პასუხისმგებლობაა.'],
          en: ['We try to keep the site accurate and running, but we cannot guarantee it. Prices and details on a profile are the photographer\'s responsibility.'],
        },
      },
      {
        h: { ka: '6. ცვლილებები', en: '6. Changes' },
        p: {
          ka: ['წესები შეიძლება განახლდეს. მნიშვნელოვან ცვლილებებზე ფოტოგრაფებს ელფოსტით შევატყობინებთ. ეს წესები რეგულირდება საქართველოს კანონმდებლობით.'],
          en: ['These terms may change. We will email photographers about significant changes. These terms are governed by the laws of Georgia.'],
        },
      },
    ],
  },

  privacy: {
    title: { ka: 'კონფიდენციალურობა', en: 'Privacy' },
    lede: {
      ka: 'რა მონაცემებს ვაგროვებთ, რატომ და როგორ შეგიძლია მათი მართვა.',
      en: 'What we collect, why, and how you stay in control of it.',
    },
    sections: [
      {
        h: { ka: 'სტუმრები', en: 'Visitors' },
        p: {
          ka: [
            'საიტის დასათვალიერებლად ანგარიში არ გჭირდება. შენი რჩეული სია, ენა და თემა ინახება მხოლოდ შენს ბრაუზერში და ჩვენთან არ იგზავნება.',
            'ვითვლით, რამდენჯერ ნახეს პროფილი და რამდენჯერ გახსნეს ტელეფონის ნომერი. ეს რიცხვები ანონიმურია — არ ვინახავთ, ვინ ნახა.',
          ],
          en: [
            'You do not need an account to browse. Your shortlist, language and theme are kept only in your browser and are never sent to us.',
            'We count how many times a profile was viewed and how many times its phone number was revealed. These counts are anonymous: we do not store who viewed what.',
          ],
        },
      },
      {
        h: { ka: 'ფოტოგრაფები', en: 'Photographers' },
        p: {
          ka: [
            'ვინახავთ ელფოსტას, სახელს, პროფილის ტექსტებს, საკონტაქტო მონაცემებს, ფასებს და ფოტოებს. ყველაფერი, რასაც პროფილზე წერ, გარდა ელფოსტისა და პაროლისა, საჯაროა მოდერაციის შემდეგ.',
            'ფოტოები ატვირთვამდე, შენსავე ბრაუზერში მუშავდება: იცვლება ზომა და იშლება ყველა მეტამონაცემი, მათ შორის GPS-კოორდინატები. ვინახავთ მხოლოდ კამერის დეტალებს — მოდელს, ობიექტივს, დიაფრაგმას, ექსპოზიციას და ISO-ს — რომ კადრის ქვეშ გამოჩნდეს.',
          ],
          en: [
            'We store your email, name, profile texts, contact details, rates and photos. Everything you put on your profile, except your email and password, is public once approved.',
            'Photos are processed in your own browser before upload: they are resized and all metadata is removed, including GPS location. We keep only the camera details — model, lens, aperture, shutter speed and ISO — so they can be shown under the photo.',
          ],
        },
      },
      {
        h: { ka: 'ვის ვუზიარებთ', en: 'Who we share with' },
        p: {
          ka: ['მონაცემებს არ ვყიდით და რეკლამისთვის არ ვიყენებთ. ისინი ინახება ჰოსტინგისა და მონაცემთა ბაზის პროვაიდერებთან, რომლებიც საიტის მუშაობისთვისაა საჭირო.'],
          en: ['We do not sell data or use it for advertising. It is stored with the hosting and database providers the site needs to run.'],
        },
      },
      {
        h: { ka: 'შენი უფლებები', en: 'Your rights' },
        p: {
          ka: ['ნებისმიერ დროს შეგიძლია პროფილის რედაქტირება, ფოტოების წაშლა ან პროფილის დამალვა. ანგარიშის სრულად წასაშლელად მოგვწერე — 30 დღეში წავშლით ყველა მონაცემს და ფაილს.'],
          en: ['You can edit your profile, delete photos or hide your profile at any time. To delete your account completely, write to us and we will remove all your data and files within 30 days.'],
        },
      },
    ],
  },
};
