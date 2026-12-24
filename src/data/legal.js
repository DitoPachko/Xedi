// About, Terms and Privacy. Each page: a lede and sections of
// { h, p: [paragraphs] } in both languages. Plain text only.
import { BRAND } from '../lib/brand';

export const LEGAL_UPDATED = '2026-12-24';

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
            `კლიენტებისთვის ${BRAND.ka} უფასოა. ფოტოგრაფებს აქვთ გეგმები: „უფასო“ (15 ფოტო, 1 პაკეტი, 1 ალბომი), „ეკონომი“ (10 ₾ თვეში ან 100 ₾ წელიწადში; 50 ფოტო, 3 პაკეტი, 5 ალბომი, თავისუფალი დღეების კალენდარი), „Pro“ (39 ₾ თვეში ან 390 ₾ წელიწადში, ფასდაკლებით 49 ₾-ისა და 490 ₾-ის ნაცვლად; 1000 ფოტო, 6 პაკეტი, 30 ალბომი, კლიენტის მოთხოვნის ფორმა, დეტალური სტატისტიკა, Pro-ს ნიშანი), „Max“ (149 ₾ თვეში ან 1490 ₾ წელიწადში; 10 000 ფოტო, ულიმიტო ალბომები და პაკეტები, პირველი ადგილი სიაში და ფიდში, მთავარ გვერდზე ჩვენება რიგრიგობით, Max-ის ნიშანი; თითო ჟანრში მაქსიმუმ 3 ფოტოგრაფი) და „Studio“ (99 ₾ თვეში ან 990 ₾ წელიწადში; 3 ფოტოგრაფამდე, თითოეულს Pro-ს შესაძლებლობებით). ფასები მოცემულია ლარში. მიმდინარე ფასები და შესაძლებლობები ყოველთვის ჩანს გვერდზე „ფასები“. უფრო მაღალ გეგმაზე გადასვლისას მიმდინარე გეგმის გამოუყენებელი დღეები ახალ გეგმაზე მათი ღირებულების პროპორციულად გადაითვლება.`,
            'გადახდა ხდება საქართველოს ბანკის დაცულ გვერდზე: ბარათით, Apple Pay-ით, Google Pay-ით ან საქართველოს ბანკის აპლიკაციით. ბარათის მონაცემებს ჩვენ ვერ ვხედავთ და არ ვინახავთ: ბარათს, შენი თანხმობით, საქართველოს ბანკი ინახავს. გადახდისთანავე გეგმა ირთვება და კაბინეტში დაინახავ მის ბოლო დღეს.',
            'ფასიანი გეგმა ავტომატურად განახლდება ყოველი პერიოდის (თვის ან წლის) ბოლოს, იმავე ბარათიდან და იმავე თანხით, რაც გადაიხადე. თანხა ჩამოიჭრება გეგმის ბოლო დღის წინა დღეს; ჩამოჭრამდე 3 დღით ადრე ელფოსტით შეგახსენებთ თანხასა და თარიღს. ავტომატური განახლება შეგიძლია ნებისმიერ დროს გააუქმო კაბინეტში: გეგმა გადახდილი პერიოდის ბოლომდე მოქმედებს და მეტი თანხა აღარ ჩამოიჭრება. თუ ჩამოჭრა ვერ მოხერხდა, ყოველდღე ხელახლა ვცდით, სულ 5-ჯერ, და ყოველ ჯერზე ელფოსტით გაცნობებთ. მეხუთე წარუმატებელი ცდის შემდეგ ავტომატური ცდა ჩერდება და ელფოსტით გამოგიგზავნით ბმულს ხელით გადასახდელად. სანამ გადახდა არ შესრულდება, ბოლო დღის შემდეგ პროფილი უფასო გეგმაზე გადადის. არაფერი იშლება: ჩანს პირველი 15 ფოტო, 1 პაკეტი და 1 ალბომი, დანარჩენი შენახულია და გეგმის განახლებისთანავე ისევ გამოჩნდება.',
            'გეგმა ცვლის ფოტოგრაფის ადგილს საიტზე: სიაში ჯერ Max-ის ფოტოგრაფები ჩანან, შემდეგ Pro, ეკონომი და ბოლოს უფასო პროფილები. Max-ის ფოტოგრაფების რამდენიმე ფოტო ნამუშევრების დასაწყისშიც ჩანს.',
            'რეგისტრაციისას ყველა პროფილი ავტომატურ ბმულს იღებს. საკუთარი ბმულის არჩევა და Instagram-ის გასაზიარებელი ბარათები Pro და Max გეგმებზეა. გეგმის დასრულების შემდეგაც არჩეული ბმული რჩება, მაგრამ მისი შეცვლა აღარ შეიძლება.',
            'გამოწერის გაუქმებისა და თანხის დაბრუნების წესი აღწერილია მე-6 პუნქტში.',
            'ფასები შეიძლება შეიცვალოს. ცვლილება არ ეხება უკვე გადახდილ პერიოდს და არც შენს ავტომატურ განახლებას: ის იმავე თანხით გრძელდება, სანამ არ გააუქმებ ან გეგმას არ შეცვლი.',
          ],
          en: [
            `${BRAND.en} is free for clients. Photographers have these plans: Free (15 photos, 1 package, 1 album), Economy (10 ₾ a month or 100 ₾ a year; 50 photos, 3 packages, 5 albums, a free-days calendar), Pro (39 ₾ a month or 390 ₾ a year, on sale from 49 ₾ and 490 ₾; 1,000 photos, 6 packages, 30 albums, the client request form, detailed statistics, a Pro badge), Max (149 ₾ a month or 1,490 ₾ a year; 10,000 photos, unlimited albums and packages, first place in the list and the feed, shown on the home page in rotation, a Max badge; at most 3 photographers per genre) and Studio (99 ₾ a month or 990 ₾ a year; up to 3 photographers, each with Pro features). Prices are in Georgian lari. Current prices and features are always on the Pricing page. When moving up to a higher plan, the unused days of the current plan carry over to the new one in proportion to their value.`,
            'Payment is made on the Bank of Georgia\'s secure page: by card, Apple Pay, Google Pay or the Bank of Georgia app. We never see or store card details: with your consent, the Bank of Georgia keeps the card. The plan switches on as soon as the payment goes through, and your dashboard shows its last day.',
            'Paid plans renew automatically at the end of each period (month or year), from the same card and for the same amount you paid. The charge is made the day before the plan\'s last day; we email you the amount and date 3 days before. You can cancel automatic renewal in your dashboard at any time: the plan stays on until the end of the paid period and nothing more is charged. If a charge fails we try again every day, 5 times in all, and email you each time. After the fifth failed try the automatic attempts stop and we email you a link to pay by hand. Until a payment goes through, after the last day the profile moves to Free. Nothing is deleted: the first 15 photos, 1 package and 1 album stay visible, and the rest are kept and shown again as soon as the plan is renewed.',
            'Your plan sets where you appear: Max photographers are listed first, then Pro, Economy and finally free pages. A few photos of Max photographers also lead the works feed.',
            'Every page gets an automatic link at sign-up. Choosing your own link and the share cards for Instagram come with Pro and Max. When the plan ends, the chosen link stays, but it can no longer be changed.',
            'How to cancel a subscription and when money is refunded is set out in section 6.',
            'Prices may change. A change never affects a period already paid for, nor your automatic renewal: it continues for the same amount until you cancel or change plan.',
          ],
        },
      },
      {
        h: { ka: '6. გამოწერის გაუქმება და თანხის დაბრუნება', en: '6. Cancellation and refunds' },
        p: {
          ka: [
            'გამოწერა შეგიძლია გააუქმო ნებისმიერ დროს: კაბინეტში, გადახდების ბლოკის ბოლოში, ღილაკით „გამოწერის გაუქმება“, ან მოგვწერე ელფოსტაზე (მე-9 პუნქტი). გაუქმება საფასურს არ მოითხოვს.',
            'გაუქმების შემდეგ გეგმა გადახდილი პერიოდის ბოლო დღემდე მოქმედებს და მეტი თანხა აღარ ჩამოიჭრება. შემდეგ პროფილი უფასო გეგმაზე გადადის. არაფერი იშლება: ფოტოები, პაკეტები და ალბომები შენახულია და გეგმის განახლებისთანავე ისევ გამოჩნდება.',
            'უკვე დაწყებული პერიოდის საფასური არ ბრუნდება, არც ნაწილობრივ, მათ შორის ვადამდე გაუქმებისას ან პროფილის მოხსნისას წესების დარღვევის გამო.',
            'თანხას სრულად ვაბრუნებთ, თუ: ტექნიკური შეცდომის გამო გეგმა გადახდის შემდეგ არ ჩაირთო და ვერ ჩავრთეთ; ერთი და იგივე პერიოდი ორჯერ გადაიხადე; ან თანხა გამოწერის გაუქმების შემდეგ ჩამოიჭრა.',
            'დაბრუნების მოთხოვნა გამოგვიგზავნე ელფოსტით გადახდიდან 14 დღის განმავლობაში, მიუთითე პროფილის ელფოსტა და გადახდის თარიღი. მოთხოვნას 5 სამუშაო დღეში განვიხილავთ. თანხა ბრუნდება იმავე ბარათზე საქართველოს ბანკის მეშვეობით; ანგარიშზე ასახვის დრო ბანკზეა დამოკიდებული და, როგორც წესი, 10 სამუშაო დღემდეა.',
          ],
          en: [
            'You can cancel your subscription at any time: in your dashboard, at the bottom of the payments block, with the "Cancel subscription" button, or by writing to us by email (section 9). Cancelling is free.',
            'After you cancel, the plan stays on until the last day of the paid period and nothing more is charged. Then the profile moves to Free. Nothing is deleted: photos, packages and albums are kept and shown again as soon as the plan is renewed.',
            'The fee for a period that has already started is not refunded, in full or in part, including when you cancel early or a profile is removed for breaking these terms.',
            'We refund in full if: because of a technical error the plan did not switch on after payment and we could not switch it on; you paid twice for the same period; or you were charged after cancelling your subscription.',
            'Send a refund request by email within 14 days of the payment, with your profile email and the payment date. We review it within 5 working days. The money goes back to the same card through the Bank of Georgia; how long it takes to show depends on your bank and is usually up to 10 working days.',
          ],
        },
      },
      {
        h: { ka: '7. პასუხისმგებლობა', en: '7. Liability' },
        p: {
          ka: ['ვცდილობთ, საიტი სწორად და შეუფერხებლად მუშაობდეს, მაგრამ ვერ ვიძლევით გარანტიას. ფოტოგრაფების მიერ მითითებული ფასები და ინფორმაცია მათი პასუხისმგებლობაა.'],
          en: ['We try to keep the site accurate and running, but we cannot guarantee it. Prices and details on a profile are the photographer\'s responsibility.'],
        },
      },
      {
        h: { ka: '8. ცვლილებები', en: '8. Changes' },
        p: {
          ka: ['წესები შეიძლება განახლდეს. მნიშვნელოვან ცვლილებებზე ფოტოგრაფებს ელფოსტით შევატყობინებთ. ეს წესები რეგულირდება საქართველოს კანონმდებლობით.'],
          en: ['These terms may change. We will email photographers about significant changes. These terms are governed by the laws of Georgia.'],
        },
      },
      {
        h: { ka: '9. მომსახურების მიმწოდებელი და კონტაქტი', en: '9. Service provider and contact' },
        p: {
          ka: [
            `${BRAND.ka}-ის მომსახურებას აწვდის ინდივიდუალური მეწარმე ნიკოლოზ ძანძავა.`,
            'საიდენტიფიკაციო კოდი: 62001043962',
            'მისამართი: ალექსანდრე ყაზბეგის გამზირი 32ა, თბილისი, საქართველო',
            'ტელეფონი: +995 577 22 09 33',
            'ელფოსტა: photohubgeo@gmail.com',
          ],
          en: [
            `${BRAND.en} is provided by Individual Entrepreneur Nikoloz Dzandzava.`,
            'Identification code: 62001043962',
            'Address: 32a Alexander Kazbegi Avenue, Tbilisi, Georgia',
            'Phone: +995 577 22 09 33',
            'Email: photohubgeo@gmail.com',
          ],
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
            'ვინახავთ ელფოსტას, სახელს, პროფილის ტექსტებს, საკონტაქტო მონაცემებს, ფასებს და ფოტოებს. პაროლს ვინახავთ მხოლოდ დაშიფრული სახით. Google-ით შესვლისას Google-ისგან ვიღებთ მხოლოდ სახელს და ელფოსტას.',
            'ყველაფერი, რასაც პროფილზე წერ, საჯაროდ ჩანს გამოქვეყნებისთანავე. საჯარო არ არის ანგარიშის ელფოსტა და პაროლი; საკონტაქტო ელფოსტა ჩანს მხოლოდ მაშინ, თუ თავად მიუთითებ.',
            'თუ ფასიან გეგმას იძენ, ვინახავთ გეგმას, მის ბოლო დღეს და გადახდის ჩანაწერს (თანხა, თარიღი, გადამხდელის სახელი), რადგან ეს საბუღალტრო აღრიცხვისთვისაა საჭირო. გადახდას საქართველოს ბანკი ამუშავებს: ბარათის მონაცემები ჩვენამდე არ მოდის და არ ვინახავთ.',
            'ფოტოები ატვირთვამდე შენსავე ბრაუზერში მუშავდება: იცვლება ზომა და იშლება ყველა მეტამონაცემი, მათ შორის GPS-კოორდინატები. ვინახავთ მხოლოდ კამერის დეტალებს (მოდელი, ობიექტივი, დიაფრაგმა, ექსპოზიცია, ISO), რომ კადრის ქვეშ გამოჩნდეს.',
            'სიახლეების წერილებს (ახალი შესაძლებლობები, რჩევები, შეთავაზებები) ვუგზავნით მხოლოდ მათ, ვინც ამაზე თანხმობა მოგვცა რეგისტრაციისას ან პროფილის პარამეტრებში. თანხმობის გაუქმება ნებისმიერ დროს შეიძლება იმავე პარამეტრებიდან. ანგარიშთან, გადახდასა და მოთხოვნებთან დაკავშირებული წერილები ამაზე არ არის დამოკიდებული.',
          ],
          en: [
            'We store your email, name, profile texts, contact details, rates and photos. Your password is stored only in encrypted form. When you sign in with Google, we receive only your name and email from Google.',
            'Everything you put on your profile is public as soon as it is published. Your account email and password are never public; a contact email shows only if you add one yourself.',
            'If you buy a paid plan, we keep the plan, its last day and the payment record (amount, date, payer\'s name), because accounting requires it. Payments are processed by the Bank of Georgia: card details never reach us and we do not store them.',
            'Photos are processed in your own browser before upload: they are resized and all metadata is removed, including GPS location. We keep only the camera details (model, lens, aperture, shutter speed, ISO), so they can be shown under the photo.',
            'We send newsletters (new features, tips, offers) only to those who agreed to it when signing up or in their profile settings. You can withdraw that consent at any time in the same settings. Emails about your account, payments and requests do not depend on it.',
          ],
        },
      },
      {
        h: { ka: 'ქუქი-ფაილები და ბრაუზერი', en: 'Cookies and your browser' },
        p: {
          ka: ['სარეკლამო ან მეთვალყურე ქუქი-ფაილებს არ ვიყენებთ. ბრაუზერში ინახება მხოლოდ ის, რაც საიტის მუშაობას სჭირდება: შენი რჩეული სია, ენა, თემა და, თუ შესული ხარ, შესვლის ჩანაწერი, რომ ყოველ ჯერზე პაროლი არ შეიყვანო.'],
          en: ['We use no advertising or tracking cookies. Your browser keeps only what the site needs to work: your shortlist, language, theme and, if you are signed in, your sign-in session, so you do not have to enter your password every time.'],
        },
      },
      {
        h: { ka: 'ვის ვუზიარებთ', en: 'Who we share with' },
        p: {
          ka: [
            'მონაცემებს არ ვყიდით და რეკლამისთვის არ ვიყენებთ. მათ ვუზიარებთ მხოლოდ იმ კომპანიებს, რომელთა მეშვეობითაც საიტი მუშაობს: Vercel (ჰოსტინგი და საიტის სტატისტიკა), Supabase (მონაცემთა ბაზა და ფაილები), Resend (შეტყობინების წერილები), საქართველოს ბანკი (გადახდები) და Google (თუ Google-ით შედიხარ).',
            'ზოგი მათგანი მონაცემებს საქართველოს ფარგლებს გარეთ ინახავს და იცავს საკუთარი, საერთაშორისო სტანდარტის წესებით. მონაცემებს სახელმწიფო ორგანოს გადავცემთ მხოლოდ კანონით გათვალისწინებულ შემთხვევაში.',
          ],
          en: [
            'We do not sell data or use it for advertising. We share it only with the companies the site runs on: Vercel (hosting and site statistics), Supabase (database and files), Resend (notification emails), the Bank of Georgia (payments) and Google (if you sign in with Google).',
            'Some of them store data outside Georgia and protect it under their own rules, which follow international standards. We give data to a public authority only where the law requires it.',
          ],
        },
      },
      {
        h: { ka: 'რამდენ ხანს ვინახავთ', en: 'How long we keep it' },
        p: {
          ka: ['ანგარიშის მონაცემებს და ფოტოებს ვინახავთ, სანამ ანგარიში არსებობს. ანგარიშის წაშლიდან 30 დღეში ვშლით ყველა მონაცემს და ფაილს. გადახდის ჩანაწერებს ვინახავთ იმ ვადით, რასაც საქართველოს საგადასახადო კანონმდებლობა მოითხოვს.'],
          en: ['We keep account data and photos for as long as the account exists. Within 30 days of the account being deleted we remove all its data and files. Payment records are kept for as long as Georgian tax law requires.'],
        },
      },
      {
        h: { ka: 'შენი უფლებები', en: 'Your rights' },
        p: {
          ka: [
            'შეგიძლია მოითხოვო შენი მონაცემების ნახვა, გასწორება ან წაშლა. პროფილის რედაქტირება და ფოტოების წაშლა კაბინეტიდანაც შეგიძლია. პროფილის დასამალად ან ანგარიშის სრულად წასაშლელად მოგვწერე ელფოსტაზე: მოთხოვნას 30 დღეში შევასრულებთ.',
            'თუ ფიქრობ, რომ შენს მონაცემებს არასწორად ვამუშავებთ, შეგიძლია მიმართო პერსონალური მონაცემების დაცვის სამსახურს. მონაცემებზე პასუხისმგებელია მომსახურების მიმწოდებელი, რომლის მონაცემებიც წესების მე-9 პუნქტშია.',
          ],
          en: [
            'You can ask to see, correct or delete your data. You can also edit your profile and delete photos yourself in your dashboard. To hide your profile or delete your account completely, write to us by email: we will do it within 30 days.',
            'If you think we handle your data wrongly, you can complain to Georgia\'s Personal Data Protection Service. The data controller is the service provider named in section 9 of the Terms.',
          ],
        },
      },
    ],
  },
};
