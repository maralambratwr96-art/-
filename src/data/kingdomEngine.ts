import type {
  BattleLoot,
  BattleReport,
  BattleRoundLog,
  BattleUnitReport,
  BirdRarity,
  BuildingKey,
  ComputedBirdStats,
  KingdomPigeon,
  KingdomState,
  MedalId,
  RivalKingdom,
  SquadSynergy,
  UpgradePath,
} from '../types/kingdom';

export interface PathMeta {
  id: UpgradePath;
  name: string;
  role: string;
  shortDesc: string;
  accent: string;
  tiers: { tier: number; title: string; bonus: string; costPoints: number; costWood: number; costShards: number }[];
}

export const PATH_DEFINITIONS: Record<UpgradePath, PathMeta> = {
  hawk: {
    id: 'hawk',
    name: 'مسار الصقر الهجومي',
    role: 'مهاجم / ضربة قاضية',
    shortDesc: 'يركّز على سرعة الانقضاض، الهجوم الحاد، والضربات الحاسمة.',
    accent: '#e05a47',
    tiers: [
      { tier: 1, title: 'مخالب الرياح', bonus: '+14% هجوم · +6% ضربة قاضية', costPoints: 35, costWood: 30, costShards: 2 },
      { tier: 2, title: 'انقضاض الغسق', bonus: '+28% هجوم · +10% سرعة', costPoints: 70, costWood: 65, costShards: 4 },
      { tier: 3, title: 'سيد السماء القاهر', bonus: '+46% هجوم · +16% ضربة قاضية', costPoints: 130, costWood: 120, costShards: 7 },
    ],
  },
  fortress: {
    id: 'fortress',
    name: 'مسار القلعة الدفاعي',
    role: 'مدافع / تحمّل عالٍ',
    shortDesc: 'يبني جدار ريش متين، يمتص الضربات ويحمي السرب في الجولات الحرجة.',
    accent: '#4fb39a',
    tiers: [
      { tier: 1, title: 'درع الريش الكثيف', bonus: '+16% دفاع · +12% طاقة', costPoints: 35, costWood: 35, costShards: 2 },
      { tier: 2, title: 'حارس الأبراج', bonus: '+32% دفاع · +24% طاقة', costPoints: 70, costWood: 70, costShards: 4 },
      { tier: 3, title: 'حصن الأمل المنيع', bonus: '+52% دفاع · +40% طاقة', costPoints: 130, costWood: 130, costShards: 7 },
    ],
  },
  commander: {
    id: 'commander',
    name: 'مسار القيادة والتكتيك',
    role: 'قائد سرب / مناورة',
    shortDesc: 'يرفع معنويات الحمام، يزيد المراوغة، ويقوّي تناغم الـ5 حمامات معاً.',
    accent: '#d9a558',
    tiers: [
      { tier: 1, title: 'صفارة التوجيه', bonus: '+12% سرعة · +8% مراوغة', costPoints: 35, costWood: 30, costShards: 2 },
      { tier: 2, title: 'تشكيلة الصدّ والمراوغة', bonus: '+22% سرعة · +12% هجوم · +12% دفاع', costPoints: 70, costWood: 65, costShards: 4 },
      { tier: 3, title: 'روح السرب الملكي', bonus: '+36% سرعة · +22% هجوم · +22% دفاع', costPoints: 130, costWood: 120, costShards: 7 },
    ],
  },
};

export interface MedalMeta {
  id: MedalId;
  name: string;
  desc: string;
  bonusText: string;
  accent: string;
}

export const MEDAL_DEFINITIONS: Record<MedalId, MedalMeta> = {
  first_blood: {
    id: 'first_blood',
    name: 'وسام أول انتصار',
    desc: 'يُمنح لأول فوز يحققه الطائر في ساحة الهجوم.',
    bonusText: '+6% هجوم',
    accent: '#4fb39a',
  },
  iron_wing: {
    id: 'iron_wing',
    name: 'وسام الجناح الحديدي',
    desc: 'يُمنح للطائر الذي يصمد بنجاح ويتصدى لضربات قاسية.',
    bonusText: '+8% دفاع',
    accent: '#7aa2f7',
  },
  sky_hawk: {
    id: 'sky_hawk',
    name: 'وسام صقر السماء',
    desc: 'يُمنح عند تنفيذ ضربتين قاضيتين أو نيل لقب الأفضل في المعركة.',
    bonusText: '+10% ضربة قاضية',
    accent: '#e05a47',
  },
  streak_flame: {
    id: 'streak_flame',
    name: 'وسام السلسلة المشتعلة',
    desc: 'يُمنح لأفراد التشكيلة عند تحقيق 3 انتصارات متتالية أو أكثر.',
    bonusText: '+8% قوة شاملة',
    accent: '#f59e0b',
  },
  giant_slayer: {
    id: 'giant_slayer',
    name: 'وسام قاهر الكبار',
    desc: 'يُمنح عند هزيمة مملكة منافسة تفوقك قوةً.',
    bonusText: '+12% هجوم وسرعة',
    accent: '#c084fc',
  },
  crowned_star: {
    id: 'crowned_star',
    name: 'وسام التاج الذهبي',
    desc: 'يُفتح تلقائياً عند ترقية الطائر إلى 5 نجوم كاملة.',
    bonusText: '+15% قوة شاملة',
    accent: '#fbbf24',
  },
};

export interface BuildingMeta {
  key: BuildingKey;
  name: string;
  desc: string;
  effectText: (level: number) => string;
  upgradeCost: (level: number) => { points: number; wood: number };
}

export const BUILDING_DEFINITIONS: BuildingMeta[] = [
  {
    key: 'citadel',
    name: 'قلعة الغية الرئيسية',
    desc: 'قلب مملكتك؛ ترفع سقف تطوير جميع المباني وتزيد الجزية الدورية.',
    effectText: (lvl) => `+${lvl * 4}% قوة شاملة · +${lvl * 12} جزية نقاط`,
    upgradeCost: (lvl) => ({ points: 45 + lvl * 35, wood: 40 + lvl * 30 }),
  },
  {
    key: 'training',
    name: 'ميدان التدريب الجوي',
    desc: 'يدرّب حمام التشكيلة على الانقضاض والمناورة السريعة.',
    effectText: (lvl) => `+${lvl * 6}% هجوم وسرعة في الغارات`,
    upgradeCost: (lvl) => ({ points: 40 + lvl * 30, wood: 35 + lvl * 28 }),
  },
  {
    key: 'tower',
    name: 'برج المراقبة والدرع',
    desc: 'يرصد هجمات الخصوم ويقوّي دفاع السرب ومدة الحماية.',
    effectText: (lvl) => `+${lvl * 6}% دفاع · +${lvl * 15} دقيقة درع`,
    upgradeCost: (lvl) => ({ points: 35 + lvl * 28, wood: 45 + lvl * 32 }),
  },
  {
    key: 'nests',
    name: 'العشوش والفقاسة الملكية',
    desc: 'تنتج شظايا النجوم والخشب باستمرار لتطوير حمامك.',
    effectText: (lvl) => `+${Math.max(1, Math.floor(lvl / 2) + 1)} شظية نجوم مع كل جباية`,
    upgradeCost: (lvl) => ({ points: 35 + lvl * 26, wood: 30 + lvl * 24 }),
  },
  {
    key: 'store',
    name: 'مخزن الكُلفة والغنائم',
    desc: 'يحفظ غنائمك ويضاعف إنتاج الكُلفة والخشب مع كل جباية.',
    effectText: (lvl) => `+${lvl * 2} كُلفة و +${lvl * 18} خشب مع كل جباية`,
    upgradeCost: (lvl) => ({ points: 30 + lvl * 25, wood: 25 + lvl * 22 }),
  },
];

export const RIVAL_KINGDOMS: RivalKingdom[] = [
  {
    id: 'rival-awad',
    name: 'غية أولاد عواد',
    leader: 'أبو عواد',
    district: 'أول كيلو ٤.٥',
    difficulty: 'سهل',
    power: 520,
    rewardPoints: 55,
    rewardGrain: 4,
    rewardWood: 45,
    rewardShards: 2,
    shieldLabel: 'مفتوحة للغارة',
    accentHex: '#4fb39a',
    roster: [
      { name: 'زغلول عواد', breed: 'جمعيات', stars: 1, level: 2, path: 'hawk', atk: 34, def: 24, spd: 32, hp: 115 },
      { name: 'أبيض السطح', breed: 'شقلباظ', stars: 1, level: 2, path: 'fortress', atk: 24, def: 36, spd: 25, hp: 135 },
      { name: 'ريح الفجر', breed: 'غزار', stars: 1, level: 1, path: 'commander', atk: 28, def: 28, spd: 34, hp: 120 },
      { name: 'شمس الضحى', breed: 'بلدي أصيل', stars: 1, level: 1, path: 'hawk', atk: 31, def: 22, spd: 30, hp: 110 },
      { name: 'حارس الباب', breed: 'عبسي', stars: 1, level: 2, path: 'fortress', atk: 22, def: 34, spd: 24, hp: 132 },
    ],
  },
  {
    id: 'rival-karim',
    name: 'برج المعلم كريم',
    leader: 'المعلم كريم',
    district: 'ميدان مسجد الأمل',
    difficulty: 'متوسط',
    power: 860,
    rewardPoints: 90,
    rewardGrain: 5,
    rewardWood: 70,
    rewardShards: 3,
    shieldLabel: 'حراسة متوسطة',
    accentHex: '#d9a558',
    roster: [
      { name: 'برق الأمل', breed: 'كشّاش', stars: 2, level: 4, path: 'hawk', atk: 54, def: 36, spd: 52, hp: 165 },
      { name: 'صخر الغية', breed: 'بناي', stars: 2, level: 4, path: 'fortress', atk: 38, def: 58, spd: 36, hp: 205 },
      { name: 'قائد الميدان', breed: 'غزار أحمر', stars: 2, level: 3, path: 'commander', atk: 46, def: 46, spd: 50, hp: 180 },
      { name: 'خطّاف السطوح', breed: 'زاجل', stars: 2, level: 3, path: 'hawk', atk: 50, def: 34, spd: 49, hp: 160 },
      { name: 'درع السلم', breed: 'مسوّد', stars: 2, level: 3, path: 'fortress', atk: 35, def: 54, spd: 34, hp: 198 },
    ],
  },
  {
    id: 'rival-tamer',
    name: 'قلعة أبو تامر',
    leader: 'أبو تامر',
    district: 'شارع الموقف القديم',
    difficulty: 'تحدّي',
    power: 1280,
    rewardPoints: 135,
    rewardGrain: 7,
    rewardWood: 100,
    rewardShards: 5,
    shieldLabel: 'تشكيلة صقور',
    accentHex: '#f59e0b',
    roster: [
      { name: 'سهم الغروب', breed: 'غزار أزرق', stars: 3, level: 6, path: 'hawk', atk: 78, def: 50, spd: 76, hp: 225 },
      { name: 'نار القلعة', breed: 'أحمر شقلباظ', stars: 2, level: 6, path: 'hawk', atk: 72, def: 48, spd: 70, hp: 215 },
      { name: 'جدار الأمل', breed: 'بلدي فاخر', stars: 3, level: 5, path: 'fortress', atk: 52, def: 82, spd: 50, hp: 280 },
      { name: 'راية الصقور', breed: 'زاجل سباق', stars: 3, level: 5, path: 'commander', atk: 65, def: 64, spd: 72, hp: 245 },
      { name: 'نمر السما', breed: 'كشّاش ملكي', stars: 2, level: 6, path: 'hawk', atk: 70, def: 46, spd: 68, hp: 210 },
    ],
  },
  {
    id: 'rival-hamdy',
    name: 'مملكة الأسطى حمدي',
    leader: 'الأسطى حمدي',
    district: 'الملعب الخماسي',
    difficulty: 'صعب',
    power: 1800,
    rewardPoints: 195,
    rewardGrain: 9,
    rewardWood: 135,
    rewardShards: 7,
    shieldLabel: 'دفاع حديدي',
    accentHex: '#e05a47',
    roster: [
      { name: 'رعد الملعب', breed: 'غزار أصيل', stars: 3, level: 8, path: 'hawk', atk: 105, def: 68, spd: 96, hp: 295 },
      { name: 'سور الفولاذ', breed: 'عبسي قديم', stars: 4, level: 8, path: 'fortress', atk: 74, def: 118, spd: 68, hp: 375 },
      { name: 'جنرال السرب', breed: 'مسوّد ملكي', stars: 3, level: 8, path: 'commander', atk: 90, def: 92, spd: 98, hp: 325 },
      { name: 'خنجر الريح', breed: 'زاجل حربي', stars: 3, level: 7, path: 'hawk', atk: 98, def: 64, spd: 92, hp: 285 },
      { name: 'حارس العرش', breed: 'بناي بطل', stars: 4, level: 7, path: 'fortress', atk: 70, def: 112, spd: 64, hp: 360 },
    ],
  },
  {
    id: 'rival-shehaby',
    name: 'حِصن الشهابي الكبير',
    leader: 'الحاج شهابي',
    district: 'بوابة مدينة الأمل',
    difficulty: 'خبير',
    power: 2500,
    rewardPoints: 280,
    rewardGrain: 12,
    rewardWood: 180,
    rewardShards: 10,
    shieldLabel: 'أبطال ٤ نجوم',
    accentHex: '#c084fc',
    roster: [
      { name: 'شهاب السماء', breed: 'غزار نادر', stars: 4, level: 10, path: 'hawk', atk: 142, def: 96, spd: 126, hp: 390 },
      { name: 'برج الحديد', breed: 'بلدي بطولي', stars: 4, level: 10, path: 'fortress', atk: 102, def: 158, spd: 90, hp: 495 },
      { name: 'قائد الفاتحين', breed: 'زاجل بطل', stars: 4, level: 10, path: 'commander', atk: 122, def: 126, spd: 132, hp: 430 },
      { name: 'نسر الليل', breed: 'كشّاش فاخر', stars: 4, level: 9, path: 'hawk', atk: 135, def: 90, spd: 120, hp: 375 },
      { name: 'درع العروبة', breed: 'مسوّد نادر', stars: 4, level: 9, path: 'fortress', atk: 98, def: 150, spd: 86, hp: 470 },
    ],
  },
  {
    id: 'rival-boss',
    name: 'عَرش أسطورة كيلو ٤.٥',
    leader: 'السلطان محمود',
    district: 'قمة أبراج القاهرة',
    difficulty: 'زعيم',
    power: 3400,
    rewardPoints: 420,
    rewardGrain: 18,
    rewardWood: 260,
    rewardShards: 16,
    shieldLabel: 'معركة أسطورية',
    accentHex: '#fbbf24',
    roster: [
      { name: 'تاج السماء', breed: 'أسطوري ذهبي', stars: 5, level: 12, path: 'commander', atk: 175, def: 172, spd: 170, hp: 560 },
      { name: 'صاعقة العرش', breed: 'غزار إمبراطوري', stars: 5, level: 12, path: 'hawk', atk: 198, def: 128, spd: 175, hp: 510 },
      { name: 'قلعة الرخام', breed: 'عبسي ملكي', stars: 5, level: 12, path: 'fortress', atk: 138, def: 215, spd: 124, hp: 660 },
      { name: 'مخلب الفجر', breed: 'زاجل إمبراطوري', stars: 5, level: 11, path: 'hawk', atk: 190, def: 124, spd: 168, hp: 495 },
      { name: 'الوزير الحارس', breed: 'مسوّد إمبراطوري', stars: 5, level: 11, path: 'commander', atk: 164, def: 165, spd: 162, hp: 540 },
    ],
  },
];

export const RARITY_LABEL: Record<BirdRarity, string> = {
  common: 'عادي',
  rare: 'نادر',
  epic: 'بطولي',
  legendary: 'أسطوري',
};

export const RARITY_COLOR: Record<BirdRarity, string> = {
  common: '#94a3b8',
  rare: '#4fb39a',
  epic: '#c084fc',
  legendary: '#fbbf24',
};

export function rarityForStars(stars: number): BirdRarity {
  if (stars >= 5) return 'legendary';
  if (stars === 4) return 'epic';
  if (stars >= 2) return 'rare';
  return 'common';
}

export function starUpgradeCost(currentStars: number): { points: number; grain: number; shards: number } {
  const s = Math.max(1, Math.min(4, currentStars));
  return {
    points: s === 1 ? 50 : s === 2 ? 95 : s === 3 ? 165 : 260,
    grain: s === 1 ? 3 : s === 2 ? 5 : s === 3 ? 8 : 12,
    shards: s === 1 ? 3 : s === 2 ? 6 : s === 3 ? 10 : 16,
  };
}

export function levelUpCost(currentLevel: number): { points: number; grain: number } {
  return {
    points: 18 + currentLevel * 12,
    grain: Math.max(1, Math.ceil(currentLevel / 3)),
  };
}

export function computeBirdStats(bird: KingdomPigeon, kingdom: KingdomState): ComputedBirdStats {
  const starMult = 1 + (bird.stars - 1) * 0.28;
  const lvlMult = 1 + (bird.level - 1) * 0.11;

  let atkBonus = 0;
  let defBonus = 0;
  let spdBonus = 0;
  let hpBonus = 0;
  let critPct = 10;
  let dodgePct = 7;

  // Path bonuses
  if (bird.path === 'hawk') {
    atkBonus += bird.pathTier === 1 ? 0.14 : bird.pathTier === 2 ? 0.28 : bird.pathTier >= 3 ? 0.46 : 0.06;
    spdBonus += bird.pathTier >= 2 ? 0.1 : 0.04;
    critPct += bird.pathTier === 1 ? 6 : bird.pathTier === 2 ? 9 : bird.pathTier >= 3 ? 16 : 3;
  } else if (bird.path === 'fortress') {
    defBonus += bird.pathTier === 1 ? 0.16 : bird.pathTier === 2 ? 0.32 : bird.pathTier >= 3 ? 0.52 : 0.06;
    hpBonus += bird.pathTier === 1 ? 0.12 : bird.pathTier === 2 ? 0.24 : bird.pathTier >= 3 ? 0.4 : 0.05;
  } else {
    spdBonus += bird.pathTier === 1 ? 0.12 : bird.pathTier === 2 ? 0.22 : bird.pathTier >= 3 ? 0.36 : 0.05;
    atkBonus += bird.pathTier === 2 ? 0.12 : bird.pathTier >= 3 ? 0.22 : 0.03;
    defBonus += bird.pathTier === 2 ? 0.12 : bird.pathTier >= 3 ? 0.22 : 0.03;
    dodgePct += bird.pathTier >= 1 ? 8 : 4;
  }

  // Medals bonuses
  bird.medals.forEach((m) => {
    if (m === 'first_blood') atkBonus += 0.06;
    if (m === 'iron_wing') defBonus += 0.08;
    if (m === 'sky_hawk') critPct += 10;
    if (m === 'streak_flame') {
      atkBonus += 0.08;
      defBonus += 0.08;
      spdBonus += 0.08;
    }
    if (m === 'giant_slayer') {
      atkBonus += 0.12;
      spdBonus += 0.12;
    }
    if (m === 'crowned_star') {
      atkBonus += 0.15;
      defBonus += 0.15;
      hpBonus += 0.15;
    }
  });

  // Kingdom buildings bonuses
  const citadelLvl = kingdom.buildings.citadel?.level || 1;
  const trainingLvl = kingdom.buildings.training?.level || 1;
  const towerLvl = kingdom.buildings.tower?.level || 1;

  atkBonus += (citadelLvl - 1) * 0.04 + (trainingLvl - 1) * 0.06;
  spdBonus += (citadelLvl - 1) * 0.04 + (trainingLvl - 1) * 0.06;
  defBonus += (citadelLvl - 1) * 0.04 + (towerLvl - 1) * 0.06;
  hpBonus += (citadelLvl - 1) * 0.04;

  const atk = Math.round(bird.baseAtk * starMult * lvlMult * (1 + atkBonus));
  const def = Math.round(bird.baseDef * starMult * lvlMult * (1 + defBonus));
  const spd = Math.round(bird.baseSpd * starMult * lvlMult * (1 + spdBonus));
  const maxHp = Math.round(bird.baseHp * starMult * lvlMult * (1 + hpBonus));
  const power = Math.round(atk * 1.45 + def * 1.3 + spd * 1.15 + maxHp * 0.35 + bird.medals.length * 18);

  return {
    atk,
    def,
    spd,
    maxHp,
    critPct: Math.min(55, critPct),
    dodgePct: Math.min(35, dodgePct),
    power,
  };
}

export function computeSquadSynergy(squad: KingdomPigeon[]): SquadSynergy {
  let hawks = 0;
  let forts = 0;
  let cmds = 0;
  squad.forEach((b) => {
    if (b.path === 'hawk') hawks++;
    else if (b.path === 'fortress') forts++;
    else cmds++;
  });
  if (hawks >= 1 && forts >= 1 && cmds >= 1 && squad.length === 5) {
    return {
      label: 'تشكيلة التوازن الملكي',
      bonusDesc: '+12% هجوم · +12% دفاع · +10% سرعة',
      atkMult: 1.12,
      defMult: 1.12,
      spdMult: 1.1,
    };
  }
  if (hawks >= 3) {
    return {
      label: 'انقضاض الصقور الكاسح',
      bonusDesc: '+16% هجوم · +8% سرعة',
      atkMult: 1.16,
      defMult: 1.0,
      spdMult: 1.08,
    };
  }
  if (forts >= 3) {
    return {
      label: 'حصن الأمل الحديدي',
      bonusDesc: '+18% دفاع',
      atkMult: 1.0,
      defMult: 1.18,
      spdMult: 1.0,
    };
  }
  if (cmds >= 2) {
    return {
      label: 'مناورة السرب الذهبي',
      bonusDesc: '+10% سرعة · +8% هجوم ودفاع',
      atkMult: 1.08,
      defMult: 1.08,
      spdMult: 1.1,
    };
  }
  return {
    label: 'تشكيلة حرة',
    bonusDesc: 'امزج المسارات لتفعيل مكافأة التناغم',
    atkMult: 1.0,
    defMult: 1.0,
    spdMult: 1.0,
  };
}

export function computeSquadPower(kingdom: KingdomState): number {
  const squad = kingdom.squadIds
    .map((id) => kingdom.pigeons.find((p) => p.id === id))
    .filter((p): p is KingdomPigeon => Boolean(p));
  const syn = computeSquadSynergy(squad);
  const base = squad.reduce((sum, b) => sum + computeBirdStats(b, kingdom).power, 0);
  const avgMult = (syn.atkMult + syn.defMult + syn.spdMult) / 3;
  return Math.round(base * avgMult);
}

export function computeTotalKingdomPower(kingdom: KingdomState): number {
  const flockPower = kingdom.pigeons.reduce((sum, b) => sum + computeBirdStats(b, kingdom).power, 0);
  const bldPower = Object.values(kingdom.buildings).reduce((s, b) => s + b.level * 55, 0);
  return flockPower + bldPower;
}

const STARTER_COLORS = ['#4fb39a', '#e05a47', '#d9a558', '#60a5fa', '#c084fc'];

export function createStarterKingdom(loftName = 'مملكة الأمل'): KingdomState {
  const starters: KingdomPigeon[] = [
    {
      id: 'k-sultan',
      name: 'سلطان الأمل',
      breed: 'غزار أصيل',
      fromLogbook: false,
      level: 2,
      stars: 2,
      rarity: 'rare',
      path: 'hawk',
      pathTier: 0,
      baseAtk: 42,
      baseDef: 28,
      baseSpd: 40,
      baseHp: 135,
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[1],
    },
    {
      id: 'k-hisn',
      name: 'حِصن الفجر',
      breed: 'عبسي قديم',
      fromLogbook: false,
      level: 2,
      stars: 1,
      rarity: 'common',
      path: 'fortress',
      pathTier: 0,
      baseAtk: 28,
      baseDef: 44,
      baseSpd: 28,
      baseHp: 165,
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[0],
    },
    {
      id: 'k-raya',
      name: 'راية السرب',
      breed: 'زاجل سباق',
      fromLogbook: false,
      level: 2,
      stars: 1,
      rarity: 'common',
      path: 'commander',
      pathTier: 0,
      baseAtk: 35,
      baseDef: 34,
      baseSpd: 42,
      baseHp: 145,
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[2],
    },
    {
      id: 'k-saqr',
      name: 'صقر الغروب',
      breed: 'كشّاش',
      fromLogbook: false,
      level: 1,
      stars: 1,
      rarity: 'common',
      path: 'hawk',
      pathTier: 0,
      baseAtk: 39,
      baseDef: 26,
      baseSpd: 38,
      baseHp: 128,
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[3],
    },
    {
      id: 'k-najma',
      name: 'نجمة كيلو ٤.٥',
      breed: 'مسوّد فاخر',
      fromLogbook: false,
      level: 1,
      stars: 1,
      rarity: 'common',
      path: 'fortress',
      pathTier: 0,
      baseAtk: 29,
      baseDef: 40,
      baseSpd: 32,
      baseHp: 155,
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[4],
    },
  ];

  return {
    kingdomName: loftName || 'مملكة الأمل',
    wood: 120,
    shards: 8,
    shieldUntil: Date.now() + 2 * 60 * 60 * 1000,
    lastTributeMs: Date.now() - 4 * 60 * 1000, // ready to collect soon!
    winStreak: 0,
    bestStreak: 0,
    totalWins: 0,
    totalLosses: 0,
    buildings: {
      citadel: { level: 1 },
      nests: { level: 1 },
      store: { level: 1 },
      training: { level: 1 },
      tower: { level: 1 },
    },
    pigeons: starters,
    squadIds: starters.map((s) => s.id),
    reports: [],
    lastBattleMs: 0,
  };
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// Merge real pigeon names from دفتر الحمام into the Kingdom roster (idempotent)
export function mergeLogbookBirdsIntoKingdom(
  kingdom: KingdomState,
  logbookNames: string[]
): KingdomState {
  if (!logbookNames || logbookNames.length === 0) return kingdom;
  const existingNames = new Set(kingdom.pigeons.map((p) => p.name.trim()));
  const additions: KingdomPigeon[] = [];
  const paths: UpgradePath[] = ['hawk', 'fortress', 'commander'];

  logbookNames.forEach((rawName) => {
    const clean = String(rawName || '').trim();
    if (!clean || existingNames.has(clean)) return;
    existingNames.add(clean);
    const seed = hashSeed(clean);
    const path = paths[seed % 3];
    const stars = seed % 5 === 0 ? 2 : 1;
    additions.push({
      id: `lb-${seed.toString(36)}-${additions.length}`,
      name: clean,
      breed: 'من دفتر الحمام',
      fromLogbook: true,
      level: 1 + (seed % 2),
      stars,
      rarity: rarityForStars(stars),
      path,
      pathTier: 0,
      baseAtk: 34 + (seed % 11),
      baseDef: 32 + ((seed >> 2) % 12),
      baseSpd: 34 + ((seed >> 4) % 10),
      baseHp: 135 + ((seed >> 6) % 30),
      hpPct: 100,
      medals: [],
      wins: 0,
      battles: 0,
      colorHex: STARTER_COLORS[seed % STARTER_COLORS.length],
    });
  });

  if (additions.length === 0) return kingdom;
  return {
    ...kingdom,
    pigeons: [...kingdom.pigeons, ...additions],
  };
}

export function getTributeYield(kingdom: KingdomState): BattleLoot {
  const cLvl = kingdom.buildings.citadel.level;
  const sLvl = kingdom.buildings.store.level;
  const nLvl = kingdom.buildings.nests.level;
  return {
    points: 20 + cLvl * 12,
    grain: 2 + sLvl,
    wood: 22 + sLvl * 18,
    shards: Math.max(1, Math.floor(nLvl / 2) + 1),
  };
}

export const TRIBUTE_COOLDOWN_MS = 3 * 60 * 1000; // every 3 minutes for snappy, motivating flow

interface SimUnit {
  id: string;
  name: string;
  breed: string;
  stars: number;
  path: UpgradePath;
  side: 'attacker' | 'defender';
  atk: number;
  def: number;
  spd: number;
  maxHp: number;
  hp: number;
  critPct: number;
  dodgePct: number;
  damageDealt: number;
  damageBlocked: number;
  crits: number;
  dodges: number;
  kos: number;
}

const ROUND_TITLES = [
  'الموجة الأولى: الانطلاقة',
  'الموجة الثانية: مناوشات السماء',
  'الموجة الثالثة: الالتحام الأوسط',
  'الموجة الرابعة: لحظة الحسم',
  'الموجة الخامسة: الضربة الأخيرة',
];

export function simulateKingdomBattle(
  kingdom: KingdomState,
  rival: RivalKingdom
): { report: BattleReport; updatedKingdom: KingdomState } {
  const squad = kingdom.squadIds
    .map((id) => kingdom.pigeons.find((p) => p.id === id))
    .filter((p): p is KingdomPigeon => Boolean(p))
    .slice(0, 5);

  const synergy = computeSquadSynergy(squad);
  const attackerUnits: SimUnit[] = squad.map((b) => {
    const st = computeBirdStats(b, kingdom);
    const hpStart = Math.max(Math.round(st.maxHp * 0.25), Math.round(st.maxHp * (b.hpPct / 100)));
    return {
      id: b.id,
      name: b.name,
      breed: b.breed,
      stars: b.stars,
      path: b.path,
      side: 'attacker',
      atk: Math.round(st.atk * synergy.atkMult),
      def: Math.round(st.def * synergy.defMult),
      spd: Math.round(st.spd * synergy.spdMult),
      maxHp: st.maxHp,
      hp: hpStart,
      critPct: st.critPct,
      dodgePct: st.dodgePct,
      damageDealt: 0,
      damageBlocked: 0,
      crits: 0,
      dodges: 0,
      kos: 0,
    };
  });

  const defenderUnits: SimUnit[] = rival.roster.map((r, i) => ({
    id: `${rival.id}-${i}`,
    name: r.name,
    breed: r.breed,
    stars: r.stars,
    path: r.path,
    side: 'defender',
    atk: r.atk,
    def: r.def,
    spd: r.spd,
    maxHp: r.hp,
    hp: r.hp,
    critPct: r.path === 'hawk' ? 16 : 9,
    dodgePct: r.path === 'commander' ? 13 : 6,
    damageDealt: 0,
    damageBlocked: 0,
    crits: 0,
    dodges: 0,
    kos: 0,
  }));

  const attackerPower = Math.round(
    attackerUnits.reduce((s, u) => s + u.atk * 1.45 + u.def * 1.3 + u.spd * 1.15 + u.maxHp * 0.35, 0)
  );
  const defenderPower = rival.power;

  const totalAtkMax = attackerUnits.reduce((s, u) => s + u.maxHp, 0) || 1;
  const totalDefMax = defenderUnits.reduce((s, u) => s + u.maxHp, 0) || 1;

  const rounds: BattleRoundLog[] = [];

  for (let round = 1; round <= 5; round++) {
    const aliveAtk = attackerUnits.filter((u) => u.hp > 0);
    const aliveDef = defenderUnits.filter((u) => u.hp > 0);
    if (aliveAtk.length === 0 || aliveDef.length === 0) break;

    const highlights: string[] = [];
    let tag: BattleRoundLog['tag'] = 'clash';

    // Order units by speed with slight excitement variance
    const turnOrder = [...aliveAtk, ...aliveDef].sort(
      (a, b) => b.spd + Math.random() * 14 - (a.spd + Math.random() * 14)
    );

    turnOrder.forEach((actor) => {
      if (actor.hp <= 0) return;
      const foes = (actor.side === 'attacker' ? defenderUnits : attackerUnits).filter((u) => u.hp > 0);
      if (foes.length === 0) return;
      // Pick target (tend toward fortress defenders slightly)
      const target =
        foes.find((f) => f.path === 'fortress' && Math.random() < 0.4) ||
        foes[Math.floor(Math.random() * foes.length)];

      // Dodge roll
      if (Math.random() * 100 < target.dodgePct) {
        target.dodges++;
        if (highlights.length < 3) {
          highlights.push(`${target.name} راوغ انقضاض ${actor.name} ببراعة!`);
        }
        return;
      }

      const isCrit = Math.random() * 100 < actor.critPct;
      const mitigation = target.def * 0.42;
      const raw = actor.atk * (0.92 + Math.random() * 0.24) * (isCrit ? 1.55 : 1);
      const dealt = Math.max(8, Math.round(raw - mitigation));
      const blocked = Math.max(0, Math.round(raw - dealt));

      actor.damageDealt += dealt;
      target.damageBlocked += blocked;
      target.hp = Math.max(0, target.hp - dealt);

      if (isCrit) {
        actor.crits++;
        tag = 'crit';
        if (highlights.length < 3) {
          highlights.push(`ضربة قاضية! ${actor.name} ضرب ${target.name} بقوة ${dealt}`);
        }
      } else if (actor.path === 'commander' && Math.random() < 0.22 && highlights.length < 3) {
        tag = 'rally';
        highlights.push(`${actor.name} وجّه السرب لالتفاف تكتيكي (${dealt} ضرر)`);
      }

      if (target.hp === 0) {
        actor.kos++;
        tag = 'ko';
        highlights.push(`${actor.name} أخرج ${target.name} من السماء!`);
      }
    });

    if (highlights.length === 0) {
      highlights.push('اشتباك جوي متكافئ بين السربين فوق أسطح مدينة الأمل.');
    }

    const atkHpPct = Math.round(
      (attackerUnits.reduce((s, u) => s + u.hp, 0) / totalAtkMax) * 100
    );
    const defHpPct = Math.round(
      (defenderUnits.reduce((s, u) => s + u.hp, 0) / totalDefMax) * 100
    );

    rounds.push({
      round,
      title: ROUND_TITLES[round - 1] || `الموجة ${round}`,
      attackerHpPct: atkHpPct,
      defenderHpPct: defHpPct,
      highlights: highlights.slice(0, 3),
      tag,
    });
  }

  const finalAtkHpPct = attackerUnits.reduce((s, u) => s + u.hp, 0) / totalAtkMax;
  const finalDefHpPct = defenderUnits.reduce((s, u) => s + u.hp, 0) / totalDefMax;
  const victory =
    defenderUnits.every((u) => u.hp === 0) ||
    (!attackerUnits.every((u) => u.hp === 0) && finalAtkHpPct >= finalDefHpPct);

  // Pick MVP from attacker side
  let mvpId = attackerUnits[0]?.id || '';
  let bestScore = -1;
  attackerUnits.forEach((u) => {
    const score = u.damageDealt + u.damageBlocked * 0.7 + u.kos * 60 + u.crits * 25;
    if (score > bestScore) {
      bestScore = score;
      mvpId = u.id;
    }
  });

  const nextStreak = victory ? kingdom.winStreak + 1 : 0;
  const streakMult = victory ? Math.min(1.75, 1 + (nextStreak - 1) * 0.15) : 0.25;

  const loot: BattleLoot = {
    points: Math.round(rival.rewardPoints * streakMult),
    grain: victory ? rival.rewardGrain : 1,
    wood: Math.round(rival.rewardWood * streakMult),
    shards: victory ? Math.round(rival.rewardShards * (nextStreak >= 3 ? 1.3 : 1)) : 1,
  };

  const newMedals: { birdName: string; medalId: MedalId }[] = [];

  const updatedPigeons = kingdom.pigeons.map((bird) => {
    const sim = attackerUnits.find((u) => u.id === bird.id);
    if (!sim) return bird;
    const nextMedals = [...bird.medals];
    const grant = (m: MedalId) => {
      if (!nextMedals.includes(m)) {
        nextMedals.push(m);
        newMedals.push({ birdName: bird.name, medalId: m });
      }
    };

    if (victory) grant('first_blood');
    if (sim.damageBlocked >= 65 && sim.hp > 0) grant('iron_wing');
    if (sim.crits >= 2 || sim.id === mvpId) grant('sky_hawk');
    if (victory && nextStreak >= 3) grant('streak_flame');
    if (victory && defenderPower > attackerPower * 1.05) grant('giant_slayer');

    const newHpPct = Math.max(25, Math.min(100, Math.round((sim.hp / sim.maxHp) * 100)));
    return {
      ...bird,
      wins: bird.wins + (victory ? 1 : 0),
      battles: bird.battles + 1,
      hpPct: victory ? Math.max(55, newHpPct) : newHpPct,
      medals: nextMedals,
    };
  });

  const mapUnit = (u: SimUnit): BattleUnitReport => ({
    id: u.id,
    name: u.name,
    breed: u.breed,
    stars: u.stars,
    path: u.path,
    side: u.side,
    maxHp: u.maxHp,
    hpLeft: u.hp,
    damageDealt: u.damageDealt,
    damageBlocked: u.damageBlocked,
    crits: u.crits,
    dodges: u.dodges,
    kos: u.kos,
    isMvp: u.side === 'attacker' && u.id === mvpId,
  });

  const mvpName = attackerUnits.find((u) => u.id === mvpId)?.name || '';
  const summaryText = victory
    ? `انتصار حاسم على ${rival.name}! تألّق «${mvpName}» وحصدت +${loot.points} نقطة و +${loot.shards} شظايا نجوم${nextStreak >= 2 ? ` (سلسلة ${nextStreak} انتصارات!)` : ''}.`
    : `تراجع السرب أمام ${rival.name} — طوّر النجوم والمسارات أو بدّل التشكيلة ثم أعد الهجوم!`;

  const report: BattleReport = {
    id: `br-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAtMs: Date.now(),
    rivalId: rival.id,
    rivalName: rival.name,
    rivalLeader: rival.leader,
    victory,
    attackerPower,
    defenderPower,
    synergyLabel: synergy.label,
    winStreakAfter: nextStreak,
    loot,
    newMedals,
    rounds,
    attackerUnits: attackerUnits.map(mapUnit),
    defenderUnits: defenderUnits.map(mapUnit),
    summaryText,
  };

  const updatedKingdom: KingdomState = {
    ...kingdom,
    wood: kingdom.wood + loot.wood,
    shards: kingdom.shards + loot.shards,
    winStreak: nextStreak,
    bestStreak: Math.max(kingdom.bestStreak, nextStreak),
    totalWins: kingdom.totalWins + (victory ? 1 : 0),
    totalLosses: kingdom.totalLosses + (victory ? 0 : 1),
    pigeons: updatedPigeons,
    reports: [report, ...kingdom.reports].slice(0, 20),
    lastBattleMs: Date.now(),
  };

  return { report, updatedKingdom };
}
