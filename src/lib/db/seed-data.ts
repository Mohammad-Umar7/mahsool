/**
 * Demo data. Everything here is invented and flagged `isDemo`, and the site
 * shows a "Demo farm" chip wherever it appears. Real pilot farms from Liwa are
 * added through the farmer voice link and replace these.
 *
 * Demo customers use example.com addresses and +971 50 000 00xx numbers, and
 * the outbox refuses to message any demo customer.
 */
import type { DateStage } from "@/lib/domain/dates";

export type SeedProduct = {
  key: string;
  kind: "dates" | "syrup" | "honey" | "craft" | "sweet" | "other";
  variety?: string;
  stage?: DateStage;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  unitEn: string;
  unitAr: string;
  weightGrams?: number;
  priceAed: number;
  stock: number;
};

export type SeedFarm = {
  key: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  village: string;
  taglineEn: string;
  taglineAr: string;
  storyEn: string;
  storyAr: string;
  farmerName: string;
  voiceToken: string;
  stallCode: string;
  palmCount: number;
  foundedYear: number;
  sceneSeed: number;
  deliveryAed: number;
  products: SeedProduct[];
};

export const SEED_FARMS: SeedFarm[] = [
  {
    key: "dabbas",
    slug: "bayt-al-dabbas",
    nameEn: "Bayt Al Dabbas",
    nameAr: "بيت الدبّاس",
    village: "mezairaa",
    taglineEn: "A family grove at the edge of Mezaira'a.",
    taglineAr: "نخيل العائلة على طرف مزيرعة.",
    storyEn:
      "Three generations have watered these palms. The grove is small enough that every tree has a name, and the dates are still sorted by hand in the shade of the areesh.",
    storyAr:
      "ثلاثة أجيال سقت هذا النخيل. المزرعة صغيرة حتى صار لكل نخلة اسم، وما زال التمر يُفرز باليد في ظل العريش.",
    farmerName: "بو راشد",
    voiceToken: "demo-voice-bayt-al-dabbas",
    stallCode: "dabbas",
    palmCount: 320,
    foundedYear: 1978,
    sceneSeed: 11,
    deliveryAed: 25,
    products: [
      {
        key: "dabbas-1kg",
        kind: "dates",
        variety: "dabbas",
        stage: "tamr",
        nameEn: "Dabbas dates",
        nameAr: "تمر دبّاس",
        descriptionEn: "Small, honeyed and sorted by hand. The date this grove is known for.",
        descriptionAr: "حبة صغيرة بحلاوة العسل، مفروزة باليد. التمر الذي تُعرف به هذه المزرعة.",
        unitEn: "1 kg box",
        unitAr: "علبة ١ كجم",
        weightGrams: 1000,
        priceAed: 45,
        stock: 60,
      },
      {
        key: "khalas-1kg",
        kind: "dates",
        variety: "khalas",
        stage: "tamr",
        nameEn: "Khalas dates",
        nameAr: "تمر خلاص",
        descriptionEn: "Soft and caramel-sweet, from the oldest rows in the grove.",
        descriptionAr: "طري بطعم الكراميل، من أقدم صفوف النخيل.",
        unitEn: "1 kg box",
        unitAr: "علبة ١ كجم",
        weightGrams: 1000,
        priceAed: 38,
        stock: 80,
      },
      {
        key: "khalas-3kg",
        kind: "dates",
        variety: "khalas",
        stage: "tamr",
        nameEn: "Khalas dates, family carton",
        nameAr: "تمر خلاص، كرتون العائلة",
        descriptionEn: "The carton families take home for the season.",
        descriptionAr: "الكرتون الذي تأخذه البيوت لمؤونة الموسم.",
        unitEn: "3 kg carton",
        unitAr: "كرتون ٣ كجم",
        weightGrams: 3000,
        priceAed: 95,
        stock: 24,
      },
      {
        key: "lulu-1kg",
        kind: "dates",
        variety: "lulu",
        stage: "tamr",
        nameEn: "Lulu dates",
        nameAr: "تمر لولو",
        descriptionEn: "Small, round and mild. Good with coffee.",
        descriptionAr: "حبة صغيرة مدوّرة بحلاوة خفيفة، تليق بالقهوة.",
        unitEn: "1 kg box",
        unitAr: "علبة ١ كجم",
        weightGrams: 1000,
        priceAed: 32,
        stock: 40,
      },
      {
        key: "dibs-500",
        kind: "syrup",
        nameEn: "Date syrup (dibs)",
        nameAr: "دبس التمر",
        descriptionEn: "Pressed from the season's ripest dates. Nothing added.",
        descriptionAr: "معصور من أنضج تمر الموسم، بلا أي إضافات.",
        unitEn: "500 ml bottle",
        unitAr: "قارورة ٥٠٠ مل",
        priceAed: 28,
        stock: 30,
      },
    ],
  },
  {
    key: "waha",
    slug: "mazraat-al-waha",
    nameEn: "Mazra'at Al Waha",
    nameAr: "مزرعة الواحة",
    village: "hameem",
    taglineEn: "Dark, slow-dried dates from the eastern end of the crescent.",
    taglineAr: "تمور داكنة مجفّفة على مهل من الطرف الشرقي لليوا.",
    storyEn:
      "At the Hameem end of Liwa the dunes come right up to the fence. The family dries Fardh and Khenaizi slowly on palm mats, the way it has always been done here.",
    storyAr:
      "عند حميم تصل الكثبان إلى سور المزرعة. تجفّف العائلة الفرض والخنيزي على مهل فوق حصير السعف، كما جرت العادة هنا دائماً.",
    farmerName: "بو سيف",
    voiceToken: "demo-voice-mazraat-al-waha",
    stallCode: "waha",
    palmCount: 540,
    foundedYear: 1985,
    sceneSeed: 23,
    deliveryAed: 25,
    products: [
      {
        key: "fardh-1kg",
        kind: "dates",
        variety: "fardh",
        stage: "tamr",
        nameEn: "Fardh dates",
        nameAr: "تمر فرض",
        descriptionEn: "Dark, firm and less sweet. Keeps well through the year.",
        descriptionAr: "داكن ومتماسك وأقل حلاوة، ويبقى طوال السنة.",
        unitEn: "1 kg box",
        unitAr: "علبة ١ كجم",
        weightGrams: 1000,
        priceAed: 30,
        stock: 120,
      },
      {
        key: "khenaizi-1kg",
        kind: "dates",
        variety: "khenaizi",
        stage: "tamr",
        nameEn: "Khenaizi dates",
        nameAr: "تمر خنيزي",
        descriptionEn: "Deep and rich, dried on palm mats.",
        descriptionAr: "غنيّ الطعم، مجفّف على حصير السعف.",
        unitEn: "1 kg box",
        unitAr: "علبة ١ كجم",
        weightGrams: 1000,
        priceAed: 36,
        stock: 50,
      },
      {
        key: "bumaan-2kg",
        kind: "dates",
        variety: "bu_maan",
        stage: "tamr",
        nameEn: "Bu Maan dates",
        nameAr: "تمر بومعان",
        descriptionEn: "Large golden dates from the rows nearest the well.",
        descriptionAr: "حبات ذهبية كبيرة من الصفوف الأقرب إلى البئر.",
        unitEn: "2 kg box",
        unitAr: "علبة ٢ كجم",
        weightGrams: 2000,
        priceAed: 70,
        stock: 18,
      },
      {
        key: "medjool-gift",
        kind: "dates",
        variety: "medjool",
        stage: "tamr",
        nameEn: "Medjool gift box",
        nameAr: "علبة هدايا مجدول",
        descriptionEn: "The largest dates of the harvest, packed for giving.",
        descriptionAr: "أكبر حبات الموسم، معبّأة للإهداء.",
        unitEn: "1 kg gift box",
        unitAr: "علبة هدايا ١ كجم",
        weightGrams: 1000,
        priceAed: 85,
        stock: 15,
      },
      {
        key: "dibs-1l",
        kind: "syrup",
        nameEn: "Date syrup (dibs)",
        nameAr: "دبس التمر",
        descriptionEn: "Thick, dark syrup for bread, yoghurt and coffee.",
        descriptionAr: "دبس داكن ثقيل للخبز واللبن والقهوة.",
        unitEn: "1 litre bottle",
        unitAr: "قارورة ١ لتر",
        priceAed: 45,
        stock: 20,
      },
    ],
  },
  {
    key: "saaf",
    slug: "saaf-liwa",
    nameEn: "Sa'af Liwa",
    nameAr: "سعف ليوا",
    village: "khannur",
    taglineEn: "Palm-frond weaving and date sweets from a family home.",
    taglineAr: "خوص منسوج وحلويات تمر من بيت العائلة.",
    storyEn:
      "Nothing from the palm is wasted here. The fronds become baskets and food covers, woven by the women of the house, and the last dates of the season become sweets.",
    storyAr:
      "لا شيء من النخلة يضيع هنا. السعف يصير سلالاً ومكبّات تنسجها نساء البيت، وآخر تمر الموسم يصير حلوى.",
    farmerName: "أم خليفة",
    voiceToken: "demo-voice-saaf-liwa",
    stallCode: "saaf",
    palmCount: 90,
    foundedYear: 1996,
    sceneSeed: 37,
    deliveryAed: 30,
    products: [
      {
        key: "jefeer",
        kind: "craft",
        nameEn: "Woven palm basket (jefeer)",
        nameAr: "سلة خوص (جفير)",
        descriptionEn: "Hand-woven from dried fronds. Each one takes about two days.",
        descriptionAr: "منسوجة باليد من السعف المجفّف، وتأخذ الواحدة نحو يومين.",
        unitEn: "each",
        unitAr: "للقطعة",
        priceAed: 90,
        stock: 12,
      },
      {
        key: "makabba",
        kind: "craft",
        nameEn: "Food cover (makabba)",
        nameAr: "مكبّة خوص",
        descriptionEn: "The cone that keeps a tray of food covered, dyed in two colours.",
        descriptionAr: "الغطاء المخروطي الذي يحفظ صينية الطعام، مصبوغ بلونين.",
        unitEn: "each",
        unitAr: "للقطعة",
        priceAed: 140,
        stock: 6,
      },
      {
        key: "mat",
        kind: "craft",
        nameEn: "Small palm mat",
        nameAr: "حصير خوص صغير",
        descriptionEn: "A round mat for the coffee tray.",
        descriptionAr: "حصير مدوّر لصينية القهوة.",
        unitEn: "each",
        unitAr: "للقطعة",
        priceAed: 60,
        stock: 10,
      },
      {
        key: "maamoul",
        kind: "sweet",
        nameEn: "Date ma'amoul",
        nameAr: "معمول التمر",
        descriptionEn: "Baked at home with the season's last Dabbas.",
        descriptionAr: "مخبوز في البيت بآخر دبّاس الموسم.",
        unitEn: "box of 12",
        unitAr: "علبة ١٢ حبة",
        priceAed: 42,
        stock: 25,
      },
      {
        key: "dabbas-500",
        kind: "dates",
        variety: "dabbas",
        stage: "tamr",
        nameEn: "Dabbas dates",
        nameAr: "تمر دبّاس",
        descriptionEn: "From the palms behind the house.",
        descriptionAr: "من النخلات خلف البيت.",
        unitEn: "500 g box",
        unitAr: "علبة ٥٠٠ جم",
        weightGrams: 500,
        priceAed: 24,
        stock: 30,
      },
    ],
  },
];

export const SEED_GUIDES = [
  {
    key: "guide-a",
    nameEn: "Youth guide, Mezaira'a (demo)",
    nameAr: "مرشد شاب، مزيرعة (تجريبي)",
    village: "mezairaa",
    languages: ["ar", "en"],
    bioEn: "A student from Mezaira'a who hosts weekend visits and translates for the farmer.",
    bioAr: "طالب من مزيرعة يستقبل الزوار في نهاية الأسبوع ويترجم للمزارع.",
  },
  {
    key: "guide-b",
    nameEn: "Youth guide, Hameem (demo)",
    nameAr: "مرشدة شابة، حميم (تجريبية)",
    village: "hameem",
    languages: ["ar", "en", "ur"],
    bioEn: "Grew up between the dunes and the grove, and knows every variety by its leaf.",
    bioAr: "نشأت بين الكثبان والنخيل، وتعرف كل صنف من سعفه.",
  },
] as const;

export type SeedCustomer = {
  key: string;
  name: string;
  phone: string;
  email: string;
  locale: "en" | "ar";
  emirate: string;
  followsFarm?: string;
};

export const SEED_CUSTOMERS: SeedCustomer[] = [
  { key: "c1", name: "Demo Visitor One", phone: "+971500000001", email: "visitor1@example.com", locale: "en", emirate: "dubai", followsFarm: "dabbas" },
  { key: "c2", name: "زائر تجريبي ٢", phone: "+971500000002", email: "visitor2@example.com", locale: "ar", emirate: "abu_dhabi", followsFarm: "dabbas" },
  { key: "c3", name: "Demo Visitor Three", phone: "+971500000003", email: "visitor3@example.com", locale: "en", emirate: "sharjah", followsFarm: "dabbas" },
  { key: "c4", name: "زائر تجريبي ٤", phone: "+971500000004", email: "visitor4@example.com", locale: "ar", emirate: "abu_dhabi", followsFarm: "waha" },
  { key: "c5", name: "Demo Visitor Five", phone: "+971500000005", email: "visitor5@example.com", locale: "en", emirate: "dubai", followsFarm: "waha" },
  { key: "c6", name: "Demo Visitor Six", phone: "+971500000006", email: "visitor6@example.com", locale: "en", emirate: "ras_al_khaimah" },
];

export type SeedOrder = {
  farm: string;
  customer: string;
  status: "requested" | "confirmed" | "packed" | "on_the_way" | "delivered" | "cancelled";
  source: "stall-qr" | "reorder-link" | "web" | "concierge";
  daysAgo: number;
  items: Array<{ product: string; qty: number }>;
};

export const SEED_ORDERS: SeedOrder[] = [
  { farm: "dabbas", customer: "c1", status: "delivered", source: "stall-qr", daysAgo: 34, items: [{ product: "dabbas-1kg", qty: 2 }, { product: "dibs-500", qty: 1 }] },
  { farm: "dabbas", customer: "c2", status: "delivered", source: "stall-qr", daysAgo: 29, items: [{ product: "khalas-3kg", qty: 1 }] },
  { farm: "dabbas", customer: "c1", status: "delivered", source: "reorder-link", daysAgo: 12, items: [{ product: "dabbas-1kg", qty: 2 }] },
  { farm: "dabbas", customer: "c3", status: "confirmed", source: "web", daysAgo: 1, items: [{ product: "khalas-1kg", qty: 3 }, { product: "lulu-1kg", qty: 1 }] },
  { farm: "waha", customer: "c4", status: "packed", source: "stall-qr", daysAgo: 2, items: [{ product: "fardh-1kg", qty: 4 }] },
  { farm: "waha", customer: "c5", status: "delivered", source: "reorder-link", daysAgo: 8, items: [{ product: "medjool-gift", qty: 1 }, { product: "khenaizi-1kg", qty: 1 }] },
  { farm: "saaf", customer: "c6", status: "delivered", source: "stall-qr", daysAgo: 20, items: [{ product: "jefeer", qty: 1 }, { product: "maamoul", qty: 2 }] },
];

export const SEED_CONSENT_TEXT = {
  en: "Tell me when this farm's next harvest is ready. One message per harvest, and I can stop anytime.",
  ar: "أخبروني حين يجهز محصول هذه المزرعة القادم. رسالة واحدة لكل موسم، وأستطيع الإيقاف متى شئت.",
};
