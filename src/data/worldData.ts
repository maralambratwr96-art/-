export type BirdSpecialty = 'غزار' | 'زاجل' | 'كرزلي' | 'صافي' | 'بلدي';
export type TimeOfDay = 'sunset' | 'morning' | 'night';
export type CameraPreset = 'chase' | 'overhead' | 'street';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface PlayerProfile {
  name: string;
  specialty: BirdSpecialty;
  shirtColor: string;
  loftName: string;
  pairsCount: number;
}

export interface TradeBirdOffer {
  name: string;
  breed: BirdSpecialty;
  colorDesc: string;
  pricePoints: number;
}

export interface FancierNPC {
  id: string;
  name: string;
  shortLabel: string;
  specialty: BirdSpecialty;
  landmark: string;
  position: Vec2;
  rotationY: number;
  shirtColor: string;
  pantsColor: string;
  skinTone: number;
  hairColor: number;
  hasCap: boolean;
  capColor?: string;
  isGalabeya?: boolean;
  ringColor: number;
  pairsCount: number;
  experienceYears: number;
  favoriteBreed: string;
  bio: string;
  greetings: string[];
  replies: string[];
  patrolRadius: number;
  tradeOffer: TradeBirdOffer;
}

export interface PlayerStats {
  points: number;
  grain: number;
  whistleCount: number;
  greetedNpcIds: string[];
  fedCount: number;
  collectedCount: number;
}

export interface PickupSpec {
  id: string;
  kind: 'grain' | 'feather';
  label: string;
  x: number;
  z: number;
  points: number;
  grainBonus: number;
}

export interface BuildingSpec {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  wallColor: string;
  trimColor: string;
  styleVariant: 'ochre' | 'terracotta' | 'mint' | 'sand' | 'slate';
  hasLoft?: boolean;
  loftOffset?: Vec2;
  loftSize?: { w: number; d: number; h: number };
  loftFlagColor?: string;
  shopLabel?: string;
  shopColor?: string;
}

export interface StreetLabel {
  id: string;
  name: string;
  x: number;
  z: number;
  rotation?: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  senderId: string;
  specialty?: BirdSpecialty;
  text: string;
  timestamp: string;
  isSelf?: boolean;
  isSystem?: boolean;
}

export interface LoftBird {
  id: string;
  name: string;
  breed: BirdSpecialty;
  colorDesc: string;
  status: 'جاهز للطيران' | 'راقد' | 'فرخ صغير' | 'مبطّل راحة';
}

// Origin anchored at Madinat Al-Amal (Kilo 4.5, Nasr City, Cairo)
export const ORIGIN_COORDS: LngLat = {
  lng: 31.3855,
  lat: 30.0682,
};

// 1 world unit = 1 meter (Expanded Madinat Al-Amal / Kilo 4.5–Suez Highway neighborhood: 370×370m)
export const WORLD_HALF_EXTENT = 185;
export const PROXIMITY_METERS = 35;

export interface LandmarkSpec {
  id: string;
  label: string;
  kind: 'mosque' | 'pitch' | 'market' | 'highway' | 'busstop' | 'kiosk' | 'workshop' | 'cafe' | 'tower';
  x: number;
  z: number;
  desc: string;
}

export const KILO_45_LANDMARKS: LandmarkSpec[] = [
  { id: 'lm-dovecote', label: 'برج الحمام البلدي', kind: 'tower', x: 0, z: 0, desc: 'قلب ساحة مدينة الأمل' },
  { id: 'lm-mosque', label: 'مسجد الأمل الكبير', kind: 'mosque', x: -62, z: -112, desc: 'مسجد بقبة خضراء ومئذنة مضاءة ليلاً' },
  { id: 'lm-pitch', label: 'الملعب الخماسي', kind: 'pitch', x: 66, z: -112, desc: 'ساحة الشباب نجيل صناعي وكشافات' },
  { id: 'lm-market', label: 'سوق ٤.٥ الشعبي', kind: 'market', x: 76, z: 0, desc: 'بسطات فاكهة وخضار وكُلفة حمام' },
  { id: 'lm-busstop', label: 'موقف الميكروباص', kind: 'busstop', x: 16, z: -124, desc: 'موقف عربيات أربعة ونص لطريق السويس' },
  { id: 'lm-suez', label: 'محور السويس', kind: 'highway', x: 0, z: -142, desc: 'طريق القاهرة - السويس السريع والميكروباصات' },
  { id: 'lm-kiosk', label: 'كشك عم عبده', kind: 'kiosk', x: -16, z: 7, desc: 'كشك ساحة الأمل بجوار قهوة الغواة' },
  { id: 'lm-workshop', label: 'ورشة الكاوتش والميكانيكا', kind: 'workshop', x: 34, z: -9, desc: 'أشهر ركن في شارع الورشة' },
  { id: 'lm-cafe', label: 'قهوة الغواة', kind: 'cafe', x: -24, z: 14, desc: 'قعدة الشاي بالنعناع والغواة' },
];

export function worldToLngLat(x: number, z: number): LngLat {
  const metersPerDegLng = 111320 * Math.cos((ORIGIN_COORDS.lat * Math.PI) / 180);
  const metersPerDegLat = 110540;
  return {
    lng: ORIGIN_COORDS.lng + x / metersPerDegLng,
    lat: ORIGIN_COORDS.lat - z / metersPerDegLat,
  };
}

export function calculateMetersDistance(a: LngLat, b: LngLat): number {
  const metersPerDegLng = 111320 * Math.cos((ORIGIN_COORDS.lat * Math.PI) / 180);
  const metersPerDegLat = 110540;
  const dx = (a.lng - b.lng) * metersPerDegLng;
  const dy = (a.lat - b.lat) * metersPerDegLat;
  return Math.sqrt(dx * dx + dy * dy);
}

export const SPECIALTY_OPTIONS: { value: BirdSpecialty; desc: string }[] = [
  { value: 'غزار', desc: 'حمام مصري أصيل للمطير والغية' },
  { value: 'زاجل', desc: 'سباقات المسافات الطويلة والتحمل' },
  { value: 'كرزلي', desc: 'أحجام ومواصفات قياسية وجمال' },
  { value: 'صافي', desc: 'سلالات الصافي والشوامي النادرة' },
  { value: 'بلدي', desc: 'نشاط ومناعة عالية ومثالي للفرخ' },
];

export const SHIRT_SWATCHES = [
  { label: 'أخضر تركواز', hex: '#2a9d8f' },
  { label: 'أزرق كحلي', hex: '#2d5a8c' },
  { label: 'برتقالي طوبي', hex: '#c85a32' },
  { label: 'أصفر خردلي', hex: '#c9972e' },
  { label: 'زيتوني', hex: '#556b47' },
  { label: 'رمادي فحمي', hex: '#48505c' },
];

export const DEFAULT_PROFILE: PlayerProfile = {
  name: 'غاوي الأمل',
  specialty: 'غزار',
  shirtColor: '#2a9d8f',
  loftName: 'غية النيل',
  pairsCount: 14,
};

export const INITIAL_LOFT_BIRDS: LoftBird[] = [
  { id: 'b1', name: 'البرنس', breed: 'غزار', colorDesc: 'أزرق قطيفة بعين بيضة', status: 'جاهز للطيران' },
  { id: 'b2', name: 'العنبر', breed: 'غزار', colorDesc: 'أحمر غزار بندق', status: 'جاهز للطيران' },
  { id: 'b3', name: 'الريح', breed: 'زاجل', colorDesc: 'مفصص ألماني مجرب ٢٠٠ كم', status: 'جاهز للطيران' },
  { id: 'b4', name: 'لؤلؤة', breed: 'صافي', colorDesc: 'أبيض صافي بدبلة خضرة', status: 'راقد' },
  { id: 'b5', name: 'السلطان', breed: 'كرزلي', colorDesc: 'أسود كرزلي عضم قصير', status: 'مبطّل راحة' },
  { id: 'b6', name: 'شمس', breed: 'بلدي', colorDesc: 'أصفر ورق ممتاز للتحضين', status: 'فرخ صغير' },
];

export const DEFAULT_STATS: PlayerStats = {
  points: 120,
  grain: 6,
  whistleCount: 0,
  greetedNpcIds: [],
  fedCount: 0,
  collectedCount: 0,
};

export const PICKUP_ITEMS: PickupSpec[] = [
  { id: 'pk-1', kind: 'grain', label: 'كيس كُلفة', x: 8, z: -2, points: 15, grainBonus: 2 },
  { id: 'pk-2', kind: 'feather', label: 'ريشة ذهبية', x: -12, z: -3, points: 35, grainBonus: 1 },
  { id: 'pk-3', kind: 'grain', label: 'كيس كُلفة', x: 22, z: 2, points: 15, grainBonus: 2 },
  { id: 'pk-4', kind: 'feather', label: 'ريشة ذهبية', x: -6, z: 22, points: 35, grainBonus: 1 },
  { id: 'pk-5', kind: 'grain', label: 'كيس كُلفة', x: 12, z: -22, points: 15, grainBonus: 2 },
  { id: 'pk-6', kind: 'feather', label: 'ريشة ذهبية', x: 34, z: -4, points: 35, grainBonus: 1 },
  // Outer expanded district & Kilo 4.5 landmark pickups
  { id: 'pk-7', kind: 'grain', label: 'كيس كُلفة كبير', x: 74, z: 3, points: 25, grainBonus: 3 },
  { id: 'pk-8', kind: 'feather', label: 'ريشة ذهبية نادرة', x: -76, z: -4, points: 45, grainBonus: 2 },
  { id: 'pk-9', kind: 'grain', label: 'كيس كُلفة كبير', x: 4, z: -78, points: 25, grainBonus: 3 },
  { id: 'pk-10', kind: 'feather', label: 'ريشة ذهبية نادرة', x: -4, z: 80, points: 45, grainBonus: 2 },
  { id: 'pk-11', kind: 'grain', label: 'كيس كُلفة', x: 58, z: 58, points: 25, grainBonus: 2 },
  { id: 'pk-12', kind: 'feather', label: 'ريشة ذهبية', x: -58, z: -60, points: 45, grainBonus: 1 },
  { id: 'pk-13', kind: 'feather', label: 'ريشة ذهبية عند المسجد', x: -56, z: -96, points: 50, grainBonus: 2 },
  { id: 'pk-14', kind: 'grain', label: 'كيس كُلفة عند الملعب', x: 58, z: -94, points: 30, grainBonus: 3 },
  { id: 'pk-15', kind: 'feather', label: 'ريشة محور السويس', x: 10, z: -130, points: 55, grainBonus: 2 },
];

export const QUICK_TRAVEL_SPOTS: { id: string; label: string; x: number; z: number }[] = [
  { id: 'qt-plaza', label: 'الساحة والبرج', x: 0, z: 8 },
  { id: 'qt-mosque', label: 'مسجد الأمل', x: -56, z: -96 },
  { id: 'qt-pitch', label: 'الملعب الخماسي', x: 64, z: -95 },
  { id: 'qt-busstop', label: 'موقف الميكروباص', x: 16, z: -120 },
  { id: 'qt-suez', label: 'محور السويس', x: 0, z: -136 },
  { id: 'qt-market', label: 'سوق ٤.٥', x: 76, z: 0 },
  { id: 'qt-workshop', label: 'شارع الورشة', x: 30, z: -5 },
  { id: 'qt-cafe', label: 'قهوة الغواة', x: -16, z: 10 },
  { id: 'qt-noor', label: 'ميدان النور', x: -74, z: 8 },
  { id: 'qt-tower', label: 'برج العم سيد', x: 24, z: 7 },
];

// Neighborhood NPC fanciers around the central Kilo 4.5 streets
export const FANCIER_NPCS: FancierNPC[] = [
  {
    id: 'ahmed',
    name: 'أحمد - غزار',
    shortLabel: 'أحمد (غزار)',
    specialty: 'غزار',
    landmark: 'أول شارع الورشة',
    position: { x: 14, z: -12 },
    rotationY: -0.7,
    shirtColor: '#d96b43',
    pantsColor: '#28323e',
    skinTone: 0xd9a982,
    hairColor: 0x1d1714,
    hasCap: true,
    capColor: '#1e2733',
    ringColor: 0xe76f51,
    pairsCount: 28,
    experienceYears: 9,
    favoriteBreed: 'غزار قطقاطي وأحمر',
    bio: 'واقف دايماً عند أول شارع الورشة قبل ميعاد التسييب العصاري، عنده دكور غزار بتاخد الريح من أول لفة.',
    greetings: [
      'أهلاً يا غاوي! نورت أول شارع الورشة، الحمام جاهز للتسييب؟',
      'السلام عليكم! لسه باصص على الدكور بتلف فوق برج العم سيد.',
    ],
    replies: [
      'الجوز القطقاطي مظبوطين أوي اليومين دول، تعالى نبص عليهم فوق الغية.',
      'الهوا النهارده شرقي خفيف، التسييب الساعة ٤:٣٠ هيكون عالمي!',
      'أحسن غزار بتلاقيه في ساحة أربعة ونص الصبح بدري يوم الجمعة.',
    ],
    patrolRadius: 2.2,
    tradeOffer: {
      name: 'القطقاطي',
      breed: 'غزار',
      colorDesc: 'أبيض في رمادي بطوق غزار نضيف',
      pricePoints: 90,
    },
  },
  {
    id: 'mahmoud',
    name: 'محمود - زاجل',
    shortLabel: 'محمود (زاجل)',
    specialty: 'زاجل',
    landmark: 'قهوة الغواة',
    position: { x: -16, z: 10 },
    rotationY: 0.9,
    shirtColor: '#2c5c8f',
    pantsColor: '#3a3c42',
    skinTone: 0xc9966e,
    hairColor: 0x221b18,
    hasCap: false,
    ringColor: 0x3b82f6,
    pairsCount: 42,
    experienceYears: 12,
    favoriteBreed: 'زاجل سباق مفصص',
    bio: 'صاحب قعدة قهوة الغواة، بيجهز فريق الزاجل لتدريبات طريق السويس وإسماعيلية كل خميس.',
    greetings: [
      'اقعد خد كوباية شاي بالنعناع يا هندسة، أخبار التمرين إيه؟',
      'يا مرحب! لسه مرجع حمامتين من تدريب العاشر في وقت قياسي.',
    ],
    replies: [
      'الزاجل محتاج انتظام في الأكل والمية بالثوم والليمون مرة في الأسبوع.',
      'إحنا طالعين نرمي من طريق الإسماعيلية الفجر، تحب تشارك بقص؟',
      'أهم حاجة في الحمامة الراجعة نفسيتها لما تنزل المصطبة.',
    ],
    patrolRadius: 1.6,
    tradeOffer: {
      name: 'الصاروخ',
      breed: 'زاجل',
      colorDesc: 'زاجل مفصص أزرق مجرب ٣٠٠ كم',
      pricePoints: 110,
    },
  },
  {
    id: 'islam',
    name: 'إسلام - كرزلي',
    shortLabel: 'إسلام (كرزلي)',
    specialty: 'كرزلي',
    landmark: 'الميدان الوسطي',
    position: { x: 4, z: 16 },
    rotationY: 3.0,
    shirtColor: '#c79733',
    pantsColor: '#262b33',
    skinTone: 0xe0b48d,
    hairColor: 0x1a1412,
    hasCap: true,
    capColor: '#3f3828',
    ringColor: 0xf59e0b,
    pairsCount: 19,
    experienceYears: 6,
    favoriteBreed: 'كرزلي وشاميات تقيلة',
    bio: 'مشهور في الميدان الوسطي بتنقية الكرزلي صاحب العضم القصير والعين الصافية.',
    greetings: [
      'السلام عليكم يا نجم! بتدور على قص كرزلي ولا بتتمشى في الساحة؟',
      'نورت الميدان، صفر للغية خلينا نشوف المطير!',
    ],
    replies: [
      'الكرزلي الصح تعرفه من وقفته وتناسق الصدر مع العضم.',
      'عندي فرخ لسه طالع من الحضّان عمره شهر ونص زي الفل.',
      'خلي بالك من تغيير الجو بالليل، اقفل الشبابيك البحري شوية.',
    ],
    patrolRadius: 2.8,
    tradeOffer: {
      name: 'ياقوت',
      breed: 'كرزلي',
      colorDesc: 'كرزلي أحمر داكن بعين رايقة',
      pricePoints: 80,
    },
  },
  {
    id: 'karim',
    name: 'كريم - صافي',
    shortLabel: 'كريم (صافي)',
    specialty: 'صافي',
    landmark: 'شارع المسجد الكبير',
    position: { x: -18, z: -18 },
    rotationY: 0.4,
    shirtColor: '#507255',
    pantsColor: '#2a2e35',
    skinTone: 0xd1a27c,
    hairColor: 0x261d17,
    hasCap: false,
    ringColor: 0x22c55e,
    pairsCount: 22,
    experienceYears: 7,
    favoriteBreed: 'صافي أبيض وبلق',
    bio: 'بيجمع بين الصافي النضيف والحمام الهادي اللي يرفع الروح المعنوية في كل غية.',
    greetings: [
      'يا هلا يا غاوي! شارع المسجد هادي والهوا النهارده يرد الروح.',
      'السلام عليكم، لو عايز تشوف صافي أبيض دم قديم تعالى عندي.',
    ],
    replies: [
      'الصافي بيحب النظافة اليومية للعيون والأرضية عشان يفضل يلمع.',
      'تحس إن الساحة كلها بتتنفس لما الدكور تطلع مع بعض العصاري.',
      'ربنا يباركلك في غيتك ويرزقك بأحسن الفرخ الموسم ده.',
    ],
    patrolRadius: 2.0,
    tradeOffer: {
      name: 'مرمر',
      breed: 'صافي',
      colorDesc: 'صافي أبيض ثلجي منقي',
      pricePoints: 95,
    },
  },
  {
    id: 'sayed',
    name: 'العم سيد - خبير الغية',
    shortLabel: 'العم سيد (خبير)',
    specialty: 'غزار',
    landmark: 'برج الغية الكبير',
    position: { x: 26, z: 4 },
    rotationY: -1.6,
    shirtColor: '#d9d2c3',
    pantsColor: '#6f6554',
    skinTone: 0xb9855e,
    hairColor: 0xbab6ae,
    hasCap: true,
    capColor: '#efeae0',
    isGalabeya: true,
    ringColor: 0xd4a373,
    pairsCount: 65,
    experienceYears: 34,
    favoriteBreed: 'كل أنواع الغزار المصري القديم',
    bio: 'كبير غواة مدينة الأمل من أيام التمانينات، غيته الخشبية العالية فوق العمارة علامة معروفة في الكيلو ٤.٥.',
    greetings: [
      'يا ابني أهلاً بيك في أربعة ونص! الغية اللي فوق دي فيها تاريخ ٣٤ سنة.',
      'تعالى يا غاوي، اضغط على زر التصفير وشوف السرب هيطلع إزاي!',
    ],
    replies: [
      'الغواية أصول وأخلاق واحترام للجار قبل ما تكون حمام وطيران.',
      'لما تصفّر للدكور لازم النبرة تكون واحدة عشان يعرفوا معاد النزول.',
      'أحلى وقت للفرجة على الحمام قبل الغروب بنص ساعة لما الشمس تصفّر.',
    ],
    patrolRadius: 1.4,
    tradeOffer: {
      name: 'الباشا القديم',
      breed: 'غزار',
      colorDesc: 'مسوّد مصري سلالة العم سيد النادرة',
      pricePoints: 140,
    },
  },
  {
    id: 'tarek',
    name: 'طارق - سوق الحمام',
    shortLabel: 'طارق (بلدي)',
    specialty: 'بلدي',
    landmark: 'سوق الحمام الشرقي',
    position: { x: 82, z: 12 },
    rotationY: -1.8,
    shirtColor: '#8d4f3d',
    pantsColor: '#2a2e36',
    skinTone: 0xc9966e,
    hairColor: 0x1a1412,
    hasCap: true,
    capColor: '#3b302a',
    ringColor: 0xd97736,
    pairsCount: 54,
    experienceYears: 15,
    favoriteBreed: 'بلدي وكُلفة ممتازة',
    bio: 'موجود في سوق الحمام الشرقي الجديد بشارع الكيلو ٥، عنده كل أنواع الحبوب والتحضين والفرخ البلدي النشيط.',
    greetings: [
      'أهلاً بيك في السوق الشرقي! الطريق طويل شوية بس فيه أحسن كُلفة.',
      'يا مرحب يا غاوي، لسه جايبين قمح وذرة عويجة طازة.',
    ],
    replies: [
      'أحسن تحضين للغزار هو البلدي الهادي اللي بياكل الزغاليل بانتظام.',
      'سوق الكيلو ٥ بيلم الغواة من مدينة نصر وعين شمس كل أسبوع.',
      'لو معاك ريش ذهبي تقدر تبني غية جديدة في السجل عندك.',
    ],
    patrolRadius: 2.6,
    tradeOffer: {
      name: 'دهب',
      breed: 'بلدي',
      colorDesc: 'أصفر بلدي ممتاز للتحضين والنشاط',
      pricePoints: 75,
    },
  },
  {
    id: 'hassan',
    name: 'حسن - ميدان النور',
    shortLabel: 'حسن (صافي)',
    specialty: 'صافي',
    landmark: 'ميدان النور الغربي',
    position: { x: -80, z: -12 },
    rotationY: 1.1,
    shirtColor: '#3a6f75',
    pantsColor: '#252a32',
    skinTone: 0xdda981,
    hairColor: 0x261f1a,
    hasCap: false,
    ringColor: 0x38bdf8,
    pairsCount: 31,
    experienceYears: 11,
    favoriteBreed: 'صافي شامي وعراقي',
    bio: 'غيته فوق عمارة ميدان النور الغربي، بيجمع بين الصافي النضيف وتدريب الزغاليل على التحليق العالي.',
    greetings: [
      'نورت ميدان النور! شايف الخريطة كبرت إزاي؟',
      'السلام عليكم! الهواء في المنطقة الغربية هنا نقي جداً للفرخ.',
    ],
    replies: [
      'المسافات الواسعة بتخلي الحمام ياخد راحته في اللفة ويكسب نفس.',
      'جرب تجمع أكياس الكُلفة على طريق الدائري هنا وارجع صفر للدكور.',
      'ربنا يزيد ويبارك في غيتك وتكبر الساحة بالناس الطيبة.',
    ],
    patrolRadius: 2.4,
    tradeOffer: {
      name: 'السحاب',
      breed: 'صافي',
      colorDesc: 'أزرق صافي شامي بجناح عريض',
      pricePoints: 105,
    },
  },
  {
    id: 'moataz',
    name: 'معتز - الملعب الخماسي',
    shortLabel: 'معتز (زاجل)',
    specialty: 'زاجل',
    landmark: 'الملعب الخماسي',
    position: { x: 60, z: -96 },
    rotationY: -0.6,
    shirtColor: '#b34b4b',
    pantsColor: '#1f2630',
    skinTone: 0xd9a882,
    hairColor: 0x1a1412,
    hasCap: true,
    capColor: '#1e2733',
    ringColor: 0xef4444,
    pairsCount: 24,
    experienceYears: 8,
    favoriteBreed: 'زاجل سريع ومطير شبابي',
    bio: 'بعد الماتش في الملعب الخماسي بيطلع يتابع حمام الزاجل ناحية محور السويس مع شباب مدينة الأمل.',
    greetings: [
      'أهلاً يا كابتن! تعبت من المشي عند محور السويس ولا لسه فيك حيل؟',
      'نورت الملعب الخماسي! الجو هنا مفتوح والزاجل بيطير بسرعة.',
    ],
    replies: [
      'الميكروباصات على محور السويس شغالة ليل نهار عند الموقف.',
      'لو هتشتري حمام جديد شوف سلالات السوق الشعبي في الشرق.',
      'أحلى قعدة بعد المغرب قدام الملعب الخماسي مع كوباية شاي.',
    ],
    patrolRadius: 2.6,
    tradeOffer: {
      name: 'الشبح',
      breed: 'زاجل',
      colorDesc: 'زاجل أبيض بخطوط سودا سريع جداً',
      pricePoints: 120,
    },
  },
];

// Buildings arranged around clear cross streets:
// Main East-West road (شارع الورشة): z in [-6, 6]
// Main North-South road (شارع السد العالي): x in [-6, 6]
// Secondary plaza loop at center (0, 0)
export const BUILDINGS: BuildingSpec[] = [
  // NE block (near أحمد - غزار at x=14, z=-12)
  {
    id: 'b-ne-1',
    x: 24,
    z: -21,
    w: 16,
    d: 14,
    h: 15,
    wallColor: '#cfa67a',
    trimColor: '#efe2ce',
    styleVariant: 'sand',
    hasLoft: true,
    loftOffset: { x: -2, z: 1 },
    loftSize: { w: 7.5, d: 5.5, h: 4.5 },
    loftFlagColor: '#e76f51',
    shopLabel: 'ورشة الأمل',
    shopColor: '#3d5a80',
  },
  {
    id: 'b-ne-2',
    x: 42,
    z: -19,
    w: 13,
    d: 16,
    h: 19,
    wallColor: '#c78c6a',
    trimColor: '#f2e4d5',
    styleVariant: 'terracotta',
    hasLoft: false,
  },
  {
    id: 'b-ne-3',
    x: 22,
    z: -41,
    w: 18,
    d: 12,
    h: 17,
    wallColor: '#bfb39a',
    trimColor: '#ece7da',
    styleVariant: 'ochre',
    hasLoft: true,
    loftOffset: { x: 2, z: 0 },
    loftSize: { w: 6, d: 4.8, h: 3.8 },
    loftFlagColor: '#2a9d8f',
  },

  // SE block (near العم سيد at x=26, z=4 -> برج الغية الكبير at x=36, z=18)
  {
    id: 'b-se-1',
    x: 34,
    z: 20,
    w: 16,
    d: 15,
    h: 14,
    wallColor: '#d4b48c',
    trimColor: '#f6ede0',
    styleVariant: 'sand',
    hasLoft: true,
    loftOffset: { x: -2, z: -2 },
    loftSize: { w: 9.2, d: 6.8, h: 5.8 },
    loftFlagColor: '#e9c46a',
    shopLabel: 'علف وكُلفة الغواة',
    shopColor: '#2d6a4f',
  },
  {
    id: 'b-se-2',
    x: 16,
    z: 36,
    w: 15,
    d: 13,
    h: 18,
    wallColor: '#8d9d9a',
    trimColor: '#e5ece9',
    styleVariant: 'mint',
  },
  {
    id: 'b-se-3',
    x: 38,
    z: 40,
    w: 14,
    d: 14,
    h: 21,
    wallColor: '#bd9272',
    trimColor: '#f1e4d6',
    styleVariant: 'terracotta',
  },

  // NW block (near كريم - صافي at x=-18, z=-18)
  {
    id: 'b-nw-1',
    x: -26,
    z: -30,
    w: 16,
    d: 12,
    h: 16,
    wallColor: '#9eb0a5',
    trimColor: '#ebf0ec',
    styleVariant: 'mint',
    hasLoft: true,
    loftOffset: { x: 2, z: 1 },
    loftSize: { w: 7, d: 5, h: 4.2 },
    loftFlagColor: '#3b82f6',
    shopLabel: 'مخبز البركة',
    shopColor: '#9a5b32',
  },
  {
    id: 'b-nw-2',
    x: -44,
    z: -16,
    w: 14,
    d: 18,
    h: 20,
    wallColor: '#c9aa85',
    trimColor: '#f3eadb',
    styleVariant: 'ochre',
  },

  // SW block (near محمود - زاجل & قهوة الغواة at x=-16, z=10)
  {
    id: 'b-sw-1',
    x: -26,
    z: 22,
    w: 16,
    d: 14,
    h: 13,
    wallColor: '#c88e6e',
    trimColor: '#f5e7db',
    styleVariant: 'terracotta',
    hasLoft: true,
    loftOffset: { x: 1, z: -1 },
    loftSize: { w: 7.5, d: 5.2, h: 4.2 },
    loftFlagColor: '#2a9d8f',
    shopLabel: 'قهوة الغواة',
    shopColor: '#7f4f24',
  },
  {
    id: 'b-sw-2',
    x: -44,
    z: 18,
    w: 13,
    d: 15,
    h: 18,
    wallColor: '#8d96a6',
    trimColor: '#e6ebf2',
    styleVariant: 'slate',
  },
  {
    id: 'b-sw-3',
    x: -22,
    z: 42,
    w: 18,
    d: 12,
    h: 15,
    wallColor: '#cab591',
    trimColor: '#f4eee0',
    styleVariant: 'sand',
  },

  // Open outer East, West, North & South districts (along ring roads at ±52)
  // East Market District (سوق الحمام الشرقي around x=82, z=12)
  {
    id: 'b-e-1',
    x: 82,
    z: -24,
    w: 22,
    d: 16,
    h: 17,
    wallColor: '#c9a37e',
    trimColor: '#f5e9db',
    styleVariant: 'sand',
    hasLoft: true,
    loftOffset: { x: 0, z: 0 },
    loftSize: { w: 8.5, d: 5.5, h: 4.8 },
    loftFlagColor: '#e76f51',
    shopLabel: 'سوق الحمام',
    shopColor: '#7f4f24',
  },
  {
    id: 'b-e-2',
    x: 84,
    z: 30,
    w: 20,
    d: 16,
    h: 21,
    wallColor: '#ba8b6a',
    trimColor: '#f2e4d5',
    styleVariant: 'terracotta',
    hasLoft: true,
    loftOffset: { x: -3, z: 1 },
    loftSize: { w: 7, d: 5, h: 4.2 },
    loftFlagColor: '#2a9d8f',
  },
  {
    id: 'b-e-3',
    x: 112,
    z: -20,
    w: 16,
    d: 24,
    h: 19,
    wallColor: '#a8b09e',
    trimColor: '#eceee6',
    styleVariant: 'mint',
  },
  {
    id: 'b-e-4',
    x: 112,
    z: 24,
    w: 16,
    d: 22,
    h: 23,
    wallColor: '#c9b394',
    trimColor: '#f4eee2',
    styleVariant: 'ochre',
  },

  // West Al-Noor District (ميدان النور الغربي around x=-80, z=-12)
  {
    id: 'b-w-1',
    x: -82,
    z: -28,
    w: 20,
    d: 16,
    h: 18,
    wallColor: '#8d9ea8',
    trimColor: '#e8eff2',
    styleVariant: 'slate',
    hasLoft: true,
    loftOffset: { x: 2, z: 1 },
    loftSize: { w: 8, d: 5.5, h: 4.6 },
    loftFlagColor: '#3b82f6',
    shopLabel: 'كافيه النور',
    shopColor: '#2c5c8f',
  },
  {
    id: 'b-w-2',
    x: -82,
    z: 28,
    w: 22,
    d: 16,
    h: 16,
    wallColor: '#c9a982',
    trimColor: '#f4eadc',
    styleVariant: 'sand',
    hasLoft: true,
    loftOffset: { x: -2, z: -1 },
    loftSize: { w: 7, d: 5, h: 4.4 },
    loftFlagColor: '#e9c46a',
  },
  {
    id: 'b-w-3',
    x: -112,
    z: -22,
    w: 16,
    d: 24,
    h: 22,
    wallColor: '#b99374',
    trimColor: '#f1e4d6',
    styleVariant: 'terracotta',
  },
  {
    id: 'b-w-4',
    x: -112,
    z: 24,
    w: 16,
    d: 20,
    h: 17,
    wallColor: '#98aba0',
    trimColor: '#ebf0ec',
    styleVariant: 'mint',
  },

  // North Al-Fagr District (شارع الفجر around z=-80)
  {
    id: 'b-n-1',
    x: -28,
    z: -80,
    w: 20,
    d: 16,
    h: 20,
    wallColor: '#c7aa82',
    trimColor: '#f3eadb',
    styleVariant: 'ochre',
    hasLoft: true,
    loftOffset: { x: 0, z: 0 },
    loftSize: { w: 7.5, d: 5.5, h: 4.5 },
    loftFlagColor: '#e76f51',
  },
  {
    id: 'b-n-2',
    x: 28,
    z: -80,
    w: 22,
    d: 16,
    h: 17,
    wallColor: '#8d96a6',
    trimColor: '#e6ebf2',
    styleVariant: 'slate',
    hasLoft: true,
    loftOffset: { x: 2, z: 0 },
    loftSize: { w: 7.5, d: 5, h: 4.2 },
    loftFlagColor: '#2a9d8f',
  },
  {
    id: 'b-n-3',
    x: -26,
    z: -108,
    w: 24,
    d: 16,
    h: 24,
    wallColor: '#bc9170',
    trimColor: '#f2e5d7',
    styleVariant: 'terracotta',
  },
  {
    id: 'b-n-4',
    x: 26,
    z: -108,
    w: 24,
    d: 16,
    h: 19,
    wallColor: '#a2b0a4',
    trimColor: '#e9efe9',
    styleVariant: 'mint',
  },

  // South Residential District (around z=82)
  {
    id: 'b-s-1',
    x: -28,
    z: 82,
    w: 20,
    d: 16,
    h: 18,
    wallColor: '#c9a47e',
    trimColor: '#f5e9dc',
    styleVariant: 'sand',
    hasLoft: true,
    loftOffset: { x: -2, z: 0 },
    loftSize: { w: 8, d: 5, h: 4.6 },
    loftFlagColor: '#3b82f6',
  },
  {
    id: 'b-s-2',
    x: 28,
    z: 82,
    w: 22,
    d: 16,
    h: 21,
    wallColor: '#909da4',
    trimColor: '#e7eef2',
    styleVariant: 'slate',
    hasLoft: true,
    loftOffset: { x: 1, z: -1 },
    loftSize: { w: 7, d: 5, h: 4.2 },
    loftFlagColor: '#e9c46a',
  },
  {
    id: 'b-s-3',
    x: -74,
    z: 82,
    w: 22,
    d: 18,
    h: 22,
    wallColor: '#c19675',
    trimColor: '#f1e4d6',
    styleVariant: 'terracotta',
  },
  {
    id: 'b-s-4',
    x: 74,
    z: 82,
    w: 22,
    d: 18,
    h: 18,
    wallColor: '#b9aa90',
    trimColor: '#eee8da',
    styleVariant: 'ochre',
  },
  {
    id: 'b-s-5',
    x: -74,
    z: -80,
    w: 22,
    d: 18,
    h: 19,
    wallColor: '#92a59b',
    trimColor: '#e8eee9',
    styleVariant: 'mint',
  },
  {
    id: 'b-s-6',
    x: 74,
    z: -80,
    w: 22,
    d: 18,
    h: 22,
    wallColor: '#c6ab86',
    trimColor: '#f3eadb',
    styleVariant: 'sand',
  },
];

export const STREET_LABELS: StreetLabel[] = [
  { id: 'st-plaza', name: 'ساحة مدينة الأمل', x: 0, z: 0 },
  { id: 'st-workshop', name: 'شارع الورشة', x: 24, z: -6 },
  { id: 'st-cafe', name: 'قهوة الغواة', x: -20, z: 12 },
  { id: 'st-kiosk', name: 'كشك عم عبده', x: -15.5, z: 7.4 },
  { id: 'st-tire', name: 'ورشة الكاوتش', x: 34, z: -9.2 },
  { id: 'st-mosque', name: 'مسجد الأمل الكبير', x: -62, z: -112 },
  { id: 'st-pitch', name: 'الملعب الخماسي', x: 66, z: -112 },
  { id: 'st-busstop', name: 'موقف ميكروباصات ٤.٥', x: 16, z: -124 },
  { id: 'st-suez', name: 'محور السويس السريع', x: 0, z: -142 },
  { id: 'st-tower', name: 'برج الغية الكبير', x: 32, z: 14 },
  { id: 'st-market', name: 'سوق ٤.٥ الشعبي', x: 76, z: -10 },
  { id: 'st-noor', name: 'ميدان النور الغربي', x: -82, z: -16 },
  { id: 'st-fagr', name: 'شارع الفجر', x: 0, z: -76 },
  { id: 'st-ring', name: 'الطريق الدائري', x: 52, z: 42 },
];

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'sys-1',
    sender: 'النظام',
    senderId: 'system',
    text: 'أهلاً بك في ساحة مدينة الأمل (كيلو ٤.٥). تحرك بعصا التحكم أو مفاتيح WASD لمقابلة الغواة.',
    timestamp: 'الآن',
    isSystem: true,
  },
  {
    id: 'npc-1',
    sender: 'أحمد (غزار)',
    senderId: 'ahmed',
    specialty: 'غزار',
    text: 'السلام عليكم، أنا واقف عند أول شارع الورشة. الجو النهارده ممتاز للمطير!',
    timestamp: 'منذ دقيقتين',
  },
  {
    id: 'npc-2',
    sender: 'العم سيد (خبير)',
    senderId: 'sayed',
    specialty: 'غزار',
    text: 'لو وصلت عند البرج صفّر للدكور هتلاقي السرب كله طلع فوق الغية.',
    timestamp: 'منذ دقيقة',
  },
];

export const QUICK_CHAT_CHIPS = [
  'السلام عليكم يا غواة!',
  'الجو حلو للتسييب النهارده؟',
  'أنا واقف عند أول شارع الورشة',
  'عايز أشوف قص غزار حلو',
];
