export interface FancierRank {
  title: string;
  minPoints: number;
  nextPoints: number | null;
  progressPct: number;
  accent: string;
}

const RANK_TIERS: { title: string; min: number; accent: string }[] = [
  { title: 'مبتدئ في الغية', min: 0, accent: '#94a3b8' },
  { title: 'غاوي حيّ', min: 200, accent: '#4fb39a' },
  { title: 'معلم غية', min: 500, accent: '#d9a558' },
  { title: 'كبير كيلو ٤.٥', min: 900, accent: '#f4a261' },
  { title: 'أسطورة مدينة الأمل', min: 1500, accent: '#fbbf24' },
];

export function getFancierRank(points: number): FancierRank {
  const pts = Math.max(0, Math.round(points || 0));
  let idx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (pts >= RANK_TIERS[i].min) idx = i;
  }
  const cur = RANK_TIERS[idx];
  const next = RANK_TIERS[idx + 1] || null;
  const progressPct = next
    ? Math.min(100, Math.max(0, Math.round(((pts - cur.min) / (next.min - cur.min)) * 100)))
    : 100;
  return {
    title: cur.title,
    minPoints: cur.min,
    nextPoints: next ? next.min : null,
    progressPct,
    accent: cur.accent,
  };
}

export type QuestId = 'greet' | 'whistle' | 'feed' | 'pickup';

export interface DailyQuestDef {
  id: QuestId;
  title: string;
  desc: string;
  goal: number;
  rewardPoints: number;
  rewardGrain: number;
}

export const DAILY_QUEST_DEFS: DailyQuestDef[] = [
  {
    id: 'greet',
    title: 'تحية الجيران',
    desc: 'سلّم على ٢ من غواة مدينة الأمل',
    goal: 2,
    rewardPoints: 35,
    rewardGrain: 3,
  },
  {
    id: 'whistle',
    title: 'وقت الغية',
    desc: 'صفّر لإطلاق السرب ٣ مرات',
    goal: 3,
    rewardPoints: 30,
    rewardGrain: 2,
  },
  {
    id: 'feed',
    title: 'كُلفة من القلب',
    desc: 'ارمِ الكُلفة للحمام مرتين',
    goal: 2,
    rewardPoints: 40,
    rewardGrain: 3,
  },
  {
    id: 'pickup',
    title: 'لفّة في ٤.٥',
    desc: 'اجمع ٣ أكياس كُلفة أو ريش ذهبي',
    goal: 3,
    rewardPoints: 50,
    rewardGrain: 4,
  },
];

export interface DailyQuestState {
  dateKey: string;
  progress: Record<QuestId, number>;
  claimed: Record<QuestId, boolean>;
}

export function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createFreshDailyState(): DailyQuestState {
  return {
    dateKey: todayDateKey(),
    progress: { greet: 0, whistle: 0, feed: 0, pickup: 0 },
    claimed: { greet: false, whistle: false, feed: false, pickup: false },
  };
}

export function loadDailyQuestState(storageKey: string): DailyQuestState {
  const fresh = createFreshDailyState();
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<DailyQuestState>;
    if (!parsed || parsed.dateKey !== fresh.dateKey) return fresh;
    return {
      dateKey: fresh.dateKey,
      progress: {
        greet: Math.max(0, Number(parsed.progress?.greet) || 0),
        whistle: Math.max(0, Number(parsed.progress?.whistle) || 0),
        feed: Math.max(0, Number(parsed.progress?.feed) || 0),
        pickup: Math.max(0, Number(parsed.progress?.pickup) || 0),
      },
      claimed: {
        greet: Boolean(parsed.claimed?.greet),
        whistle: Boolean(parsed.claimed?.whistle),
        feed: Boolean(parsed.claimed?.feed),
        pickup: Boolean(parsed.claimed?.pickup),
      },
    };
  } catch {
    return fresh;
  }
}

export interface RaceCheckpoint {
  id: string;
  label: string;
  x: number;
  z: number;
  radius: number;
}

export const RACE_CHECKPOINTS: RaceCheckpoint[] = [
  { id: 'cp-mosque', label: 'مسجد الأمل', x: -52, z: -92, radius: 14 },
  { id: 'cp-busstop', label: 'موقف الميكروباص', x: 16, z: -114, radius: 14 },
  { id: 'cp-pitch', label: 'الملعب الخماسي', x: 56, z: -92, radius: 14 },
  { id: 'cp-finish', label: 'برج الحمام (النهاية)', x: 0, z: 9, radius: 12 },
];

export const GRAIN_PACK_COST = 25;
export const GRAIN_PACK_AMOUNT = 5;
export const RACE_REWARD_NORMAL = 80;
export const RACE_REWARD_FAST = 120;
export const RACE_FAST_SECONDS = 48;
