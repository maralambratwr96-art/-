import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  Castle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Feather,
  Flag,
  Footprints,
  Hand,
  ListChecks,
  LogIn,
  Moon,
  ShoppingBag,
  Sun,
  Sunset,
  Timer,
  UserRound,
  Volume2,
  VolumeX,
  Wheat,
  X,
} from 'lucide-react';
import {
  DAILY_QUEST_DEFS,
  DailyQuestState,
  GRAIN_PACK_AMOUNT,
  GRAIN_PACK_COST,
  QuestId,
  RACE_CHECKPOINTS,
  RACE_FAST_SECONDS,
  RACE_REWARD_FAST,
  RACE_REWARD_NORMAL,
  getFancierRank,
  loadDailyQuestState,
} from '../data/gameFeatures';
import {
  CameraPreset,
  ChatMessage,
  FANCIER_NPCS,
  FancierNPC,
  INITIAL_MESSAGES,
  ORIGIN_COORDS,
  PickupSpec,
  PlayerProfile,
  PlayerStats,
  TimeOfDay,
  TradeBirdOffer,
} from '../data/worldData';
import type { SharedChatMessage } from '../types/logbook';
import { EngineSnapshot, MadinatAlAmalEngine } from '../three/sceneEngine';
import { soundEngine } from '../utils/audio';
import { ChatPanel } from './ChatPanel';
import { FancierProfileModal } from './FancierProfileModal';
import { Joystick } from './Joystick';
import { MiniMap } from './MiniMap';

const STORAGE_CHAT_KEY = 'alghwa_chat_v1';
const STORAGE_DAILY_KEY = 'alghwa_daily_quests_v1';
const STORAGE_BEST_RACE_KEY = 'alghwa_best_race_sec_v1';

function formatArabicTime(ms?: number): string {
  try {
    const d = ms ? new Date(ms) : new Date();
    return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'الآن';
  }
}

interface WorldGame3DProps {
  profile: PlayerProfile;
  stats: PlayerStats;
  ownedBirdNames: string[];
  sharedMessages: SharedChatMessage[];
  currentUserId: string | null;
  isSignedIn: boolean;
  onUpdateStats: (next: PlayerStats, logText?: string) => void;
  onBuyBird: (offer: TradeBirdOffer, npcName: string) => void;
  onSendSharedMessage?: (text: string) => void;
  onExitToGames: () => void;
  onSignInRequest: () => void;
  onOpenKingdom?: () => void;
  kingdomPower?: number;
}

export const WorldGame3D: React.FC<WorldGame3DProps> = ({
  profile,
  stats,
  ownedBirdNames,
  sharedMessages,
  currentUserId,
  isSignedIn,
  onUpdateStats,
  onBuyBird,
  onSendSharedMessage,
  onExitToGames,
  onSignInRequest,
  onOpenKingdom,
  kingdomPower,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MadinatAlAmalEngine | null>(null);
  const replyTimeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const [localMessages, setLocalMessages] = useState<ChatMessage[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CHAT_KEY);
      return raw ? JSON.parse(raw) : INITIAL_MESSAGES;
    } catch {
      return INITIAL_MESSAGES;
    }
  });

  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('sunset');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('chase');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [muted, setMuted] = useState(false);
  const [sprintOn, setSprintOn] = useState(false);
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [questsOpen, setQuestsOpen] = useState(false);
  const [daily, setDaily] = useState<DailyQuestState>(() =>
    loadDailyQuestState(STORAGE_DAILY_KEY)
  );
  const [raceActive, setRaceActive] = useState(false);
  const [raceStep, setRaceStep] = useState(0);
  const [raceStartMs, setRaceStartMs] = useState<number | null>(null);
  const [raceElapsedSec, setRaceElapsedSec] = useState(0);
  const [bestRaceSec, setBestRaceSec] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_RACE_KEY);
      const n = raw ? Number(raw) : NaN;
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  });

  const [snapshot, setSnapshot] = useState<EngineSnapshot>({
    playerX: 0,
    playerZ: 7.6,
    playerRotY: Math.PI,
    playerLngLat: ORIGIN_COORDS,
    nearestNpcId: null,
    nearestDistance: 999,
    projectedLabels: [],
    projectedLandmarks: [],
    flockActive: false,
    feedingActive: false,
    isSprinting: false,
    walkTarget: null,
  });

  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  const nearestNpcRef = useRef<string | null>(snapshot.nearestNpcId);
  nearestNpcRef.current = snapshot.nearestNpcId;

  const statsRef = useRef(stats);
  statsRef.current = stats;

  const onUpdateStatsRef = useRef(onUpdateStats);
  onUpdateStatsRef.current = onUpdateStats;

  const cameraPresetRef = useRef(cameraPreset);
  cameraPresetRef.current = cameraPreset;

  const showToast = useCallback((text: string) => {
    setToastNotice(text);
    if (toastTimeoutRef.current !== null) {
      window.clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(() => setToastNotice(null), 3200);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(localMessages.slice(-40)));
    } catch {
      // ignore storage errors
    }
  }, [localMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DAILY_KEY, JSON.stringify(daily));
    } catch {
      // ignore storage errors
    }
  }, [daily]);

  const bumpQuest = useCallback((id: QuestId) => {
    setDaily((prev) => ({
      ...prev,
      progress: {
        ...prev.progress,
        [id]: (prev.progress[id] || 0) + 1,
      },
    }));
  }, []);

  const handleClaimQuest = useCallback(
    (id: QuestId) => {
      const def = DAILY_QUEST_DEFS.find((q) => q.id === id);
      if (!def) return;
      if (daily.claimed[id] || (daily.progress[id] || 0) < def.goal) return;
      soundEngine.playPickupChime();
      setDaily((prev) => ({
        ...prev,
        claimed: { ...prev.claimed, [id]: true },
      }));
      const prevStats = statsRef.current;
      onUpdateStatsRef.current(
        {
          ...prevStats,
          points: prevStats.points + def.rewardPoints,
          grain: prevStats.grain + def.rewardGrain,
        },
        `إتمام مهمة اليوم «${def.title}» (+${def.rewardPoints} نقطة · +${def.rewardGrain} كُلفة)`
      );
      showToast(`مبروك! أتممت «${def.title}» (+${def.rewardPoints} نقطة · +${def.rewardGrain} كُلفة)`);
    },
    [daily, showToast]
  );

  const handleBuyGrainPack = useCallback(() => {
    const prev = statsRef.current;
    if (prev.points < GRAIN_PACK_COST) {
      showToast(`تحتاج ${GRAIN_PACK_COST} نقطة لشراء كيس الكُلفة`);
      return;
    }
    soundEngine.playPickupChime();
    onUpdateStatsRef.current({
      ...prev,
      points: prev.points - GRAIN_PACK_COST,
      grain: prev.grain + GRAIN_PACK_AMOUNT,
    });
    showToast(`تم شراء ${GRAIN_PACK_AMOUNT} كُلفة مقابل ${GRAIN_PACK_COST} نقطة`);
  }, [showToast]);

  const startRace = useCallback(() => {
    const first = RACE_CHECKPOINTS[0];
    setRaceActive(true);
    setRaceStep(0);
    setRaceStartMs(Date.now());
    setRaceElapsedSec(0);
    setQuestsOpen(false);
    engineRef.current?.showGuideBeacon(first.x, first.z);
    soundEngine.playWhistle();
    showToast(`بدأ سباق ٤.٥! اتجه إلى: ${first.label}`);
  }, [showToast]);

  const cancelRace = useCallback(() => {
    setRaceActive(false);
    setRaceStep(0);
    setRaceStartMs(null);
    setRaceElapsedSec(0);
    engineRef.current?.clearGuideBeacon();
  }, []);

  // Tick race timer and re-point beacon at active checkpoint
  useEffect(() => {
    if (!raceActive || raceStartMs === null) return;
    const cp = RACE_CHECKPOINTS[raceStep];
    if (cp) engineRef.current?.showGuideBeacon(cp.x, cp.z);
    const id = window.setInterval(() => {
      setRaceElapsedSec(Math.floor((Date.now() - raceStartMs) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [raceActive, raceStartMs, raceStep]);

  // Detect reaching active race checkpoint
  useEffect(() => {
    if (!raceActive || raceStartMs === null) return;
    const cp = RACE_CHECKPOINTS[raceStep];
    if (!cp) return;
    const dist = Math.hypot(snapshot.playerX - cp.x, snapshot.playerZ - cp.z);
    if (dist > cp.radius) return;

    if (raceStep + 1 < RACE_CHECKPOINTS.length) {
      const nextStep = raceStep + 1;
      const nextCp = RACE_CHECKPOINTS[nextStep];
      setRaceStep(nextStep);
      soundEngine.playGreetChime();
      engineRef.current?.showGuideBeacon(nextCp.x, nextCp.z);
      showToast(`ممتاز! وصلت ${cp.label} — التالي: ${nextCp.label}`);
    } else {
      const totalSec = Math.max(1, Math.round((Date.now() - raceStartMs) / 1000));
      const isFast = totalSec <= RACE_FAST_SECONDS;
      const reward = isFast ? RACE_REWARD_FAST : RACE_REWARD_NORMAL;
      setRaceActive(false);
      setRaceStep(0);
      setRaceStartMs(null);
      setRaceElapsedSec(totalSec);
      engineRef.current?.clearGuideBeacon();
      soundEngine.playPickupChime();

      if (bestRaceSec === null || totalSec < bestRaceSec) {
        setBestRaceSec(totalSec);
        try {
          localStorage.setItem(STORAGE_BEST_RACE_KEY, String(totalSec));
        } catch {
          // ignore
        }
      }

      const prev = statsRef.current;
      onUpdateStatsRef.current(
        { ...prev, points: prev.points + reward, grain: prev.grain + 3 },
        `إتمام سباق العودة للغية في ${totalSec} ثانية (+${reward} نقطة)`
      );
      showToast(`وصلت الغية في ${totalSec}ث! (+${reward} نقطة · +3 كُلفة)`);
      appendLocalMessage({
        sender: 'النظام',
        senderId: 'system',
        text: `${profile.name} أنهى سباق كيلو ٤.٥ في ${totalSec} ثانية!`,
        isSystem: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bestRaceSec, raceActive, raceStartMs, raceStep, showToast, snapshot.playerX, snapshot.playerZ]);

  // Keep 3D shirt color synchronized when profile updates
  useEffect(() => {
    engineRef.current?.setPlayerShirtColor(profile.shirtColor);
  }, [profile.shirtColor]);

  const handlePickup = useCallback(
    (pickup: PickupSpec) => {
      soundEngine.playPickupChime();
      bumpQuest('pickup');
      const prev = statsRef.current;
      const next: PlayerStats = {
        ...prev,
        points: prev.points + pickup.points,
        grain: prev.grain + pickup.grainBonus,
        collectedCount: prev.collectedCount + 1,
      };
      onUpdateStatsRef.current(next);
      showToast(
        `التقطت ${pickup.label} (+${pickup.points} نقطة · +${pickup.grainBonus} كُلفة)`
      );
    },
    [bumpQuest, showToast]
  );

  // Mount Three.js scene engine once while inside WorldGame3D
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new MadinatAlAmalEngine(el, profile.shirtColor, {
      onSnapshot: (snap) => setSnapshot(snap),
      onPickup: handlePickup,
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    engineRef.current = engine;

    return () => {
      if (replyTimeoutRef.current !== null) window.clearTimeout(replyTimeoutRef.current);
      if (toastTimeoutRef.current !== null) window.clearTimeout(toastTimeoutRef.current);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const appendLocalMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
    const entry: ChatMessage = {
      ...msg,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatArabicTime(),
    };
    setLocalMessages((prev) => [...prev.slice(-39), entry]);
    if (!chatOpenRef.current && !msg.isSelf) {
      setUnreadCount((c) => c + 1);
    }
  }, []);

  // Merge shared Firestore player messages with local NPC replies
  const mergedMessages = useMemo<ChatMessage[]>(() => {
    if (!isSignedIn || sharedMessages.length === 0) {
      return localMessages;
    }
    const remote: ChatMessage[] = sharedMessages.map((m) => ({
      id: `fs-${m.id}`,
      sender: m.senderName,
      senderId: m.ownerId,
      specialty: m.specialty,
      text: m.text,
      timestamp: formatArabicTime(m.createdAtMs),
      isSelf: currentUserId !== null && m.ownerId === currentUserId,
    }));
    const npcAndSystem = localMessages.filter(
      (m) => m.isSystem || m.senderId !== 'self'
    ).slice(-12);
    return [...npcAndSystem.slice(-6), ...remote.slice(-24)];
  }, [currentUserId, isSignedIn, localMessages, sharedMessages]);

  const scheduleNpcReply = useCallback(
    (npc: FancierNPC, customText?: string) => {
      engineRef.current?.triggerNpcWave(npc.id);
      if (replyTimeoutRef.current !== null) {
        window.clearTimeout(replyTimeoutRef.current);
      }
      replyTimeoutRef.current = window.setTimeout(() => {
        const reply =
          customText || npc.replies[Math.floor(Math.random() * npc.replies.length)];
        appendLocalMessage({
          sender: npc.shortLabel,
          senderId: npc.id,
          specialty: npc.specialty,
          text: reply,
        });
        soundEngine.playChatPop();
      }, 900);
    },
    [appendLocalMessage]
  );

  const handleSendMessage = useCallback(
    (text: string) => {
      if (isSignedIn && onSendSharedMessage) {
        onSendSharedMessage(text);
      } else {
        appendLocalMessage({
          sender: profile.name || 'أنت',
          senderId: 'self',
          specialty: profile.specialty,
          text,
          isSelf: true,
        });
      }
      soundEngine.playChatPop();

      const targetNpc =
        FANCIER_NPCS.find((n) => n.id === nearestNpcRef.current) ||
        FANCIER_NPCS[Math.floor(Math.random() * FANCIER_NPCS.length)];
      if (!isSignedIn || nearestNpcRef.current) {
        scheduleNpcReply(targetNpc);
      }
    },
    [appendLocalMessage, isSignedIn, onSendSharedMessage, profile.name, profile.specialty, scheduleNpcReply]
  );

  const handleGreetNpc = useCallback(
    (npc: FancierNPC) => {
      soundEngine.playGreetChime();
      bumpQuest('greet');
      const prev = statsRef.current;
      const isFirstTime = !prev.greetedNpcIds.includes(npc.id);
      const next: PlayerStats = {
        ...prev,
        points: prev.points + (isFirstTime ? 20 : 5),
        greetedNpcIds: isFirstTime ? [...prev.greetedNpcIds, npc.id] : prev.greetedNpcIds,
      };
      onUpdateStatsRef.current(
        next,
        isFirstTime ? `تحية أولى مع ${npc.shortLabel} في مدينة الأمل (+20 نقطة)` : undefined
      );
      if (isFirstTime) {
        showToast(`تحية أولى مع ${npc.shortLabel} (+20 نقطة)`);
      }

      if (!isSignedIn) {
        appendLocalMessage({
          sender: profile.name || 'أنت',
          senderId: 'self',
          specialty: profile.specialty,
          text: `السلام عليكم يا ${npc.shortLabel}! إيه أخبار الحمام والغية؟`,
          isSelf: true,
        });
      }
      const greeting = npc.greetings[Math.floor(Math.random() * npc.greetings.length)];
      scheduleNpcReply(npc, greeting);
      setChatOpen(true);
      setUnreadCount(0);
    },
    [appendLocalMessage, isSignedIn, profile.name, profile.specialty, scheduleNpcReply, showToast]
  );

  const handleAskBreed = useCallback(
    (npc: FancierNPC) => {
      soundEngine.playChatPop();
      if (!isSignedIn) {
        appendLocalMessage({
          sender: profile.name || 'أنت',
          senderId: 'self',
          specialty: profile.specialty,
          text: `يا ${npc.shortLabel}، عندك نصيحة سريعة في ${npc.specialty}؟`,
          isSelf: true,
        });
      }
      scheduleNpcReply(npc);
      setChatOpen(true);
      setUnreadCount(0);
    },
    [appendLocalMessage, isSignedIn, profile.name, profile.specialty, scheduleNpcReply]
  );

  const handleBuyBird = useCallback(
    (npc: FancierNPC) => {
      const offer = npc.tradeOffer;
      if (statsRef.current.points < offer.pricePoints) return;
      if (ownedBirdNames.includes(offer.name)) return;

      soundEngine.playPickupChime();
      onBuyBird(offer, npc.shortLabel);
      appendLocalMessage({
        sender: npc.shortLabel,
        senderId: npc.id,
        specialty: npc.specialty,
        text: `مبروك عليك «${offer.name}» يا غاوي! تم تسجيله في دفتر الحمام بتاعك.`,
      });
      showToast(`تمت إضافة «${offer.name}» إلى دفتر الحمام!`);
    },
    [appendLocalMessage, onBuyBird, ownedBirdNames, showToast]
  );

  const handleWhistle = useCallback(() => {
    soundEngine.playWhistle();
    bumpQuest('whistle');
    engineRef.current?.triggerWhistle();
    const prev = statsRef.current;
    onUpdateStatsRef.current({
      ...prev,
      points: prev.points + 5,
      whistleCount: prev.whistleCount + 1,
    });
    showToast('تم التصفير وإطلاق سرب الحمام فوق الغيات! (+5 نقاط)');
    appendLocalMessage({
      sender: 'النظام',
      senderId: 'system',
      text: `${profile.name} صفّر للغية — سرب الحمام طلع فوق مدينة الأمل!`,
      isSystem: true,
    });
  }, [appendLocalMessage, profile.name, showToast]);

  const handleFeed = useCallback(() => {
    const prev = statsRef.current;
    if (prev.grain <= 0) {
      showToast('نفدت الكُلفة! اجمع أكياس الكُلفة الصفراء من شوارع المدينة');
      return;
    }
    soundEngine.playGrainScatter();
    bumpQuest('feed');
    engineRef.current?.triggerFeed();
    onUpdateStatsRef.current({
      ...prev,
      grain: Math.max(0, prev.grain - 1),
      points: prev.points + 12,
      fedCount: prev.fedCount + 1,
    });
    showToast('رميت كُلفة! الحمام نازل يلتقط الحبوب (+12 نقطة)');
  }, [showToast]);

  const handleTimeChange = (next: TimeOfDay) => {
    setTimeOfDay(next);
    engineRef.current?.setTimeOfDay(next);
  };

  const handleCameraChange = useCallback((next: CameraPreset) => {
    setCameraPreset(next);
    engineRef.current?.setCameraPreset(next);
  }, []);

  const handleToggleSprint = () => {
    setSprintOn((prev) => {
      const next = !prev;
      engineRef.current?.setSprintToggle(next);
      return next;
    });
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  };

  const handleJoystickChange = useCallback((x: number, y: number) => {
    engineRef.current?.setJoystickInput(x, y);
  }, []);

  const handleMinimapNavigate = useCallback((x: number, z: number) => {
    engineRef.current?.walkToWorldPoint(x, z);
  }, []);

  const handleMinimapTeleport = useCallback(
    (x: number, z: number) => {
      engineRef.current?.teleportNear(x, z);
      showToast('تم الانتقال الفوري إلى الموقع');
    },
    [showToast]
  );

  const handleClearWalkTarget = useCallback(() => {
    engineRef.current?.clearWalkTarget();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const key = e.key.toLowerCase();
      if (key === 'h') {
        setDockCollapsed((prev) => !prev);
      } else if (key === ' ') {
        e.preventDefault();
        handleWhistle();
      } else if (key === 'f') {
        handleFeed();
      } else if (key === 'e' && nearestNpcRef.current) {
        const npc = FANCIER_NPCS.find((n) => n.id === nearestNpcRef.current);
        if (npc) handleGreetNpc(npc);
      } else if (key === 'c') {
        const order: CameraPreset[] = ['chase', 'street', 'overhead'];
        const nextIdx = (order.indexOf(cameraPresetRef.current) + 1) % order.length;
        handleCameraChange(order[nextIdx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleCameraChange, handleFeed, handleGreetNpc, handleWhistle]);

  const nearestNpc = useMemo(
    () => FANCIER_NPCS.find((n) => n.id === snapshot.nearestNpcId) || null,
    [snapshot.nearestNpcId]
  );

  const selectedNpc = useMemo(
    () => FANCIER_NPCS.find((n) => n.id === selectedNpcId) || null,
    [selectedNpcId]
  );

  const selectedNpcDistance = useMemo(() => {
    if (!selectedNpcId) return 0;
    return snapshot.projectedLabels.find((l) => l.id === selectedNpcId)?.distance ?? 0;
  }, [selectedNpcId, snapshot.projectedLabels]);

  const alreadyOwnsSelectedOffer = useMemo(() => {
    if (!selectedNpc) return false;
    return ownedBirdNames.includes(selectedNpc.tradeOffer.name);
  }, [ownedBirdNames, selectedNpc]);

  const rank = useMemo(() => getFancierRank(stats.points), [stats.points]);

  const claimableCount = useMemo(
    () =>
      DAILY_QUEST_DEFS.filter(
        (q) => !daily.claimed[q.id] && (daily.progress[q.id] || 0) >= q.goal
      ).length,
    [daily]
  );

  const activeRaceCheckpoint = raceActive ? RACE_CHECKPOINTS[raceStep] || null : null;
  const activeRaceDistance = activeRaceCheckpoint
    ? Math.round(
        Math.hypot(
          snapshot.playerX - activeRaceCheckpoint.x,
          snapshot.playerZ - activeRaceCheckpoint.z
        )
      )
    : 0;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0e1218] text-[#f3efe6] select-none">
      {/* Isolated WebGL canvas container (no backdrop-filter overlays over canvas) */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Projected Arabic landmarks & NPC name tags */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {snapshot.projectedLandmarks.map((lm) =>
          lm.visible ? (
            <div
              key={lm.id}
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded border border-[#f3efe6]/10 bg-[#0e131b]/70 px-2 py-0.5 text-[10px] font-semibold text-[#e6dfd1]/90"
              style={{ left: `${lm.sx}px`, top: `${lm.sy}px` }}
            >
              {lm.label}
            </div>
          ) : null
        )}

        {snapshot.projectedLabels.map((lbl) =>
          lbl.visible ? (
            <button
              key={lbl.id}
              type="button"
              onClick={() => setSelectedNpcId(lbl.id)}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-[#f3efe6]/20 bg-[#0e131b]/90 px-2.5 py-1 text-[11px] font-bold text-[#f3efe6] shadow-md transition-colors hover:border-[#d9a558] cursor-pointer"
              style={{ left: `${lbl.sx}px`, top: `${lbl.sy}px` }}
            >
              <span style={{ color: lbl.isNear ? '#4fb39a' : '#f4a261' }}>{lbl.label}</span>
              <span className="mx-1 text-[#8f877b]">·</span>
              <span className="font-mono text-[10px] font-normal text-[#cfc7b8] tabular-nums">
                {lbl.distance}م
              </span>
            </button>
          ) : null
        )}
      </div>

      {/* WebGL context-lost fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0e1218]/95 p-6 text-center">
          <p className="text-base font-bold text-[#f3efe6]">تم فقدان اتصال الرسوميات ثلاثية الأبعاد</p>
          <p className="mt-2 text-xs text-[#a79f90]">يرجى إعادة تحميل الصفحة لاستئناف الساحة.</p>
        </div>
      )}

      {/* Top Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#f3efe6]/10 bg-[#0e131b]/92 px-3 sm:px-6">
        <div className="pointer-events-auto flex items-center gap-2.5 min-w-0">
          <span className="text-sm sm:text-base font-extrabold text-[#f3efe6] whitespace-nowrap shrink-0">
            عالم الغواة 3D
          </span>
          <span className="hidden text-xs text-[#b5ac9d] whitespace-nowrap sm:inline">
            مدينة الأمل (كيلو ٤.٥)
          </span>
        </div>

        {/* Points, Grain & Fancier Rank */}
        <div className="pointer-events-auto flex items-center gap-2.5 text-xs font-semibold tabular-nums">
          <span
            className="hidden md:inline-flex items-center gap-1 rounded-md border border-[#f3efe6]/12 bg-[#17202b] px-2 py-0.5 text-[11px] font-bold"
            style={{ color: rank.accent }}
          >
            <Award className="h-3 w-3" />
            {rank.title}
          </span>
          <span className="text-[#d9a558]">
            {stats.points} <span className="hidden font-normal text-[#bfb7a8] sm:inline">نقطة</span>
          </span>
          <span className="text-[#f3efe6]/20">·</span>
          <span className="text-[#4fb39a]">
            {stats.grain} <span className="hidden font-normal text-[#bfb7a8] sm:inline">كُلفة</span>
          </span>
          <span className="hidden font-mono text-[11px] font-normal text-[#9b9385] lg:inline" dir="ltr">
            · {snapshot.playerLngLat.lat.toFixed(4)}°N, {snapshot.playerLngLat.lng.toFixed(4)}°E
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          {onOpenKingdom && (
            <button
              type="button"
              onClick={onOpenKingdom}
              className="flex items-center gap-1.5 rounded-lg border border-[#d9a558]/55 bg-[#201c14] px-2.5 py-1.5 text-xs font-extrabold text-[#fbbf24] hover:bg-[#2c2519] whitespace-nowrap cursor-pointer"
            >
              <Castle className="h-3.5 w-3.5" />
              <span>مملكتي</span>
              {kingdomPower ? (
                <span className="hidden md:inline font-mono text-[10px] text-[#f2cf94] tabular-nums">
                  {kingdomPower}
                </span>
              ) : null}
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuestsOpen((o) => !o)}
            className="relative flex items-center gap-1.5 rounded-lg border border-[#d9a558]/40 bg-[#17202b] px-2.5 py-1.5 text-xs font-bold text-[#f2cf94] hover:bg-[#222d3b] whitespace-nowrap cursor-pointer"
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">مهام اليوم</span>
            {claimableCount > 0 && (
              <span className="rounded bg-[#d9a558] px-1.5 text-[10px] font-extrabold text-[#12161a] tabular-nums">
                {claimableCount}
              </span>
            )}
          </button>
          {!isSignedIn && (
            <button
              type="button"
              onClick={onSignInRequest}
              className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#d9a558]/50 bg-[#d9a558]/15 px-3 py-1.5 text-xs font-bold text-[#f2cf94] hover:bg-[#d9a558]/25 whitespace-nowrap cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>دخول لحفظ تقدمك</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitToGames}
            className="flex items-center gap-1.5 rounded-lg bg-[#1f6f5c] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#27856f] whitespace-nowrap cursor-pointer"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">العودة لقسم الألعاب</span>
            <span className="sm:hidden">الألعاب</span>
          </button>
        </div>
      </header>

      {/* Top-Left MiniMap */}
      <div className="fixed left-4 top-[70px] z-20 hidden sm:block">
        <MiniMap
          playerX={snapshot.playerX}
          playerZ={snapshot.playerZ}
          playerRotY={snapshot.playerRotY}
          nearestNpcId={snapshot.nearestNpcId}
          walkTarget={snapshot.walkTarget}
          onNavigate={handleMinimapNavigate}
          onTeleport={handleMinimapTeleport}
          onClearTarget={handleClearWalkTarget}
        />
      </div>

      {/* Feedback Toast */}
      {toastNotice && (
        <div className="pointer-events-none fixed left-1/2 top-[70px] z-30 -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#d9a558]/40 bg-[#0e131b]/95 px-4 py-2 text-xs font-bold text-[#f2cf94] shadow-xl">
          {toastNotice}
        </div>
      )}

      {/* Active Race Banner */}
      {raceActive && activeRaceCheckpoint && (
        <div className="fixed left-1/2 top-[112px] z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-[#d9a558]/55 bg-[#12161a]/95 px-4 py-2 text-xs shadow-xl">
          <Flag className="h-4 w-4 shrink-0 text-[#d9a558]" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-extrabold text-[#f2cf94]">
              {activeRaceCheckpoint.label}
            </span>
            <span className="font-mono text-[#4fb39a] tabular-nums">{activeRaceDistance}م</span>
            <span className="text-[#f3efe6]/20">·</span>
            <span className="font-mono text-[#c5bdb0] tabular-nums">
              {raceStep + 1}/{RACE_CHECKPOINTS.length}
            </span>
            <span className="text-[#f3efe6]/20">·</span>
            <span className="inline-flex items-center gap-1 font-mono text-[#d9a558] tabular-nums">
              <Timer className="h-3.5 w-3.5" />
              {raceElapsedSec}ث
            </span>
          </div>
          <button
            type="button"
            onClick={cancelRace}
            aria-label="إلغاء السباق"
            className="rounded-md p-1 text-[#9b9385] hover:bg-[#f3efe6]/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Daily Quests, Race & Quick Grain Shop Panel */}
      {questsOpen && (
        <aside className="fixed right-4 top-[70px] z-30 flex w-[min(320px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-[#f3efe6]/15 bg-[#0e131b]/95 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#f3efe6]/10 px-4 py-3">
            <div>
              <h3 className="text-xs font-extrabold text-[#f3efe6]">مهام اليوم والسباق</h3>
              <p className="mt-0.5 text-[10px]" style={{ color: rank.accent }}>
                {rank.title}
                {rank.nextPoints ? ` · باقي ${rank.nextPoints - stats.points} نقطة للترقية` : ' · أعلى رتبة'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuestsOpen(false)}
              aria-label="إغلاق المهام"
              className="rounded-md p-1 text-[#9b9385] hover:bg-[#f3efe6]/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Rank Progress Bar */}
          <div className="border-b border-[#f3efe6]/8 px-4 py-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1f2935]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${rank.progressPct}%`, backgroundColor: rank.accent }}
              />
            </div>
          </div>

          {/* Quest List */}
          <div className="subtle-scroll max-h-[240px] space-y-2 overflow-y-auto p-3">
            {DAILY_QUEST_DEFS.map((q) => {
              const cur = Math.min(q.goal, daily.progress[q.id] || 0);
              const done = cur >= q.goal;
              const claimed = daily.claimed[q.id];
              return (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#f3efe6]/10 bg-[#161e28] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#f3efe6]">
                      {claimed && <CheckCircle2 className="h-3.5 w-3.5 text-[#4fb39a]" />}
                      <span className="truncate">{q.title}</span>
                    </p>
                    <p className="text-[10px] text-[#9b9385]">{q.desc}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#d9a558] tabular-nums">
                      +{q.rewardPoints} نقطة · +{q.rewardGrain} كُلفة
                    </p>
                  </div>
                  {claimed ? (
                    <span className="shrink-0 text-[10px] font-bold text-[#4fb39a]">تم</span>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => handleClaimQuest(q.id)}
                      className="shrink-0 rounded-lg bg-[#d9a558] px-2.5 py-1.5 text-[11px] font-extrabold text-[#12161a] hover:bg-[#e5b56c] cursor-pointer"
                    >
                      استلم
                    </button>
                  ) : (
                    <span className="shrink-0 font-mono text-[11px] font-bold text-[#c5bdb0] tabular-nums">
                      {cur}/{q.goal}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Race & Quick Grain Shop */}
          <div className="space-y-2 border-t border-[#f3efe6]/10 bg-[#121922] p-3">
            <button
              type="button"
              onClick={raceActive ? cancelRace : startRace}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer ${
                raceActive
                  ? 'bg-[#3b2919] text-[#f2cf94] border border-[#d9a558]/40'
                  : 'bg-[#1f6f5c] text-white hover:bg-[#27856f]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Flag className="h-3.5 w-3.5" />
                <span>{raceActive ? 'إلغاء سباق ٤.٥' : 'ابدأ سباق العودة للغية'}</span>
              </span>
              <span className="font-mono text-[10px] opacity-90">
                {bestRaceSec ? `أفضل: ${bestRaceSec}ث` : `+${RACE_REWARD_NORMAL} نقطة`}
              </span>
            </button>

            <button
              type="button"
              onClick={handleBuyGrainPack}
              className="flex w-full items-center justify-between rounded-xl border border-[#d9a558]/30 bg-[#1a222d] px-3 py-2 text-xs font-bold text-[#f3efe6] hover:border-[#d9a558]/60 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5 text-[#d9a558]" />
                <span>شراء {GRAIN_PACK_AMOUNT} كُلفة سريعة</span>
              </span>
              <span className="font-mono text-[11px] text-[#d9a558] tabular-nums">
                {GRAIN_PACK_COST} نقطة
              </span>
            </button>
          </div>
        </aside>
      )}

      {/* Proximity Alert */}
      {nearestNpc && (
        <div className="fixed bottom-[86px] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-[#4fb39a]/50 bg-[#102423]/94 px-3.5 py-2 text-xs shadow-xl sm:bottom-[92px]">
          <Hand className="h-4 w-4 shrink-0 text-[#4fb39a]" />
          <span className="whitespace-nowrap font-bold text-[#f3efe6]">
            {nearestNpc.shortLabel} قريب ({snapshot.nearestDistance}م)
          </span>
          <button
            type="button"
            onClick={() => handleGreetNpc(nearestNpc)}
            className="whitespace-nowrap rounded-lg bg-[#1f6f5c] px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#27856f] cursor-pointer"
          >
            تحية
          </button>
          <button
            type="button"
            onClick={() => setSelectedNpcId(nearestNpc.id)}
            aria-label={`ملف ${nearestNpc.shortLabel}`}
            className="rounded-lg border border-[#f3efe6]/20 bg-[#18222e] p-1 text-[#dfd8ca] hover:border-[#f3efe6]/45 cursor-pointer"
          >
            <UserRound className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Neighborhood Chat (Shared Firestore messages when signed in + NPC replies) */}
      <div className="fixed bottom-4 left-4 z-20">
        <ChatPanel
          messages={mergedMessages}
          onSendMessage={handleSendMessage}
          isOpen={chatOpen}
          onToggleOpen={() => {
            setChatOpen((o) => {
              const next = !o;
              if (next) setUnreadCount(0);
              return next;
            });
          }}
          unreadCount={unreadCount}
        />
      </div>

      {/* Virtual Joystick */}
      <div className="fixed bottom-4 right-4 z-20">
        <Joystick onChange={handleJoystickChange} />
      </div>

      {/* Bottom Control Dock */}
      <div className="fixed bottom-4 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center lg:flex">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="mb-1 flex items-center gap-1 rounded-t-lg border border-b-0 border-[#f3efe6]/12 bg-[#0e131b]/90 px-3 py-1 text-[11px] font-semibold text-[#c5bdb0] transition-colors hover:text-white cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{dockCollapsed ? 'إظهار الأدوات' : 'إخفاء الأدوات'}</span>
        </button>

        {!dockCollapsed && (
          <div className="flex items-center gap-1.5 rounded-xl border border-[#f3efe6]/15 bg-[#0e131b]/94 px-3 py-2 shadow-2xl">
            <button
              type="button"
              onClick={handleWhistle}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                snapshot.flockActive
                  ? 'bg-[#d9a558] text-[#1a1610]'
                  : 'bg-[#a9752b] text-white hover:bg-[#c18733]'
              }`}
            >
              <Feather className="h-3.5 w-3.5" />
              <span>{snapshot.flockActive ? 'السرب يطير' : 'تصفير'}</span>
            </button>

            <button
              type="button"
              onClick={handleFeed}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                snapshot.feedingActive
                  ? 'border-[#d9a558] bg-[#d9a558]/20 text-[#f2cf94]'
                  : 'border-[#f3efe6]/15 bg-[#1a222d] text-[#f3efe6] hover:border-[#d9a558]/50'
              }`}
            >
              <Wheat className="h-3.5 w-3.5 text-[#d9a558]" />
              <span>رمي كُلفة ({stats.grain})</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSprint}
              aria-label="تبديل الجري السريع"
              className={`flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                sprintOn || snapshot.isSprinting
                  ? 'bg-[#1f6f5c]/30 text-[#4fb39a]'
                  : 'text-[#c5bdb0] hover:bg-[#f3efe6]/10 hover:text-white'
              }`}
            >
              <Footprints className="h-3.5 w-3.5" />
              <span>جري</span>
            </button>

            <button
              type="button"
              onClick={raceActive ? cancelRace : startRace}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                raceActive
                  ? 'bg-[#d9a558] text-[#12161a]'
                  : 'text-[#f2cf94] hover:bg-[#f3efe6]/10'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{raceActive ? `${raceStep + 1}/${RACE_CHECKPOINTS.length}` : 'سباق'}</span>
            </button>

            <span className="mx-0.5 h-5 w-px bg-[#f3efe6]/12" aria-hidden="true" />

            <div className="flex items-center gap-1">
              <Camera className="mx-0.5 h-3.5 w-3.5 text-[#9b9385]" />
              {(
                [
                  ['chase', 'تتبع'],
                  ['street', 'شارع'],
                  ['overhead', 'علوي'],
                ] as [CameraPreset, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCameraChange(key)}
                  className={`rounded-md px-2 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    cameraPreset === key
                      ? 'bg-[#1f6f5c] text-white'
                      : 'text-[#c5bdb0] hover:bg-[#f3efe6]/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className="mx-0.5 h-5 w-px bg-[#f3efe6]/12" aria-hidden="true" />

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="وقت العصاري والغروب"
                onClick={() => handleTimeChange('sunset')}
                className={`rounded-md p-2 cursor-pointer ${
                  timeOfDay === 'sunset'
                    ? 'bg-[#a9752b]/30 text-[#f2cf94]'
                    : 'text-[#a79f90] hover:bg-[#f3efe6]/10'
                }`}
              >
                <Sunset className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="وقت الصباح"
                onClick={() => handleTimeChange('morning')}
                className={`rounded-md p-2 cursor-pointer ${
                  timeOfDay === 'morning'
                    ? 'bg-[#3b82f6]/25 text-[#93c5fd]'
                    : 'text-[#a79f90] hover:bg-[#f3efe6]/10'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="وقت المساء"
                onClick={() => handleTimeChange('night')}
                className={`rounded-md p-2 cursor-pointer ${
                  timeOfDay === 'night'
                    ? 'bg-[#6366f1]/30 text-[#c7d2fe]'
                    : 'text-[#a79f90] hover:bg-[#f3efe6]/10'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="rounded-md p-2 text-[#c5bdb0] transition-colors hover:bg-[#f3efe6]/10 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#f87171]" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Mobile quick actions */}
      <div className="fixed right-4 top-[70px] z-20 flex flex-col gap-2 lg:hidden">
        <button
          type="button"
          onClick={handleWhistle}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-[#a9752b] px-3 py-2 text-xs font-bold text-white shadow-lg cursor-pointer"
        >
          <Feather className="h-3.5 w-3.5" />
          <span>تصفير</span>
        </button>
        <button
          type="button"
          onClick={handleFeed}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-[#d9a558]/40 bg-[#0e131b]/92 px-3 py-2 text-xs font-bold text-[#f2cf94] shadow-lg cursor-pointer"
        >
          <Wheat className="h-3.5 w-3.5" />
          <span>كُلفة ({stats.grain})</span>
        </button>
        <button
          type="button"
          onClick={handleToggleSprint}
          aria-label="جري سريع"
          className={`flex items-center justify-center rounded-lg border p-2 text-xs font-bold shadow-lg cursor-pointer ${
            sprintOn
              ? 'border-[#4fb39a] bg-[#1f6f5c]/30 text-[#4fb39a]'
              : 'border-[#f3efe6]/15 bg-[#0e131b]/92 text-[#f3efe6]'
          }`}
        >
          <Footprints className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            handleTimeChange(
              timeOfDay === 'sunset' ? 'night' : timeOfDay === 'night' ? 'morning' : 'sunset'
            )
          }
          aria-label="تغيير الإضاءة"
          className="flex items-center justify-center rounded-lg border border-[#f3efe6]/15 bg-[#0e131b]/92 p-2 text-[#f3efe6] shadow-lg cursor-pointer"
        >
          {timeOfDay === 'sunset' ? (
            <Sunset className="h-4 w-4 text-[#f2cf94]" />
          ) : timeOfDay === 'morning' ? (
            <Sun className="h-4 w-4 text-[#93c5fd]" />
          ) : (
            <Moon className="h-4 w-4 text-[#c7d2fe]" />
          )}
        </button>
      </div>

      {/* Selected NPC Fancier Modal */}
      {selectedNpc && (
        <FancierProfileModal
          npc={selectedNpc}
          distance={selectedNpcDistance}
          playerPoints={stats.points}
          alreadyOwnedBird={alreadyOwnsSelectedOffer}
          onClose={() => setSelectedNpcId(null)}
          onGreet={handleGreetNpc}
          onAskBreed={handleAskBreed}
          onBuyBird={handleBuyBird}
        />
      )}
    </div>
  );
};
