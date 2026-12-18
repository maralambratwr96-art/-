import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Castle,
  Compass,
  FileText,
  Flame,
  Heart,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  BUILDING_DEFINITIONS,
  MEDAL_DEFINITIONS,
  PATH_DEFINITIONS,
  RARITY_COLOR,
  RARITY_LABEL,
  RIVAL_KINGDOMS,
  TRIBUTE_COOLDOWN_MS,
  computeBirdStats,
  computeSquadPower,
  computeSquadSynergy,
  computeTotalKingdomPower,
  getTributeYield,
  levelUpCost,
  rarityForStars,
  simulateKingdomBattle,
  starUpgradeCost,
} from '../data/kingdomEngine';
import { BattleArena3D } from './BattleArena3D';
import { HeroPigeon3D } from './HeroPigeon3D';
import { KingdomCitadel3D } from './KingdomCitadel3D';
import type { PlayerStats } from '../data/worldData';
import type {
  BattleReport,
  BuildingKey,
  KingdomPigeon,
  KingdomState,
  MedalId,
  RivalKingdom,
  UpgradePath,
} from '../types/kingdom';
import { soundEngine } from '../utils/audio';
import { BattleReportModal } from './BattleReportModal';

type HubTab = 'citadel' | 'heroes' | 'squad' | 'raids' | 'reports';

const FORMATION_SLOTS = [
  'قائد المقدمة',
  'جناح أيمن',
  'جناح أيسر',
  'خط الدفاع',
  'ضربة الحسم',
];

interface KingdomHubProps {
  kingdom: KingdomState;
  stats: PlayerStats;
  initialTab?: HubTab;
  onUpdateKingdom: (next: KingdomState) => void;
  onUpdateStats: (next: PlayerStats, logText?: string) => void;
  onExit: () => void;
  onEnterWorld3D?: () => void;
}

function formatDuration(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (min >= 60) {
    const hr = Math.floor(min / 60);
    return `${hr}س ${min % 60}د`;
  }
  return `${min}:${String(rem).padStart(2, '0')}`;
}

export const KingdomHub: React.FC<KingdomHubProps> = ({
  kingdom,
  stats,
  initialTab = 'citadel',
  onUpdateKingdom,
  onUpdateStats,
  onExit,
  onEnterWorld3D,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [heroFilter, setHeroFilter] = useState<'all' | 'squad' | 'logbook'>('all');
  const [selectedBirdId, setSelectedBirdId] = useState<string>(
    kingdom.pigeons[0]?.id || ''
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [focusedBuilding, setFocusedBuilding] = useState<BuildingKey | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeReport, setActiveReport] = useState<BattleReport | null>(null);

  // Live 5-round animated battle theater state
  const [liveBattle, setLiveBattle] = useState<{
    rival: RivalKingdom;
    report: BattleReport;
    pendingKingdom: KingdomState;
    visibleRound: number;
    finished: boolean;
  } | null>(null);
  const battleTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(id);
      if (battleTimerRef.current !== null) window.clearInterval(battleTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const selectedBird = useMemo<KingdomPigeon | null>(
    () => kingdom.pigeons.find((p) => p.id === selectedBirdId) || kingdom.pigeons[0] || null,
    [kingdom.pigeons, selectedBirdId]
  );

  const squadBirds = useMemo<KingdomPigeon[]>(
    () =>
      kingdom.squadIds
        .map((id) => kingdom.pigeons.find((p) => p.id === id))
        .filter((p): p is KingdomPigeon => Boolean(p)),
    [kingdom.pigeons, kingdom.squadIds]
  );

  const synergy = useMemo(() => computeSquadSynergy(squadBirds), [squadBirds]);
  const squadPower = useMemo(() => computeSquadPower(kingdom), [kingdom]);
  const totalPower = useMemo(() => computeTotalKingdomPower(kingdom), [kingdom]);
  const tributeYield = useMemo(() => getTributeYield(kingdom), [kingdom]);

  const tributeLeftMs = Math.max(0, kingdom.lastTributeMs + TRIBUTE_COOLDOWN_MS - nowMs);
  const tributeReady = tributeLeftMs === 0;
  const shieldLeftMs = Math.max(0, kingdom.shieldUntil - nowMs);

  const filteredHeroes = useMemo(() => {
    return kingdom.pigeons.filter((p) => {
      if (heroFilter === 'squad') return kingdom.squadIds.includes(p.id);
      if (heroFilter === 'logbook') return p.fromLogbook;
      return true;
    });
  }, [heroFilter, kingdom.pigeons, kingdom.squadIds]);

  const handleCollectTribute = () => {
    if (!tributeReady) return;
    soundEngine.playPickupChime();
    onUpdateKingdom({
      ...kingdom,
      wood: kingdom.wood + tributeYield.wood,
      shards: kingdom.shards + tributeYield.shards,
      lastTributeMs: Date.now(),
    });
    onUpdateStats(
      {
        ...stats,
        points: stats.points + tributeYield.points,
        grain: stats.grain + tributeYield.grain,
      },
      `جباية مملكة الغاوي (+${tributeYield.points} نقطة · +${tributeYield.shards} شظايا)`
    );
    flashNotice(
      `تم تحصيل الجزية: +${tributeYield.points} نقطة · +${tributeYield.grain} كُلفة · +${tributeYield.wood} خشب · +${tributeYield.shards} شظايا`
    );
  };

  const handleRenewShield = () => {
    const cost = 60;
    if (stats.points < cost) {
      flashNotice(`تحتاج ${cost} نقطة لتفعيل درع الحماية`);
      return;
    }
    const extraHours = 4 + (kingdom.buildings.tower.level - 1) * 0.25;
    soundEngine.playGreetChime();
    onUpdateStats({ ...stats, points: stats.points - cost });
    onUpdateKingdom({
      ...kingdom,
      shieldUntil: Math.max(Date.now(), kingdom.shieldUntil) + extraHours * 60 * 60 * 1000,
    });
    flashNotice(`تم تفعيل درع القلعة لمدة ${Math.round(extraHours)} ساعات`);
  };

  const handleUpgradeBuilding = (key: BuildingKey) => {
    const meta = BUILDING_DEFINITIONS.find((b) => b.key === key);
    if (!meta) return;
    const cur = kingdom.buildings[key].level;
    if (cur >= 10) {
      flashNotice('المبنى وصل للحد الأقصى (المستوى ١٠)');
      return;
    }
    if (key !== 'citadel' && cur >= kingdom.buildings.citadel.level + 1) {
      flashNotice('طوّر قلعة الغية الرئيسية أولاً لفتح هذا المستوى');
      return;
    }
    const cost = meta.upgradeCost(cur);
    if (stats.points < cost.points || kingdom.wood < cost.wood) {
      flashNotice(`تحتاج ${cost.points} نقطة و ${cost.wood} خشب للترقية`);
      return;
    }
    soundEngine.playUpgradeStar();
    onUpdateStats(
      { ...stats, points: stats.points - cost.points },
      `ترقية ${meta.name} إلى المستوى ${cur + 1}`
    );
    onUpdateKingdom({
      ...kingdom,
      wood: kingdom.wood - cost.wood,
      buildings: {
        ...kingdom.buildings,
        [key]: { level: cur + 1 },
      },
    });
    flashNotice(`تمت ترقية ${meta.name} إلى المستوى ${cur + 1}!`);
  };

  const handleLevelUpBird = (bird: KingdomPigeon) => {
    const cost = levelUpCost(bird.level);
    if (stats.points < cost.points || stats.grain < cost.grain) {
      flashNotice(`تحتاج ${cost.points} نقطة و ${cost.grain} كُلفة للتدريب`);
      return;
    }
    soundEngine.playGreetChime();
    onUpdateStats({
      ...stats,
      points: stats.points - cost.points,
      grain: stats.grain - cost.grain,
    });
    onUpdateKingdom({
      ...kingdom,
      pigeons: kingdom.pigeons.map((p) =>
        p.id === bird.id ? { ...p, level: p.level + 1 } : p
      ),
    });
    flashNotice(`تم تدريب «${bird.name}» إلى المستوى ${bird.level + 1}`);
  };

  const handleStarUpgrade = (bird: KingdomPigeon) => {
    if (bird.stars >= 5) {
      flashNotice('الطائر وصل للذروة: ٥ نجوم أسطورية!');
      return;
    }
    const cost = starUpgradeCost(bird.stars);
    if (
      stats.points < cost.points ||
      stats.grain < cost.grain ||
      kingdom.shards < cost.shards
    ) {
      flashNotice(
        `تحتاج ${cost.points} نقطة · ${cost.grain} كُلفة · ${cost.shards} شظايا نجوم`
      );
      return;
    }
    const nextStars = bird.stars + 1;
    const nextMedals: MedalId[] = [...bird.medals];
    let crownUnlocked = false;
    if (nextStars === 5 && !nextMedals.includes('crowned_star')) {
      nextMedals.push('crowned_star');
      crownUnlocked = true;
    }
    soundEngine.playUpgradeStar();
    onUpdateStats(
      {
        ...stats,
        points: stats.points - cost.points,
        grain: stats.grain - cost.grain,
      },
      `ترقية «${bird.name}» إلى ${nextStars} نجوم${crownUnlocked ? ' + وسام التاج الذهبي!' : ''}`
    );
    onUpdateKingdom({
      ...kingdom,
      shards: kingdom.shards - cost.shards,
      pigeons: kingdom.pigeons.map((p) =>
        p.id === bird.id
          ? {
              ...p,
              stars: nextStars,
              rarity: rarityForStars(nextStars),
              medals: nextMedals,
            }
          : p
      ),
    });
    flashNotice(
      crownUnlocked
        ? `مبروك! «${bird.name}» وصل ٥ نجوم وحصل على وسام التاج الذهبي!`
        : `ترقية رائعة! «${bird.name}» أصبح ${nextStars} نجوم`
    );
  };

  const handleSwitchPath = (bird: KingdomPigeon, nextPath: UpgradePath) => {
    if (bird.path === nextPath) return;
    soundEngine.playChatPop();
    onUpdateKingdom({
      ...kingdom,
      pigeons: kingdom.pigeons.map((p) =>
        p.id === bird.id ? { ...p, path: nextPath } : p
      ),
    });
    flashNotice(`تم تحويل «${bird.name}» إلى ${PATH_DEFINITIONS[nextPath].name}`);
  };

  const handleAdvancePathTier = (bird: KingdomPigeon) => {
    const meta = PATH_DEFINITIONS[bird.path];
    const nextTier = meta.tiers.find((t) => t.tier === bird.pathTier + 1);
    if (!nextTier) {
      flashNotice('اكتمل المسار بالكامل (المرتبة ٣)!');
      return;
    }
    if (
      stats.points < nextTier.costPoints ||
      kingdom.wood < nextTier.costWood ||
      kingdom.shards < nextTier.costShards
    ) {
      flashNotice(
        `تحتاج ${nextTier.costPoints} نقطة · ${nextTier.costWood} خشب · ${nextTier.costShards} شظايا`
      );
      return;
    }
    soundEngine.playUpgradeStar();
    onUpdateStats(
      { ...stats, points: stats.points - nextTier.costPoints },
      `فتح مهارة «${nextTier.title}» للطائر ${bird.name}`
    );
    onUpdateKingdom({
      ...kingdom,
      wood: kingdom.wood - nextTier.costWood,
      shards: kingdom.shards - nextTier.costShards,
      pigeons: kingdom.pigeons.map((p) =>
        p.id === bird.id ? { ...p, pathTier: nextTier.tier } : p
      ),
    });
    flashNotice(`فُتحت ترقية «${nextTier.title}» للطائر ${bird.name}!`);
  };

  const handleHealBird = (bird: KingdomPigeon) => {
    if (bird.hpPct >= 100) return;
    if (stats.grain < 1) {
      flashNotice('تحتاج ١ كُلفة لإنعاش الطائر');
      return;
    }
    soundEngine.playGrainScatter();
    onUpdateStats({ ...stats, grain: stats.grain - 1 });
    onUpdateKingdom({
      ...kingdom,
      pigeons: kingdom.pigeons.map((p) =>
        p.id === bird.id ? { ...p, hpPct: 100 } : p
      ),
    });
    flashNotice(`استعاد «${bird.name}» كامل طاقته (١٠٠٪)`);
  };

  const handleHealSquadAll = () => {
    const injured = squadBirds.filter((b) => b.hpPct < 100);
    if (injured.length === 0) {
      flashNotice('السرب بالكامل في جاهزية ١٠٠٪');
      return;
    }
    const cost = Math.min(injured.length, Math.max(1, Math.ceil(injured.length / 2)));
    if (stats.grain < cost) {
      flashNotice(`تحتاج ${cost} كُلفة لعلاج السرب بالكامل`);
      return;
    }
    soundEngine.playGrainScatter();
    onUpdateStats({ ...stats, grain: stats.grain - cost });
    const injuredIds = new Set(injured.map((b) => b.id));
    onUpdateKingdom({
      ...kingdom,
      pigeons: kingdom.pigeons.map((p) =>
        injuredIds.has(p.id) ? { ...p, hpPct: 100 } : p
      ),
    });
    flashNotice(`تم شفاء كامل التشكيلة مقابل ${cost} كُلفة!`);
  };

  const handleToggleSquadMember = (birdId: string) => {
    const inSquad = kingdom.squadIds.includes(birdId);
    if (inSquad) {
      if (kingdom.squadIds.length <= 1) {
        flashNotice('لازم يبقى طائر واحد على الأقل في التشكيلة');
        return;
      }
      onUpdateKingdom({
        ...kingdom,
        squadIds: kingdom.squadIds.filter((id) => id !== birdId),
      });
    } else {
      if (kingdom.squadIds.length >= 5) {
        flashNotice('التشكيلة مكتملة (٥ حمامات) — أزل طائراً أولاً');
        return;
      }
      onUpdateKingdom({
        ...kingdom,
        squadIds: [...kingdom.squadIds, birdId],
      });
    }
  };

  const handleAutoPickStrongest = () => {
    const sorted = [...kingdom.pigeons]
      .sort((a, b) => computeBirdStats(b, kingdom).power - computeBirdStats(a, kingdom).power)
      .slice(0, 5)
      .map((p) => p.id);
    onUpdateKingdom({ ...kingdom, squadIds: sorted });
    soundEngine.playGreetChime();
    flashNotice('تم اختيار أقوى ٥ حمامات في التشكيلة تلقائياً!');
  };

  const finalizeBattle = (
    report: BattleReport,
    pendingKingdom: KingdomState
  ) => {
    if (battleTimerRef.current !== null) {
      window.clearTimeout(battleTimerRef.current);
      battleTimerRef.current = null;
    }
    onUpdateKingdom(pendingKingdom);
    onUpdateStats(
      {
        ...stats,
        points: stats.points + report.loot.points,
        grain: stats.grain + report.loot.grain,
      },
      report.victory
        ? `انتصار المملكة على ${report.rivalName} (+${report.loot.points} نقطة · +${report.loot.shards} شظايا)`
        : `غارة على ${report.rivalName} (انسحاب تكتيكي)`
    );
    if (report.victory) soundEngine.playVictoryFanfare();
    else soundEngine.playDefeatToll();
    setLiveBattle(null);
    setActiveReport(report);
  };

  const handleLaunchRaid = (rival: RivalKingdom) => {
    if (squadBirds.length < 5) {
      setTab('squad');
      flashNotice('أكمل تشكيلتك من ٥ حمامات أولاً قبل شن الهجوم!');
      return;
    }
    setActiveReport(null);
    const { report, updatedKingdom } = simulateKingdomBattle(kingdom, rival);
    soundEngine.playBattleHorn();

    setLiveBattle({
      rival,
      report,
      pendingKingdom: updatedKingdom,
      visibleRound: 1,
      finished: false,
    });

    const stepRound = (nextRoundIdx: number) => {
      battleTimerRef.current = window.setTimeout(() => {
        if (nextRoundIdx <= report.rounds.length) {
          soundEngine.playBattleClash();
          setLiveBattle((prev) =>
            prev ? { ...prev, visibleRound: nextRoundIdx } : null
          );
          stepRound(nextRoundIdx + 1);
        } else {
          setLiveBattle((prev) => (prev ? { ...prev, finished: true } : null));
          battleTimerRef.current = window.setTimeout(() => {
            finalizeBattle(report, updatedKingdom);
          }, 550);
        }
      }, 780);
    };

    stepRound(2);
  };

  const handleRematch = (rivalId: string) => {
    const rival = RIVAL_KINGDOMS.find((r) => r.id === rivalId);
    if (rival) {
      setTab('raids');
      handleLaunchRaid(rival);
    }
  };

  const tabs: { id: HubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'citadel', label: 'القلعة', icon: <Castle className="h-3.5 w-3.5" /> },
    { id: 'heroes', label: 'الأبطال والتطوير', icon: <Star className="h-3.5 w-3.5" /> },
    { id: 'squad', label: 'تشكيلة الـ٥', icon: <Users className="h-3.5 w-3.5" /> },
    { id: 'raids', label: 'الغارات', icon: <Swords className="h-3.5 w-3.5" /> },
    {
      id: 'reports',
      label: kingdom.reports.length > 0 ? `التقارير (${kingdom.reports.length})` : 'التقارير',
      icon: <FileText className="h-3.5 w-3.5" />,
    },
  ];

  const currentLiveRound = liveBattle
    ? liveBattle.report.rounds[Math.min(liveBattle.visibleRound - 1, liveBattle.report.rounds.length - 1)]
    : null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex flex-col bg-[#0f1419] text-[#f3efe6]"
    >
      {/* Clean 3-Zone Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#25303b] bg-[#131921] px-3 sm:px-6">
        <span className="text-sm sm:text-base font-extrabold text-[#f3efe6] whitespace-nowrap shrink-0">
          {kingdom.kingdomName}
        </span>

        <nav className="flex items-center gap-1 overflow-x-auto subtle-scroll">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[#d9a558]/18 text-[#fbbf24]'
                  : 'text-[#a79f90] hover:bg-[#1f2935] hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onEnterWorld3D && (
            <button
              type="button"
              onClick={onEnterWorld3D}
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#2f3c49] bg-[#1b242f] px-3 py-1.5 text-xs font-bold text-[#e6dfd1] hover:border-[#4fb39a] whitespace-nowrap cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-[#4fb39a]" />
              <span>مدينة الأمل 3D</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 rounded-lg bg-[#1f6f5c] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#27856f] whitespace-nowrap cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>رجوع</span>
          </button>
        </div>
      </header>

      {/* Clean Unboxed Resource Bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 border-b border-[#202a34] bg-[#11161d] px-4 py-2 text-xs tabular-nums sm:px-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="font-mono text-[#f2cf94]">{stats.points}</strong>{' '}
            <span className="text-[#9b9385]">نقطة</span>
          </span>
          <span className="text-[#f3efe6]/15">·</span>
          <span>
            <strong className="font-mono text-[#4fb39a]">{stats.grain}</strong>{' '}
            <span className="text-[#9b9385]">كُلفة</span>
          </span>
          <span className="text-[#f3efe6]/15">·</span>
          <span>
            <strong className="font-mono text-[#d9a558]">{kingdom.wood}</strong>{' '}
            <span className="text-[#9b9385]">خشب</span>
          </span>
          <span className="text-[#f3efe6]/15">·</span>
          <span>
            <strong className="font-mono text-[#c084fc]">{kingdom.shards}</strong>{' '}
            <span className="text-[#9b9385]">شظايا نجوم</span>
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span>
            <span className="text-[#9b9385]">قوة المملكة: </span>
            <strong className="font-mono text-[#fbbf24]">{totalPower}</strong>
          </span>
          {kingdom.winStreak > 0 && (
            <span className="inline-flex items-center gap-1 font-bold text-[#f59e0b]">
              <Flame className="h-3.5 w-3.5" />
              سلسلة {kingdom.winStreak}×
            </span>
          )}
        </div>
      </div>

      {/* Main Scrollable Content */}
      <main className="subtle-scroll flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
          {/* Notification Banner */}
          {notice && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#d9a558]/40 bg-[#201c14] px-4 py-2.5 text-xs font-bold text-[#f2cf94]">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="إغلاق التنبيه"
                className="p-0.5 text-[#a79f90] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: CITADEL */}
          {tab === 'citadel' && (
            <>
              {/* Interactive 3D Kingdom Citadel Diorama */}
              <section className="relative h-80 sm:h-96 overflow-hidden rounded-2xl border border-[#2a333c] bg-[#281e1a]">
                <KingdomCitadel3D
                  buildings={kingdom.buildings}
                  shieldActive={shieldLeftMs > 0}
                  onSelectBuilding={(key) => {
                    setFocusedBuilding(key);
                    const meta = BUILDING_DEFINITIONS.find((b) => b.key === key);
                    if (meta) flashNotice(`محدد في 3D: ${meta.name} (مستوى ${kingdom.buildings[key].level})`);
                  }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0f1419]/95 via-[#0f1419]/45 to-transparent" />
                <div className="pointer-events-none absolute right-4 top-3 text-[11px] font-semibold text-[#e6dfd1]/85">
                  اسحب للتدوير 360° · اضغط على أي مبنى
                </div>
                <div className="pointer-events-none absolute inset-x-5 bottom-4 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#d9a558]">
                      الانتصارات {kingdom.totalWins} · الهزائم {kingdom.totalLosses} · أفضل سلسلة {kingdom.bestStreak}×
                    </p>
                    <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-[#f3efe6] text-balance">
                      عرش غيتك ثلاثي الأبعاد
                    </h1>
                    <p className="mt-0.5 text-xs text-[#d6cec0]">
                      {shieldLeftMs > 0
                        ? `درع الحماية فعّال (${formatDuration(shieldLeftMs)})`
                        : 'الدرع منتهي — مملكتك مكشوفة للتحدي'}
                    </p>
                  </div>

                  <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCollectTribute}
                      disabled={!tributeReady}
                      className={`rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                        tributeReady
                          ? 'bg-[#d9a558] text-[#12161a] hover:bg-[#e7b56b]'
                          : 'border border-[#2f3c49] bg-[#171e26]/95 text-[#9b9385] cursor-not-allowed'
                      }`}
                    >
                      {tributeReady
                        ? `تحصيل الجزية (+${tributeYield.points} نقطة · +${tributeYield.shards} شظايا)`
                        : `الجزية خلال ${formatDuration(tributeLeftMs)}`}
                    </button>

                    <button
                      type="button"
                      onClick={handleRenewShield}
                      className="flex items-center gap-1.5 rounded-xl border border-[#4fb39a]/45 bg-[#102423]/95 px-3.5 py-2 text-xs font-bold text-[#4fb39a] hover:bg-[#173634] whitespace-nowrap cursor-pointer"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>تجديد الدرع (60)</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Quick KPI Strip */}
              <div className="grid grid-cols-2 gap-4 border-y border-[#202a34] py-4 sm:grid-cols-4 tabular-nums">
                <div>
                  <p className="text-[11px] text-[#9b9385]">قوة تشكيلة الهجوم</p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold text-[#fbbf24]">{squadPower}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">حمام المملكة</p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold text-[#f3efe6]">{kingdom.pigeons.length}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">الأوسمة المُكتسبة</p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold text-[#4fb39a]">
                    {kingdom.pigeons.reduce((s, p) => s + p.medals.length, 0)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">تناغم التشكيلة</p>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-[#d9a558]">{synergy.label}</p>
                </div>
              </div>

              {/* Buildings Grid */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#f3efe6]">مباني المملكة والتطوير</h2>
                  <button
                    type="button"
                    onClick={() => setTab('raids')}
                    className="text-xs font-bold text-[#e05a47] hover:underline cursor-pointer"
                  >
                    شن غارة بالـ٥ حمامات ←
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {BUILDING_DEFINITIONS.map((b) => {
                    const lvl = kingdom.buildings[b.key].level;
                    const cost = b.upgradeCost(lvl);
                    const canAfford = stats.points >= cost.points && kingdom.wood >= cost.wood;
                    const cappedByCitadel =
                      b.key !== 'citadel' && lvl >= kingdom.buildings.citadel.level + 1;

                    return (
                      <div
                        key={b.key}
                        className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                          focusedBuilding === b.key
                            ? 'border-[#d9a558] bg-[#1e2329]'
                            : 'border-[#2a333c] bg-[#151c24]'
                        }`}
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-[#f3efe6]">{b.name}</h3>
                            <span className="font-mono text-xs font-bold text-[#d9a558] tabular-nums">
                              مستوى {lvl}/10
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#a79f90]">{b.desc}</p>
                          <p className="mt-2 text-xs font-semibold text-[#4fb39a] tabular-nums">
                            {b.effectText(lvl)}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#222c36] pt-3">
                          <span className="font-mono text-[11px] text-[#cfc7b8] tabular-nums">
                            {lvl >= 10 ? 'الحد الأقصى' : `${cost.points} نقطة · ${cost.wood} خشب`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpgradeBuilding(b.key)}
                            disabled={lvl >= 10 || cappedByCitadel || !canAfford}
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                              lvl >= 10 || cappedByCitadel || !canAfford
                                ? 'bg-[#1f2832] text-[#757f8a] cursor-not-allowed'
                                : 'bg-[#1f6f5c] text-white hover:bg-[#27856f]'
                            }`}
                          >
                            {lvl >= 10 ? 'مكتمل' : cappedByCitadel ? 'طوّر القلعة' : 'ترقية'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: HEROES, STARS, PATHS & MEDALS */}
          {tab === 'heroes' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Roster column */}
              <div className="space-y-3 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold">حمام المملكة ({filteredHeroes.length})</h2>
                  <div className="flex items-center gap-1 rounded-lg bg-[#19212a] p-1">
                    {(
                      [
                        ['all', 'الكل'],
                        ['squad', 'التشكيلة'],
                        ['logbook', 'من الدفتر'],
                      ] as ['all' | 'squad' | 'logbook', string][]
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setHeroFilter(k)}
                        className={`rounded-md px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer ${
                          heroFilter === k ? 'bg-[#d9a558] text-[#12161a]' : 'text-[#a79f90] hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHeroes.length === 0 ? (
                  <p className="rounded-xl border border-[#2a333c] bg-[#151c24] p-6 text-center text-xs text-[#9b9385]">
                    لا يوجد حمام في هذا التصنيف حالياً.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredHeroes.map((bird) => {
                      const st = computeBirdStats(bird, kingdom);
                      const inSquad = kingdom.squadIds.includes(bird.id);
                      const isSelected = selectedBird?.id === bird.id;
                      const pathMeta = PATH_DEFINITIONS[bird.path];

                      return (
                        <button
                          key={bird.id}
                          type="button"
                          onClick={() => setSelectedBirdId(bird.id)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#d9a558] bg-[#1e242c]'
                              : 'border-[#26303a] bg-[#151c24] hover:border-[#3c4a58]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: RARITY_COLOR[bird.rarity] }}
                              />
                              <span className="truncate text-sm font-extrabold text-[#f3efe6]">
                                {bird.name}
                              </span>
                              {inSquad && (
                                <span className="text-[10px] font-bold text-[#4fb39a]">تشكيلة</span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[#9b9385] tabular-nums">
                              <span>
                                {Array.from({ length: bird.stars }).map((_, i) => (
                                  <Star key={i} className="inline h-2.5 w-2.5 fill-[#fbbf24] text-[#fbbf24]" />
                                ))}
                              </span>
                              <span>·</span>
                              <span>م{bird.level}</span>
                              <span>·</span>
                              <span style={{ color: pathMeta.accent }}>{pathMeta.name.replace('مسار ', '')}</span>
                              {bird.medals.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#fbbf24]">{bird.medals.length} أوسمة</span>
                                </>
                              )}
                            </div>

                            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#242e39]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${bird.hpPct}%`,
                                  backgroundColor: bird.hpPct >= 70 ? '#4fb39a' : '#d9a558',
                                }}
                              />
                            </div>
                          </div>

                          <div className="shrink-0 text-left tabular-nums">
                            <p className="font-mono text-sm font-extrabold text-[#f2cf94]">{st.power}</p>
                            <p className="text-[10px] text-[#9b9385]">قوة</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Hero Evolution Detail */}
              {selectedBird && (() => {
                const st = computeBirdStats(selectedBird, kingdom);
                const starCost = starUpgradeCost(selectedBird.stars);
                const lvlCost = levelUpCost(selectedBird.level);
                const pathMeta = PATH_DEFINITIONS[selectedBird.path];
                const nextTier = pathMeta.tiers.find((t) => t.tier === selectedBird.pathTier + 1);
                const inSquad = kingdom.squadIds.includes(selectedBird.id);

                return (
                  <section className="space-y-5 rounded-2xl border border-[#2a333c] bg-[#151c24] p-5 lg:col-span-7">
                    {/* Interactive 3D Hero Pigeon Turntable Showcase */}
                    <div className="relative h-64 sm:h-72 overflow-hidden rounded-2xl border border-[#2a333c] bg-[#11171f]">
                      <HeroPigeon3D
                        bodyColorHex={selectedBird.colorHex}
                        path={selectedBird.path}
                        pathTier={selectedBird.pathTier}
                        stars={selectedBird.stars}
                        rarity={selectedBird.rarity}
                        medalsCount={selectedBird.medals.length}
                      />
                      <div className="pointer-events-none absolute right-3 top-3 text-[11px] font-semibold text-[#c5bdb0]">
                        اسحب لتدوير الطائر 360°
                      </div>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#151c24] via-[#151c24]/55 to-transparent" />
                      <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-wrap items-end justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold" style={{ color: RARITY_COLOR[selectedBird.rarity] }}>
                            {RARITY_LABEL[selectedBird.rarity]} · {selectedBird.breed}
                            {selectedBird.fromLogbook ? ' · مربوط بدفتر الحمام' : ''}
                          </p>
                          <h3 className="text-xl font-extrabold text-[#f3efe6]">
                            {selectedBird.name}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs tabular-nums">
                            <span className="flex items-center gap-0.5">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-3.5 w-3.5 ${
                                    i < selectedBird.stars
                                      ? 'fill-[#fbbf24] text-[#fbbf24]'
                                      : 'text-[#394552]'
                                  }`}
                                />
                              ))}
                            </span>
                            <span className="text-[#c5bdb0]">مستوى {selectedBird.level}</span>
                            <span className="text-[#4fb39a]">
                              انتصارات: {selectedBird.wins}/{selectedBird.battles}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleSquadMember(selectedBird.id)}
                          className={`pointer-events-auto rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            inSquad
                              ? 'border border-[#4fb39a]/50 bg-[#102423] text-[#4fb39a]'
                              : 'bg-[#1f6f5c] text-white hover:bg-[#27856f]'
                          }`}
                        >
                          {inSquad ? 'في التشكيلة ✓' : 'إضافة للتشكيلة'}
                        </button>
                      </div>
                    </div>

                    {/* Core Computed Stats */}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5 tabular-nums">
                      <div className="rounded-xl bg-[#1a222c] p-2.5 text-center">
                        <p className="text-[10px] text-[#9b9385]">القوة</p>
                        <p className="font-mono text-base font-extrabold text-[#fbbf24]">{st.power}</p>
                      </div>
                      <div className="rounded-xl bg-[#1a222c] p-2.5 text-center">
                        <p className="text-[10px] text-[#9b9385]">الهجوم</p>
                        <p className="font-mono text-base font-extrabold text-[#e05a47]">{st.atk}</p>
                      </div>
                      <div className="rounded-xl bg-[#1a222c] p-2.5 text-center">
                        <p className="text-[10px] text-[#9b9385]">الدفاع</p>
                        <p className="font-mono text-base font-extrabold text-[#4fb39a]">{st.def}</p>
                      </div>
                      <div className="rounded-xl bg-[#1a222c] p-2.5 text-center">
                        <p className="text-[10px] text-[#9b9385]">السرعة</p>
                        <p className="font-mono text-base font-extrabold text-[#7aa2f7]">{st.spd}</p>
                      </div>
                      <div className="rounded-xl bg-[#1a222c] p-2.5 text-center">
                        <p className="text-[10px] text-[#9b9385]">الطاقة</p>
                        <p className="font-mono text-base font-extrabold text-[#f3efe6]">{st.maxHp}</p>
                      </div>
                    </div>

                    {/* Star Evolution + Level Up + Heal Actions */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <button
                        type="button"
                        onClick={() => handleStarUpgrade(selectedBird)}
                        disabled={selectedBird.stars >= 5}
                        className={`flex flex-col items-start rounded-xl border p-3 text-right cursor-pointer ${
                          selectedBird.stars >= 5
                            ? 'border-[#fbbf24]/40 bg-[#211d13] text-[#fbbf24] cursor-default'
                            : 'border-[#d9a558]/45 bg-[#201c14] hover:border-[#fbbf24]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#fbbf24]">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>
                            {selectedBird.stars >= 5
                              ? '٥ نجوم مكتملة'
                              : `ترقية إلى ${selectedBird.stars + 1} نجوم`}
                          </span>
                        </span>
                        <span className="mt-1 font-mono text-[10px] text-[#d6cec0] tabular-nums">
                          {selectedBird.stars >= 5
                            ? 'وسام التاج الذهبي مفعّل'
                            : `${starCost.points} نقطة · ${starCost.grain} كُلفة · ${starCost.shards} شظايا`}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleLevelUpBird(selectedBird)}
                        className="flex flex-col items-start rounded-xl border border-[#4fb39a]/40 bg-[#102423] p-3 text-right hover:border-[#4fb39a] cursor-pointer"
                      >
                        <span className="text-xs font-extrabold text-[#4fb39a]">
                          تدريب (+١ مستوى)
                        </span>
                        <span className="mt-1 font-mono text-[10px] text-[#d6cec0] tabular-nums">
                          {lvlCost.points} نقطة · {lvlCost.grain} كُلفة
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleHealBird(selectedBird)}
                        disabled={selectedBird.hpPct >= 100}
                        className={`flex flex-col items-start rounded-xl border p-3 text-right cursor-pointer ${
                          selectedBird.hpPct >= 100
                            ? 'border-[#26303a] bg-[#182029] text-[#7c8794] cursor-default'
                            : 'border-[#e05a47]/40 bg-[#261818] hover:border-[#e05a47]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#f3efe6]">
                          <Heart className="h-3.5 w-3.5 text-[#e05a47]" />
                          <span>الجاهزية: {selectedBird.hpPct}%</span>
                        </span>
                        <span className="mt-1 text-[10px] text-[#c5bdb0]">
                          {selectedBird.hpPct >= 100 ? 'جاهز للقتال ١٠٠٪' : 'علاج فوري (١ كُلفة)'}
                        </span>
                      </button>
                    </div>

                    {/* Branching Upgrade Paths */}
                    <div className="space-y-3 border-t border-[#25303b] pt-4">
                      <h4 className="text-sm font-extrabold text-[#f3efe6]">
                        مسارات التطوير المختلفة (اختر التخصص)
                      </h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(['hawk', 'fortress', 'commander'] as UpgradePath[]).map((pid) => {
                          const pm = PATH_DEFINITIONS[pid];
                          const active = selectedBird.path === pid;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => handleSwitchPath(selectedBird, pid)}
                              className={`rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1e2630]'
                                  : 'border-[#26303a] bg-[#131921] opacity-80 hover:opacity-100'
                              }`}
                              style={active ? { borderColor: pm.accent } : undefined}
                            >
                              <p className="text-xs font-extrabold" style={{ color: pm.accent }}>
                                {pm.name}
                              </p>
                              <p className="mt-0.5 text-[10px] text-[#a79f90]">{pm.role}</p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Path Tier Ladder */}
                      <div className="space-y-2 rounded-xl bg-[#11171e] p-3.5">
                        <p className="text-xs text-[#c5bdb0]">{pathMeta.shortDesc}</p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          {pathMeta.tiers.map((t) => {
                            const unlocked = selectedBird.pathTier >= t.tier;
                            return (
                              <div
                                key={t.tier}
                                className={`rounded-lg border p-2.5 text-xs ${
                                  unlocked
                                    ? 'border-[#4fb39a]/45 bg-[#122625]'
                                    : 'border-[#26303a] bg-[#151c24]'
                                }`}
                              >
                                <p className="font-extrabold text-[#f3efe6]">
                                  {t.tier}. {t.title}
                                </p>
                                <p className="mt-0.5 text-[10px] text-[#a79f90]">{t.bonus}</p>
                              </div>
                            );
                          })}
                        </div>

                        {nextTier ? (
                          <button
                            type="button"
                            onClick={() => handleAdvancePathTier(selectedBird)}
                            className="mt-2 w-full rounded-xl bg-[#d9a558] px-4 py-2 text-xs font-extrabold text-[#12161a] hover:bg-[#e5b56c] cursor-pointer tabular-nums"
                          >
                            فتح «{nextTier.title}» ({nextTier.costPoints} نقطة · {nextTier.costWood} خشب · {nextTier.costShards} شظايا)
                          </button>
                        ) : (
                          <p className="pt-1 text-center text-xs font-bold text-[#4fb39a]">
                            تم فتح جميع ترقيات هذا المسار بالكامل
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Medals Shelf */}
                    <div className="space-y-2.5 border-t border-[#25303b] pt-4">
                      <h4 className="flex items-center gap-1.5 text-sm font-extrabold text-[#f3efe6]">
                        <Award className="h-4 w-4 text-[#fbbf24]" />
                        <span>أوسمة الطائر ({selectedBird.medals.length}/6)</span>
                      </h4>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {(Object.keys(MEDAL_DEFINITIONS) as MedalId[]).map((mid) => {
                          const meta = MEDAL_DEFINITIONS[mid];
                          const earned = selectedBird.medals.includes(mid);
                          return (
                            <div
                              key={mid}
                              className={`rounded-xl border p-2.5 text-xs ${
                                earned
                                  ? 'border-[#d9a558]/40 bg-[#1e1b14]'
                                  : 'border-[#242e38] bg-[#131820] opacity-60'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className="font-extrabold"
                                  style={{ color: earned ? meta.accent : '#8d96a2' }}
                                >
                                  {meta.name}
                                </span>
                                <span className="text-[10px] font-bold text-[#c5bdb0]">
                                  {earned ? meta.bonusText : 'مقفول'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[10px] text-[#9b9385]">{meta.desc}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                );
              })()}
            </div>
          )}

          {/* TAB 3: 5-BIRD ATTACK SQUAD */}
          {tab === 'squad' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#f3efe6]">تشكيلة الهجوم (٥ حمامات)</h2>
                  <p className="mt-0.5 text-xs text-[#a79f90]">
                    {synergy.label} · <span className="text-[#4fb39a]">{synergy.bonusDesc}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleHealSquadAll}
                    className="flex items-center gap-1.5 rounded-xl border border-[#e05a47]/40 bg-[#251818] px-3.5 py-2 text-xs font-bold text-[#f3efe6] hover:border-[#e05a47] cursor-pointer"
                  >
                    <Heart className="h-3.5 w-3.5 text-[#e05a47]" />
                    <span>علاج السرب</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoPickStrongest}
                    className="rounded-xl border border-[#2f3c49] bg-[#1a222c] px-3.5 py-2 text-xs font-bold text-[#f3efe6] hover:border-[#d9a558] cursor-pointer"
                  >
                    اختيار أقوى ٥
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('raids')}
                    className="flex items-center gap-1.5 rounded-xl bg-[#b84638] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#cc5243] cursor-pointer"
                  >
                    <Swords className="h-3.5 w-3.5" />
                    <span>اختر خصماً للهجوم</span>
                  </button>
                </div>
              </div>

              {/* 5 Formation Slots */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {FORMATION_SLOTS.map((slotLabel, idx) => {
                  const bird = squadBirds[idx] || null;
                  if (!bird) {
                    return (
                      <div
                        key={slotLabel}
                        className="flex min-h-[168px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#34414f] bg-[#131921] p-4 text-center"
                      >
                        <p className="text-xs font-bold text-[#7c8794]">{slotLabel}</p>
                        <p className="mt-1 text-[11px] text-[#5e6874]">اختر طائراً من الأسفل</p>
                      </div>
                    );
                  }
                  const st = computeBirdStats(bird, kingdom);
                  const pm = PATH_DEFINITIONS[bird.path];
                  return (
                    <div
                      key={bird.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#2f3c49] bg-[#161e27] p-3.5"
                    >
                      <div>
                        <p className="text-[10px] font-bold text-[#d9a558]">{slotLabel}</p>
                        <h3 className="mt-1 truncate text-sm font-extrabold text-[#f3efe6]">
                          {bird.name}
                        </h3>
                        <p className="mt-0.5 text-[11px]" style={{ color: pm.accent }}>
                          {pm.name.replace('مسار ', '')} · م{bird.level}
                        </p>
                        <div className="mt-1.5">
                          {Array.from({ length: bird.stars }).map((_, i) => (
                            <Star key={i} className="inline h-3 w-3 fill-[#fbbf24] text-[#fbbf24]" />
                          ))}
                        </div>
                        <p className="mt-2 font-mono text-xs text-[#cfc7b8] tabular-nums">
                          قوة {st.power} · جاهزية {bird.hpPct}%
                        </p>
                      </div>

                      <div className="mt-3 flex items-center gap-1.5 border-t border-[#25303b] pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBirdId(bird.id);
                            setTab('heroes');
                          }}
                          className="flex-1 rounded-lg bg-[#1f2935] py-1.5 text-[11px] font-bold text-[#f3efe6] hover:bg-[#2a3747] cursor-pointer"
                        >
                          تطوير
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSquadMember(bird.id)}
                          className="rounded-lg border border-[#2f3c49] px-2 py-1.5 text-[11px] font-bold text-[#a79f90] hover:text-white cursor-pointer"
                        >
                          إزالة
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reserve Bench */}
              <div className="space-y-2.5 border-t border-[#222c36] pt-4">
                <h3 className="text-sm font-extrabold text-[#c5bdb0]">بقية الحمام (اضغط للإضافة للتشكيلة)</h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {kingdom.pigeons
                    .filter((p) => !kingdom.squadIds.includes(p.id))
                    .map((b) => {
                      const st = computeBirdStats(b, kingdom);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleToggleSquadMember(b.id)}
                          className="flex items-center justify-between rounded-xl border border-[#26303a] bg-[#141a21] px-3.5 py-2.5 text-right hover:border-[#4fb39a] cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[#f3efe6]">{b.name}</p>
                            <p className="text-[10px] text-[#9b9385]">
                              {PATH_DEFINITIONS[b.path].name.replace('مسار ', '')} · {b.stars}★ · م{b.level}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-bold text-[#4fb39a] tabular-nums">
                            +{st.power}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: RAIDS & RIVAL KINGDOMS */}
          {tab === 'raids' && (
            <section className="space-y-5">
              <div className="relative h-56 overflow-hidden rounded-2xl border border-[#2a333c] bg-[#1f191a]">
                {!liveBattle && (
                  <BattleArena3D
                    attackers={squadBirds.map((b) => ({
                      id: b.id,
                      path: b.path,
                      stars: b.stars,
                      colorHex: b.colorHex,
                    }))}
                    defenders={RIVAL_KINGDOMS[1].roster.map((r, i) => ({
                      id: `prev-${i}`,
                      path: r.path,
                      stars: r.stars,
                      colorHex: '#e05a47',
                    }))}
                    activeRound={0}
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f1419] via-[#0f1419]/30 to-transparent" />
                <div className="pointer-events-none absolute inset-x-5 bottom-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold text-[#f3efe6]">
                      ساحة الغارات 3D — هجوم ٥ حمامات
                    </h2>
                    <p className="mt-0.5 text-xs text-[#d6cec0] tabular-nums">
                      قوة سربك الحالية: <strong className="text-[#fbbf24]">{squadPower}</strong> · التناغم: {synergy.label}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('squad')}
                    className="pointer-events-auto rounded-xl border border-[#f3efe6]/25 bg-black/55 px-3.5 py-2 text-xs font-bold text-[#f3efe6] hover:bg-black/80 cursor-pointer"
                  >
                    تعديل التشكيلة ({squadBirds.length}/5)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {RIVAL_KINGDOMS.map((rival) => {
                  const ratio = squadPower / Math.max(1, rival.power);
                  const tensionLabel =
                    ratio >= 1.18
                      ? 'فرصة فوز قوية'
                      : ratio >= 0.88
                        ? 'معركة متكافئة — توتر عالٍ!'
                        : 'مغامرة خطيرة (مكافأة قاهر الكبار)';
                  const tensionColor =
                    ratio >= 1.18 ? '#4fb39a' : ratio >= 0.88 ? '#fbbf24' : '#e05a47';

                  return (
                    <article
                      key={rival.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#2a333c] bg-[#151c24] p-4"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-base font-extrabold text-[#f3efe6]">{rival.name}</h3>
                          <span
                            className="text-[11px] font-bold"
                            style={{ color: rival.accentHex }}
                          >
                            {rival.difficulty}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#9b9385]">
                          {rival.leader} · {rival.district}
                        </p>

                        <div className="mt-3 flex items-center justify-between border-y border-[#222c36] py-2.5 text-xs tabular-nums">
                          <span className="text-[#a79f90]">قوة الحصن</span>
                          <span className="font-mono text-base font-extrabold text-[#e05a47]">
                            {rival.power}
                          </span>
                        </div>

                        <p className="mt-2 text-xs font-bold" style={{ color: tensionColor }}>
                          {tensionLabel}
                        </p>

                        <p className="mt-2 font-mono text-[11px] text-[#d6cec0] tabular-nums">
                          غنائم الفوز: +{rival.rewardPoints} نقطة · +{rival.rewardShards} شظايا · +{rival.rewardWood} خشب · +{rival.rewardGrain} كُلفة
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleLaunchRaid(rival)}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#b84638] px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-[#cc5243] cursor-pointer"
                      >
                        <Swords className="h-4 w-4" />
                        <span>شن هجوم (٥ حمامات)</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* TAB 5: BATTLE REPORTS INBOX */}
          {tab === 'reports' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#f3efe6]">سجل تقارير المعارك</h2>
                <p className="text-xs text-[#9b9385] tabular-nums">
                  {kingdom.totalWins} انتصار · {kingdom.totalLosses} هزيمة · أفضل سلسلة {kingdom.bestStreak}×
                </p>
              </div>

              {kingdom.reports.length === 0 ? (
                <div className="rounded-2xl border border-[#2a333c] bg-[#151c24] p-10 text-center">
                  <Trophy className="mx-auto h-8 w-8 text-[#d9a558]/70" />
                  <p className="mt-3 text-sm font-bold text-[#e6dfd1]">لا توجد تقارير معارك بعد</p>
                  <p className="mt-1 text-xs text-[#9b9385]">
                    شن أول غارة بـ٥ حمامات لظهور تقرير الفاتحون الكامل هنا.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('raids')}
                    className="mt-4 rounded-xl bg-[#b84638] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#cc5243] cursor-pointer"
                  >
                    ابدأ أول غارة
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {kingdom.reports.map((rep) => (
                    <button
                      key={rep.id}
                      type="button"
                      onClick={() => setActiveReport(rep)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a333c] bg-[#151c24] px-4 py-3.5 text-right transition-colors hover:border-[#d9a558]/60 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`text-xs font-extrabold ${
                              rep.victory ? 'text-[#4fb39a]' : 'text-[#e05a47]'
                            }`}
                          >
                            {rep.victory ? 'انتصار' : 'انسحاب'}
                          </span>
                          <span className="truncate text-sm font-extrabold text-[#f3efe6]">
                            ضد {rep.rivalName}
                          </span>
                          {rep.newMedals.length > 0 && (
                            <span className="text-[11px] font-bold text-[#fbbf24]">
                              +{rep.newMedals.length} أوسمة
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#9b9385] tabular-nums">
                          قوتك {rep.attackerPower} مقابل {rep.defenderPower} · {rep.synergyLabel}
                        </p>
                      </div>

                      <div className="text-left font-mono text-xs tabular-nums">
                        <p className="font-extrabold text-[#f2cf94]">+{rep.loot.points} نقطة</p>
                        <p className="text-[11px] text-[#c084fc]">+{rep.loot.shards} شظايا</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Live 3D 5-Round Aerial Clash Theater */}
      {liveBattle && currentLiveRound && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[#d9a558]/45 bg-[#12171e] text-[#f3efe6] shadow-2xl">
            <div className="relative h-64 sm:h-72 overflow-hidden bg-[#1f191a]">
              <BattleArena3D
                attackers={squadBirds.map((b) => ({
                  id: b.id,
                  path: b.path,
                  stars: b.stars,
                  colorHex: b.colorHex,
                }))}
                defenders={liveBattle.rival.roster.map((r, i) => ({
                  id: `${liveBattle.rival.id}-${i}`,
                  path: r.path,
                  stars: r.stars,
                  colorHex: liveBattle.rival.accentHex,
                }))}
                activeRound={liveBattle.finished ? 0 : liveBattle.visibleRound}
                attackerHpPct={currentLiveRound.attackerHpPct}
                defenderHpPct={currentLiveRound.defenderHpPct}
                victoryMode={liveBattle.finished ? liveBattle.report.victory : null}
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#12171e] via-[#12171e]/40 to-transparent" />
              <div className="pointer-events-none absolute inset-x-5 bottom-3 flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#fbbf24]">
                    {liveBattle.finished ? 'انتهت المعركة!' : currentLiveRound.title}
                  </p>
                  <h3 className="text-xl font-extrabold">
                    سربك ضد {liveBattle.rival.name}
                  </h3>
                </div>
                <span className="font-mono text-xs text-[#d6cec0] tabular-nums">
                  جولة {Math.min(liveBattle.visibleRound, liveBattle.report.rounds.length)}/{liveBattle.report.rounds.length}
                </span>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Dual Live HP Bars */}
              <div className="grid grid-cols-2 gap-4 tabular-nums">
                <div>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span className="text-[#4fb39a]">سربك</span>
                    <span>{currentLiveRound.attackerHpPct}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#1e2732]">
                    <div
                      className="h-full rounded-full bg-[#4fb39a] transition-all duration-500"
                      style={{ width: `${currentLiveRound.attackerHpPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs font-bold">
                    <span className="text-[#e05a47]">{liveBattle.rival.leader}</span>
                    <span>{currentLiveRound.defenderHpPct}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-[#1e2732]">
                    <div
                      className="h-full rounded-full bg-[#e05a47] transition-all duration-500"
                      style={{ width: `${currentLiveRound.defenderHpPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Live Round Highlights */}
              <div className="min-h-[86px] rounded-xl border border-[#2a333c] bg-[#161e28] p-3.5 text-xs leading-relaxed text-[#e6dfd1]">
                {currentLiveRound.highlights.map((h, i) => (
                  <p key={i}>• {h}</p>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => finalizeBattle(liveBattle.report, liveBattle.pendingKingdom)}
                  className="rounded-xl border border-[#2f3c49] bg-[#1a222c] px-4 py-2 text-xs font-bold text-[#f2cf94] hover:border-[#d9a558] cursor-pointer"
                >
                  عرض التقرير فوراً
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Conquerors Battle Report Modal */}
      {activeReport && (
        <BattleReportModal
          report={activeReport}
          onClose={() => setActiveReport(null)}
          onRematch={handleRematch}
          onGoUpgrade={() => {
            setActiveReport(null);
            setTab('heroes');
          }}
        />
      )}
    </div>
  );
};
