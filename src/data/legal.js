// About, Terms and Privacy. Each page: a lede and sections of
// { h, p: [paragraphs] } in both languages. Plain text only.
import { BRAND } from '../lib/brand';

export const LEGAL_UPDATED = '2026-12-21';

export const LEGAL = {
  about: {
    title: { ka: 'ჩვენ შესახებ', en: 'About' },
    lede: {
      ka: `${BRAND.ka} არის ფოტოგრაფებისა და მათი კლიენტების პლატფორმა საქართველოში. კლიენტები აქ პოულობენ ფოტოგრაფს, ფოტოგრაფებს კი აქვთ საკუთარი, მოწესრიგებული სივრცე.`,
      en: `${BRAND.en} is a platform for photographers and their clients in Georgia. Clients find a photographer here, and photographers get a tidy space of their own.`,
    },
    sections: [
      {
        h: { ka: 'რატომ', en: 'Why' },
        p: {
          ka: [
            'საქართველოში კარგი ფოტოგრაფის პოვნა ჯერ კიდევ Instagram-ის უსასრულო გადაფურცვლას და ნაცნობების რეკომენდაციებს ნიშნავს. ფასები დამალულია, პორტფოლიოები კი მიმოფანტული.',
            `${BRAND.ka} ამას ერთ ადგილას აგროვებს: თითოეულ ფოტოგრაფს აქვს საკუთარი გვერდი ნამუშევრებით, ფასებით და პირდაპირი კონტაქტით.`,
          ],
          en: [
            'Finding a good photographer in Georgia still means endless Instagram scrolling and asking friends. Prices are hidden and portfolios are scattered.',
            `${BRAND.en} brings it into one place: every photographer has their own page with work, rates and direct contact.`,
          ],
        },
      },
      {
        h: { ka: 'კლიენტებისთვის', en: 'For clients' },
        p: {
          ka: [
            'ეძებ ფოტოგრაფს ქორწილისთვის, პორტრეტისთვის, ბიზნესისთვის თუ სხვა გადაღებისთვის? აქ ნახავ ნამუშევრებს ალბომებად, ფასებსა და პაკეტებს, თავისუფალ დღეებსა და სხვა კლიენტების შეფასებებს. ფოტოგრაფს პირდაპირ უკავშირდები. ეს შენთვის ყოველთვის უფასოა.',
          ],
          en: [
            'Looking for a photographer for a wedding, a portrait, your business or any other shoot? Here you see their work in albums, rates and packages, free dates and other clients’ reviews. You contact the photographer directly. It is always free for you.',
          ],
        },
      },
      {
        h: { ka: 'ფოტოგრაფებისთვის', en: 'For photographers' },
        p: {
          ka: [
            'შენი გვერდი ერთ ბმულზე: პორტფოლიო ალბომებად, ფასები და პაკეტები, ტექნიკა, დაკავებული დღეები და კონტაქტი. ბმულს უგზავნი კლიენტებს და დებ Instagram-ზე, კლიენტები კი თავად გპოულობენ ჟანრისა და ქალაქის მიხედვით.',
          ],
          en: [
            'Your page at one link: your portfolio in albums, rates and packages, gear, booked dates and contacts. Send the link to clients and put it on Instagram, and clients find you by genre and city.',
          ],
        },
      },
      {
        h: { ka: 'შუამავლის გარეშე', en: 'No middlemen' },
        p: {
          ka: [
            `კლიენტი ფოტოგრაფს პირდაპირ უკავშირდება: ტელეფონით, WhatsApp-ით, Telegram-ით ან Instagram-ით. ${BRAND.ka} არ ერევა მათ შეთანხმებაში.`,
          ],
          en: [
            `Clients reach photographers directly by phone, WhatsApp, Telegram or Instagram. ${BRAND.en} stays out of the deal.`,
          ],
        },
      },
    ],
  },

  terms: {
    title: { ka: 'წესები', en: 'Terms of use' },
    lede: {
      ka: `ეს წესები ეხება ${BRAND.ka}-ის ყველა მომხმარებელს: ვინც ათვალიერებს საიტს და ვინც მასზე პროფილს ქმნის.`,
      en: `These terms apply to everyone who uses ${BRAND.en}: people browsing the site and photographers who create a profile.`,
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
            'პროფილის შესაქმნელად უნდა იყო მინიმუმ 18 წლის და მიუთითო ნამდვილი სახელი და საკონტაქტო მონაცემები. ანგარიშის უსაფრთხოებაზე, პაროლის ჩათვლით, პასუხისმგებელი შენ ხარ.',
            'შევსებული პროფილი საჯაროდ ჩანს გამოქვეყნებისთანავე. შეგვიძლია დავმალოთ ან მოვხსნათ პროფილი, თუ ის ამ წესებს არღვევს.',
          ],
          en: [
            'To create a profile you must be at least 18 and give your real name and contact details. You are responsible for keeping your account, including your password, secure.',
            'A complete profile becomes public as soon as it is published. We may hide or remove a profile that breaks these terms.',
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
        h: { ka: '5. ფასიანი გეგმები', en: '5. Paid plans' },
        p: {
          ka: [
            `კლიენტებისთვის ${BRAND.ka} უფასოა. ფოტოგრაფებს აქვთ გეგმები: „უფასო“ (15 ფოტო, 1 პაკეტი, 1 ალბომი), „სტანდარტი“ (10 ₾ თვეში ან 100 ₾ წელიწადში; 50 ფოტო, 3 პაკეტი, 5 ალბომი, თავისუფალი დღეების კალენდარი), „Pro“ (20 ₾ თვეში ან 200 ₾ წელიწადში, ფასდაკლებით 39 ₾-ისა და 390 ₾-ის ნაცვლად; 1000 ფოტო, 6 პაკეტი, 30 ალბომი, კლიენტის მოთხოვნის ფორმა, დეტალური სტატისტიკა, Pro-ს ნიშანი), „Max“ (149 ₾ თვეში ან 1490 ₾ წელიწადში; 10 000 ფოტო, ულიმიტო ალბომები და პაკეტები, პირველი ადგილი სიაში და ფიდში, მთავარ გვერდზე ჩვენება რიგრიგობით, Max-ის ნიშანი; თითო ჟანრში მაქსიმუმ 3 ფოტოგრაფი) და „Studio“ (99 ₾ თვეში ან 990 ₾ წელიწადში; 3 ფოტოგრაფამდე, თითოეულს Pro-ს შესაძლებლობებით). ფასები მოცემულია ლარში. მიმდინარე ფასები და შესაძლებლობები ყოველთვის ჩანს გვერდზე „ფასები“. უფრო მაღალ გეგმაზე გადასვლისას მიმდინარე გეგმის გამოუყენებელი დღეები ახალ გეგმაზე მათი ღირებულების პროპორციულად გადაითვლება.`,
            'გადახდა ხდება საქართველოს ბანკის დაცულ გვერდზე: ბარათით, Apple Pay-ით, Google Pay-ით ან საქართველოს ბანკის აპლიკაციით. ბარათის მონაცემებს ჩვენ ვერ ვხედავთ და არ ვინახავთ: ბარათს, შენი თანხმობით, საქართველოს ბანკი ინახავს. გადახდისთანავე გეგმა ირთვება და კაბინეტში დაინახავ მის ბოლო დღეს.',
            'ფასიანი გეგმა ავტომატურად განახლდება ყოველი პერიოდის (თვის ან წლის) ბოლოს, იმავე ბარათიდან, იმ დროს მოქმედი ფასით. ჩამოჭრამდე 3 დღით ადრე ელფოსტით შეგახსენებთ თანხასა და თარიღს. ავტომატური განახლება შეგიძლია ნებისმიერ დროს გააუქმო კაბინეტში: გეგმა გადახდილი პერიოდის ბოლომდე მოქმედებს და მეტი თანხა აღარ ჩამოიჭრება. თუ ჩამოჭრა ვერ მოხერხდა, ერთხელ კიდევ ვცდით, შემდეგ კი ელფოსტით გამოგიგზავნით ბმულს ხელით გადასახდელად. თუ არ გადაიხდი, ბოლო დღის შემდეგ პროფილი უფასო გეგმაზე გადადის. არაფერი იშლება: ჩანს პირველი 15 ფოტო, 1 პაკეტი და 1 ალბომი, დანარჩენი შენახულია და გეგმის განახლებისთანავე ისევ გამოჩნდება.',
            'პირველ 50 ფოტოგრაფს შეუძლია Pro-ს პირველი თვე სტანდარტის ფასად, 10 ₾-ად აიღოს, ერთხელ, მხოლოდ ინდივიდუალურ Pro გეგმაზე. მომდევნო თვიდან გეგმა ავტომატურად გრძელდება მიმდინარე ფასად (20 ₾), თუ მანამდე არ გააუქმებ.',
            'გეგმა ცვლის ფოტოგრაფის ადგილს საიტზე: სიაში ჯერ Max-ის ფოტოგრაფები ჩანან, შემდეგ Pro, სტანდარტი და ბოლოს უფასო პროფილები. Max-ის ფოტოგრაფების რამდენიმე ფოტო ნამუშევრების დასაწყისშიც ჩანს.',
            'გადახდილი თანხა არ ბრუნდება, მათ შორის გეგმის ვადამდე გაუქმებისას ან პროფილის მოხსნისას წესების დარღვევის გამო. თუ ტექნიკური შეცდომის გამო გეგმა გადახდის შემდეგ არ ჩაირთო ან ერთი და იგივე პერიოდი ორჯერ გადაიხადე, მოგვწერე: გეგმას ჩავრთავთ, ზედმეტ გადახდას კი დამატებით პერიოდად დაგიმატებთ.',
            'ფასები შეიძლება შეიცვალოს. ცვლილება არ ეხება უკვე გადახდილ პერიოდს. ავტომატური განახლებისას ახალ ფასზე ელფოსტით წინასწარ შეგატყობინებთ, რომ თუ გინდა, განახლება მანამდე გააუქმო.',
          ],
          en: [
            `${BRAND.en} is free for clients. Photographers have these plans: Free (15 photos, 1 package, 1 album), Standard (10 ₾ a month or 100 ₾ a year; 50 photos, 3 packages, 5 albums, a free-days calendar), Pro (20 ₾ a month or 200 ₾ a year, on sale from 39 ₾ and 390 ₾; 1,000 photos, 6 packages, 30 albums, the client request form, detailed statistics, a Pro badge), Max (149 ₾ a month or 1,490 ₾ a year; 10,000 photos, unlimited albums and packages, first place in the list and the feed, shown on the home page in rotation, a Max badge; at most 3 photographers per genre) and Studio (99 ₾ a month or 990 ₾ a year; up to 3 photographers, each with Pro features). Prices are in Georgian lari. Current prices and features are always on the Pricing page. When moving up to a higher plan, the unused days of the current plan carry over to the new one in proportion to their value.`,
            'Payment is made on the Bank of Georgia\'s secure page: by card, Apple Pay, Google Pay or the Bank of Georgia app. We never see or store card details: with your consent, the Bank of Georgia keeps the card. The plan switches on as soon as the payment goes through, and your dashboard shows its last day.',
            'Paid plans renew automatically at the end of each period (month or year), from the same card, at the price in force at that time. We email you the amount and date 3 days before the charge. You can cancel automatic renewal in your dashboard at any time: the plan stays on until the end of the paid period and nothing more is charged. If a charge fails we try once more, then email you a link to pay by hand. If you don\'t pay, after the last day the profile moves to Free. Nothing is deleted: the first 15 photos, 1 package and 1 album stay visible, and the rest are kept and shown again as soon as the plan is renewed.',
            'The first 50 photographers can take their first month of Pro for the price of Standard, 10 ₾, once, on the individual Pro plan only. From the next month the plan renews automatically at the current price (20 ₾) unless you cancel before then.',
            'Your plan sets where you appear: Max photographers are listed first, then Pro, Standard and finally free pages. A few photos of Max photographers also lead the works feed.',
            'Payments are not refunded, including when a plan is cancelled before its end or a profile is removed for breaking these terms. If, because of a technical error, a plan did not switch on after payment or you paid twice for the same period, write to us: we will switch the plan on and add the extra payment as additional time.',
            'Prices may change. A change never affects a period already paid for. Before an automatic renewal at a new price we will email you in advance, so you can cancel first if you wish.',
          ],
        },
      },
      {
        h: { ka: '6. პასუხისმგებლობა', en: '6. Liability' },
        p: {
          ka: ['ვცდილობთ, საიტი სწორად და შეუფერხებლად მუშაობდეს, მაგრამ ვერ ვიძლევით გარანტიას. ფოტოგრაფების მიერ მითითებული ფასები და ინფორმაცია მათი პასუხისმგებლობაა.'],
          en: ['We try to keep the site accurate and running, but we cannot guarantee it. Prices and details on a profile are the photographer\'s responsibility.'],
        },
      },
      {
        h: { ka: '7. ცვლილებები', en: '7. Changes' },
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
            'ვითვლით, რამდენჯერ ნახეს პროფილი და რამდენჯერ გახსნეს ტელეფონის ნომერი. ეს რიცხვები ანონიმურია: არ ვინახავთ, ვინ ნახა.',
            'საიტის საერთო სტატისტიკისთვის (რამდენი სტუმარი გვყავს, რომელი გვერდები ნახეს, რომელი ქვეყნიდან) ვიყენებთ Vercel Web Analytics-ს. ის ქუქი-ფაილებს არ იყენებს და სტუმრებს პირადად არ ცნობს.',
            'თუ ფოტოგრაფს მოთხოვნას ან შეფასებას უგზავნი, ვინახავთ შენს მიერ ჩაწერილ სახელს, კონტაქტს და ტექსტს. მოთხოვნას ხედავს მხოლოდ ის ფოტოგრაფი; შეფასება შემოწმების შემდეგ ჩანს პროფილზე, მხოლოდ სახელით.',
          ],
          en: [
            'You do not need an account to browse. Your shortlist, language and theme are kept only in your browser and are never sent to us.',
            'We count how many times a profile was viewed and how many times its phone number was revealed. These counts are anonymous: we do not store who viewed what.',
            'For overall site statistics (how many visitors, which pages, which countries) we use Vercel Web Analytics. It uses no cookies and does not identify individual visitors.',
            'If you send a photographer a request or a review, we keep the name, contact and text you wrote. A request is seen only by that photographer; a review appears on the profile, with your name only, once it has been checked.',
          ],
        },
      },
      {
        h: { ka: 'ფოტოგრაფები', en: 'Photographers' },
        p: {
          ka: [
            'ვინახავთ ელფოსტას, სახელს, პროფილის ტექსტებს, საკონტაქტო მონაცემებს, ფასებს და ფოტოებს. ყველაფერი, რასაც პროფილზე წერ, გარდა ელფოსტისა და პაროლისა, საჯაროა მოდერაციის შემდეგ.',
            'თუ ფასიან გეგმას იძენ, ვინახავთ გეგმას, მის ბოლო დღეს და გადახდის ჩანაწერს (თანხა, თარიღი, გადამხდელის სახელი), რადგან ეს საბუღალტრო აღრიცხვისთვისაა საჭირო. ბარათის მონაცემებს არ ვინახავთ.',
            'ფოტოები ატვირთვამდე, შენსავე ბრაუზერში მუშავდება: იცვლება ზომა და იშლება ყველა მეტამონაცემი, მათ შორის GPS-კოორდინატები. ვინახავთ მხოლოდ კამერის დეტალებს, მოდელს, ობიექტივს, დიაფრაგმას, ექსპოზიციას და ISO-ს, რომ კადრის ქვეშ გამოჩნდეს.',
          ],
          en: [
            'We store your email, name, profile texts, contact details, rates and photos. Everything you put on your profile, except your email and password, is public once approved.',
            'If you buy a paid plan, we keep the plan, its last day and the payment record (amount, date, payer\'s name), because accounting requires it. We never store card details.',
            'Photos are processed in your own browser before upload: they are resized and all metadata is removed, including GPS location. We keep only the camera details: model, lens, aperture, shutter speed and ISO, so they can be shown under the photo.',
          ],
        },
      },
      {
        h: { ka: 'ვის ვუზიარებთ', en: 'Who we share with' },
        p: {
          ka: ['მონაცემებს არ ვყიდით და რეკლამისთვის არ ვიყენებთ. ისინი ინახება ჰოსტინგისა და მონაცემთა ბაზის პროვაიდერებთან, რომლებიც საიტის მუშაობისთვისაა საჭირო. შეტყობინების წერილებს ვაგზავნით Resend-ის მეშვეობით.'],
          en: ['We do not sell data or use it for advertising. It is stored with the hosting and database providers the site needs to run. Notification emails are sent through Resend.'],
        },
      },
      {
        h: { ka: 'შენი უფლებები', en: 'Your rights' },
        p: {
          ka: ['ნებისმიერ დროს შეგიძლია პროფილის რედაქტირება, ფოტოების წაშლა ან პროფილის დამალვა. ანგარიშის სრულად წასაშლელად მოგვწერე, 30 დღეში წავშლით ყველა მონაცემს და ფაილს.'],
          en: ['You can edit your profile, delete photos or hide your profile at any time. To delete your account completely, write to us and we will remove all your data and files within 30 days.'],
        },
      },
    ],
  },
};
