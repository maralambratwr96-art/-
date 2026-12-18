import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Cloud, KeyRound, Lock, LogOut, RefreshCw, Trophy, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KingdomHub } from './components/KingdomHub';
import { WorldGame3D } from './components/WorldGame3D';
import {
  computeTotalKingdomPower,
  createStarterKingdom,
  mergeLogbookBirdsIntoKingdom,
} from './data/kingdomEngine';
import type { KingdomState } from './types/kingdom';
import {
  DEFAULT_PROFILE,
  DEFAULT_STATS,
  PlayerProfile,
  PlayerStats,
  SHIRT_SWATCHES,
  TradeBirdOffer,
} from './data/worldData';
import { auth, signInWithGoogle, signOutUser, testConnection } from './lib/firebase';
import {
  ensureUserProfile,
  fetchAllUsersDirectory,
  fetchSharedChatMessages,
  makeDocId,
  postSharedChatMessage,
  saveGeneticsProgress,
  saveUserLog,
  saveUserPigeon,
  updateUserProfileFields,
} from './lib/logbookService';
import type { SharedChatMessage, UserProfileDoc } from './types/logbook';

const STORAGE_PROFILE_KEY = 'alghwa_profile_v1';
const STORAGE_STATS_KEY = 'alghwa_stats_v1';
const STORAGE_LIC_PLAYERS_KEY = 'alghwa_license_players_v1';
const STORAGE_KINGDOM_PREFIX = 'alghwa_kingdom_v1_';

function loadKingdomForTag(tag: string, loftName?: string): KingdomState {
  const key = `${STORAGE_KINGDOM_PREFIX}${tag || 'default'}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as KingdomState;
      if (parsed && Array.isArray(parsed.pigeons) && parsed.buildings) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return createStarterKingdom(loftName || 'مملكة الأمل');
}

interface LicenseIdentity {
  hasLicense: boolean;
  licenseSerial: number;
  licensePrefix: string;
  licenseMask: string;
  licenseTag: string;
}

interface LogbookSummaryPayload extends Partial<LicenseIdentity> {
  pigeonsCount?: number;
  pigeonNames?: string[];
  farmName?: string;
  ownerName?: string;
  prefix?: string;
  geneticsUnlocked?: number;
  geneticsStars?: number;
  stars?: Record<string, number>;
}

const EMPTY_LICENSE: LicenseIdentity = {
  hasLicense: false,
  licenseSerial: 0,
  licensePrefix: '',
  licenseMask: '',
  licenseTag: '',
};

function readLocalLicensePlayers(): UserProfileDoc[] {
  try {
    const raw = localStorage.getItem(STORAGE_LIC_PLAYERS_KEY);
    return raw ? (JSON.parse(raw) as UserProfileDoc[]) : [];
  } catch {
    return [];
  }
}

function AppContent() {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [license, setLicense] = useState<LicenseIdentity>(EMPTY_LICENSE);
  const [mode, setMode] = useState<'logbook' | 'world3d' | 'kingdom'>('logbook');
  const [playersModalOpen, setPlayersModalOpen] = useState(false);
  const [kingdom, setKingdom] = useState<KingdomState>(() => loadKingdomForTag('default'));

  const [profile, setProfile] = useState<PlayerProfile>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
      return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [stats, setStats] = useState<PlayerStats>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_STATS_KEY);
      return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : DEFAULT_STATS;
    } catch {
      return DEFAULT_STATS;
    }
  });

  const [ownedBirdNames, setOwnedBirdNames] = useState<string[]>([]);
  const [localPlayers, setLocalPlayers] = useState<UserProfileDoc[]>(() =>
    readLocalLicensePlayers()
  );
  const [cloudPlayers, setCloudPlayers] = useState<UserProfileDoc[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [sharedMessages, setSharedMessages] = useState<SharedChatMessage[]>([]);

  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const licenseRef = useRef<LicenseIdentity>(license);
  licenseRef.current = license;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const statsRef = useRef(stats);
  statsRef.current = stats;
  const summaryRef = useRef<LogbookSummaryPayload>({});
  const statsSyncTimerRef = useRef<number | null>(null);
  const pendingStatsRef = useRef<PlayerStats | null>(null);

  // Merge active license-keyed players with any cloud-synced Firestore users
  const mergedPlayers = useMemo<UserProfileDoc[]>(() => {
    const map = new Map<string, UserProfileDoc>();
    localPlayers.forEach((p) => map.set(p.uid, p));
    cloudPlayers.forEach((p) => map.set(p.uid, p));
    return Array.from(map.values()).sort((a, b) => (b.points || 0) - (a.points || 0));
  }, [cloudPlayers, localPlayers]);

  const mergedPlayersRef = useRef(mergedPlayers);
  mergedPlayersRef.current = mergedPlayers;

  const postToLogbook = useCallback((type: string, payload?: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage({ type, ...(payload || {}) }, window.location.origin);
    } catch {
      // ignore
    }
  }, []);

  const kingdomPower = useMemo(() => computeTotalKingdomPower(kingdom), [kingdom]);
  const kingdomRef = useRef(kingdom);
  kingdomRef.current = kingdom;

  const pushStateToLogbook = useCallback(
    (
      nextUser: User | null = userRef.current,
      nextProfile: PlayerProfile = profileRef.current,
      nextStats: PlayerStats = statsRef.current,
      nextPlayers: UserProfileDoc[] = mergedPlayersRef.current,
      nextKingdom: KingdomState = kingdomRef.current
    ) => {
      postToLogbook('AUTH_STATE', {
        isSignedIn: Boolean(nextUser),
        userId: nextUser?.uid || null,
        displayName: nextProfile.name,
        loftName: nextProfile.loftName,
        points: nextStats.points,
        grain: nextStats.grain,
        kingdomPower: computeTotalKingdomPower(nextKingdom),
        kingdomWins: nextKingdom.totalWins,
        kingdomStreak: nextKingdom.winStreak,
        kingdomReports: nextKingdom.reports.length,
        players: nextPlayers.map((u) => ({
          uid: u.uid,
          displayName: u.displayName,
          loftName: u.loftName,
          specialty: u.specialty,
          shirtColor: u.shirtColor,
          pigeonsCount: u.pigeonsCount,
          points: u.points,
          geneticsStars: u.geneticsStars,
        })),
      });
    },
    [postToLogbook]
  );

  // Upsert the active license player entry locally (masked tag only — never raw license code)
  const upsertLocalLicensePlayer = useCallback(
    (
      lic: LicenseIdentity,
      summary: LogbookSummaryPayload = summaryRef.current,
      nextStats: PlayerStats = statsRef.current,
      nextProfile: PlayerProfile = profileRef.current
    ) => {
      if (!lic.hasLicense || !lic.licenseTag) return;
      const uid = `lic_${lic.licenseTag}`;
      const loftLabel = summary.farmName
        ? `${summary.farmName} · ${lic.licenseTag}`
        : `${nextProfile.loftName} · ${lic.licenseTag}`;
      const entry: UserProfileDoc = {
        uid,
        displayName: summary.ownerName || nextProfile.name || `غاوي ${lic.licenseTag}`,
        loftName: loftLabel.slice(0, 50),
        specialty: nextProfile.specialty,
        shirtColor: nextProfile.shirtColor,
        prefix: (summary.prefix || 'P').slice(0, 6),
        points: nextStats.points,
        grain: nextStats.grain,
        pigeonsCount: Math.max(0, Number(summary.pigeonsCount) || 0),
        geneticsStars: Math.max(0, Math.min(30, Number(summary.geneticsStars) || 0)),
        geneticsUnlocked: Math.max(1, Math.min(10, Number(summary.geneticsUnlocked) || 1)),
        whistleCount: nextStats.whistleCount,
        fedCount: nextStats.fedCount,
        collectedCount: nextStats.collectedCount,
      };
      setLocalPlayers((prev) => {
        const next = [entry, ...prev.filter((p) => p.uid !== uid)];
        try {
          localStorage.setItem(STORAGE_LIC_PLAYERS_KEY, JSON.stringify(next.slice(0, 50)));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  // Persist local profile & stats
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }, [stats]);

  // Persist kingdom state per license key
  useEffect(() => {
    const tag = license.hasLicense && license.licenseTag ? license.licenseTag : 'default';
    try {
      localStorage.setItem(`${STORAGE_KINGDOM_PREFIX}${tag}`, JSON.stringify(kingdom));
    } catch {
      // ignore
    }
  }, [kingdom, license.hasLicense, license.licenseTag]);

  // Keep iframe UI synchronized whenever auth/profile/stats/players/kingdom change
  useEffect(() => {
    pushStateToLogbook(user, profile, stats, mergedPlayers, kingdom);
  }, [kingdom, mergedPlayers, profile, pushStateToLogbook, stats, user]);

  // Verify Firestore connection once on mount
  useEffect(() => {
    testConnection();
    return () => {
      if (statsSyncTimerRef.current !== null) {
        window.clearTimeout(statsSyncTimerRef.current);
      }
    };
  }, []);

  const refreshDirectory = useCallback(async () => {
    if (!userRef.current) return;
    setUsersLoading(true);
    try {
      const list = await fetchAllUsersDirectory();
      setCloudPlayers(list);
    } catch (err) {
      console.error('Directory fetch failed:', err);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  const refreshChat = useCallback(async () => {
    if (!userRef.current) return;
    try {
      const msgs = await fetchSharedChatMessages();
      setSharedMessages(msgs);
    } catch (err) {
      console.error('Chat fetch failed:', err);
    }
  }, []);

  // Optional Firestore cloud sync listener (for multi-device leaderboard/chat)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);

      if (!nextUser) {
        setCloudPlayers([]);
        setSharedMessages([]);
        return;
      }

      try {
        const s = summaryRef.current;
        const lic = licenseRef.current;
        const loftWithTag = lic.hasLicense
          ? `${s.farmName || profileRef.current.loftName} · ${lic.licenseTag}`.slice(0, 50)
          : s.farmName || profileRef.current.loftName || 'غية الأمل';

        const docProfile = await ensureUserProfile(nextUser.uid, {
          displayName: s.ownerName || nextUser.displayName || profileRef.current.name || 'غاوي',
          loftName: loftWithTag,
          specialty: profileRef.current.specialty || 'غزار',
          shirtColor: profileRef.current.shirtColor || '#1f6f5c',
          prefix: s.prefix || 'P',
          points: statsRef.current.points,
          grain: statsRef.current.grain,
          pigeonsCount: s.pigeonsCount || 0,
        });

        setProfile((prev) => ({
          ...prev,
          name: docProfile.displayName,
          loftName: docProfile.loftName,
          specialty: docProfile.specialty,
          shirtColor: docProfile.shirtColor,
        }));
        setStats((prev) => ({
          ...prev,
          points: Math.max(prev.points, docProfile.points),
          grain: Math.max(prev.grain, docProfile.grain),
          whistleCount: Math.max(prev.whistleCount, docProfile.whistleCount),
          fedCount: Math.max(prev.fedCount, docProfile.fedCount),
          collectedCount: Math.max(prev.collectedCount, docProfile.collectedCount),
        }));

        const [dir, chat] = await Promise.all([
          fetchAllUsersDirectory(),
          fetchSharedChatMessages(),
        ]);
        setCloudPlayers(dir);
        setSharedMessages(chat);
      } catch (err) {
        console.error('Failed syncing cloud profile:', err);
        setAuthError('تعذّرت المزامنة السحابية الآن. يمكنك مواصلة اللعب برقم الترخيص.');
      }
    });

    return () => unsub();
  }, []);

  // Poll shared chat gently while inside 3D world and cloud sync is enabled
  useEffect(() => {
    if (!user || mode !== 'world3d') return;
    const id = window.setInterval(() => {
      refreshChat();
    }, 12000);
    return () => window.clearInterval(id);
  }, [mode, refreshChat, user]);

  const flushStatsToFirestore = useCallback(() => {
    const uid = userRef.current?.uid;
    const pending = pendingStatsRef.current;
    if (!uid || !pending) return;
    pendingStatsRef.current = null;
    updateUserProfileFields(uid, {
      points: pending.points,
      grain: pending.grain,
      whistleCount: pending.whistleCount,
      fedCount: pending.fedCount,
      collectedCount: pending.collectedCount,
    })
      .then(() => refreshDirectory())
      .catch((err) => console.error('Stats sync failed:', err));
  }, [refreshDirectory]);

  const scheduleStatsSync = useCallback(
    (next: PlayerStats) => {
      upsertLocalLicensePlayer(licenseRef.current, summaryRef.current, next, profileRef.current);
      if (!userRef.current) return;
      pendingStatsRef.current = next;
      if (statsSyncTimerRef.current !== null) {
        window.clearTimeout(statsSyncTimerRef.current);
      }
      statsSyncTimerRef.current = window.setTimeout(() => {
        statsSyncTimerRef.current = null;
        flushStatsToFirestore();
      }, 1800);
    },
    [flushStatsToFirestore, upsertLocalLicensePlayer]
  );

  const handleCloudSignIn = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('المتصفح منع نافذة تسجيل الدخول — اسمح بالنوافذ المنبثقة ثم حاول مرة أخرى.');
        return;
      }
      console.error('Cloud sync sign-in failed:', err);
      setAuthError('لم تكتمل المزامنة السحابية — بياناتك محفوظة برقم الترخيص.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleCloudSignOut = useCallback(async () => {
    flushStatsToFirestore();
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  }, [flushStatsToFirestore]);

  const syncSummaryFromLogbook = useCallback(
    (payload: LogbookSummaryPayload) => {
      summaryRef.current = payload;
      if (Array.isArray(payload.pigeonNames)) {
        setOwnedBirdNames(payload.pigeonNames);
      }

      const nextLic: LicenseIdentity = {
        hasLicense: Boolean(payload.hasLicense),
        licenseSerial: Number(payload.licenseSerial) || 0,
        licensePrefix: String(payload.licensePrefix || ''),
        licenseMask: String(payload.licenseMask || ''),
        licenseTag: String(payload.licenseTag || ''),
      };
      setLicense(nextLic);

      if (nextLic.hasLicense) {
        const nextProfile: PlayerProfile = {
          ...profileRef.current,
          name: payload.ownerName || profileRef.current.name || `غاوي ${nextLic.licenseTag}`,
          loftName: payload.farmName || profileRef.current.loftName,
        };
        setProfile(nextProfile);
        upsertLocalLicensePlayer(nextLic, payload, statsRef.current, nextProfile);

        // Load this license's Kingdom and merge its real دفتر الحمام pigeons
        const isNewLicense = nextLic.licenseTag !== licenseRef.current.licenseTag;
        const baseKingdom = isNewLicense
          ? loadKingdomForTag(nextLic.licenseTag, payload.farmName || nextProfile.loftName)
          : kingdomRef.current;
        const withBirds = mergeLogbookBirdsIntoKingdom(
          payload.farmName && baseKingdom.kingdomName !== payload.farmName
            ? { ...baseKingdom, kingdomName: payload.farmName }
            : baseKingdom,
          Array.isArray(payload.pigeonNames) ? payload.pigeonNames : []
        );
        if (withBirds !== kingdomRef.current) {
          setKingdom(withBirds);
        }
      }

      if (!userRef.current) return;

      const uid = userRef.current.uid;
      const loftWithTag = nextLic.hasLicense
        ? `${payload.farmName || profileRef.current.loftName} · ${nextLic.licenseTag}`.slice(0, 50)
        : payload.farmName || profileRef.current.loftName;

      updateUserProfileFields(uid, {
        loftName: loftWithTag,
        pigeonsCount: Math.max(0, Number(payload.pigeonsCount) || 0),
        geneticsStars: Math.max(0, Math.min(30, Number(payload.geneticsStars) || 0)),
        geneticsUnlocked: Math.max(1, Math.min(10, Number(payload.geneticsUnlocked) || 1)),
      }).catch((err) => console.error('Summary sync failed:', err));

      if (payload.stars && typeof payload.stars === 'object') {
        saveGeneticsProgress(uid, {
          unlocked: Math.max(1, Math.min(10, Number(payload.geneticsUnlocked) || 1)),
          totalStars: Math.max(0, Math.min(30, Number(payload.geneticsStars) || 0)),
          stars: payload.stars,
        }).catch((err) => console.error('Genetics sync failed:', err));
      }
    },
    [upsertLocalLicensePlayer]
  );

  // Listen to messages from the original دفتر الحمام iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'LOGBOOK_READY' || msg.type === 'LOGBOOK_SUMMARY') {
        syncSummaryFromLogbook(msg as LogbookSummaryPayload);
        if (msg.type === 'LOGBOOK_READY') {
          pushStateToLogbook();
        }
      } else if (msg.type === 'LOGBOOK_LOCKED') {
        setMode('logbook');
        setPlayersModalOpen(false);
        setLicense(EMPTY_LICENSE);
      } else if (msg.type === 'OPEN_WORLD_3D') {
        syncSummaryFromLogbook(msg as LogbookSummaryPayload);
        if (msg.hasLicense) {
          setMode('world3d');
        }
      } else if (msg.type === 'OPEN_KINGDOM') {
        syncSummaryFromLogbook(msg as LogbookSummaryPayload);
        if (msg.hasLicense) {
          setMode('kingdom');
        }
      } else if (msg.type === 'OPEN_PLAYERS') {
        setPlayersModalOpen(true);
        if (userRef.current) refreshDirectory();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [pushStateToLogbook, refreshDirectory, syncSummaryFromLogbook]);

  const handleUpdateStats = useCallback(
    (next: PlayerStats, logText?: string) => {
      setStats(next);
      scheduleStatsSync(next);
      if (logText) {
        postToLogbook('WORLD_LOG_EVENT', { note: logText });
        if (userRef.current) {
          saveUserLog(userRef.current.uid, {
            id: makeDocId('log'),
            ownerId: userRef.current.uid,
            date: new Date().toISOString().slice(0, 10),
            type: 'إنجاز لعبة',
            note: logText,
          }).catch((err) => console.error('Log save failed:', err));
        }
      }
    },
    [postToLogbook, scheduleStatsSync]
  );

  const handleBuyBirdFromWorld = useCallback(
    async (offer: TradeBirdOffer, npcName: string) => {
      const nextStats: PlayerStats = {
        ...statsRef.current,
        points: Math.max(0, statsRef.current.points - offer.pricePoints),
      };
      setStats(nextStats);
      setOwnedBirdNames((prev) => (prev.includes(offer.name) ? prev : [...prev, offer.name]));
      scheduleStatsSync(nextStats);

      // Push directly into the user's real دفتر الحمام DB inside the iframe
      postToLogbook('WORLD_TRADE_BIRD', { offer, npcName });

      if (userRef.current) {
        const uid = userRef.current.uid;
        try {
          await saveUserPigeon(uid, {
            id: makeDocId('pgn'),
            ownerId: uid,
            code: `W-${String(Date.now()).slice(-4)}`,
            name: offer.name,
            breed: offer.breed,
            sex: 'male',
            colorDesc: offer.colorDesc,
            status: 'جاهز للطيران',
            source: `شراء من ${npcName} (مدينة الأمل)`,
          });
          await saveUserLog(uid, {
            id: makeDocId('log'),
            ownerId: uid,
            date: new Date().toISOString().slice(0, 10),
            type: 'بيع',
            note: `شراء «${offer.name}» من ${npcName} مقابل ${offer.pricePoints} نقطة`,
          });
        } catch (err) {
          console.error('Traded bird sync failed:', err);
        }
      }
    },
    [postToLogbook, scheduleStatsSync]
  );

  const handleSendSharedMessage = useCallback(
    async (text: string) => {
      if (!userRef.current) return;
      try {
        await postSharedChatMessage(
          userRef.current.uid,
          profileRef.current.name,
          profileRef.current.specialty,
          text
        );
        await refreshChat();
      } catch (err) {
        console.error('Shared message failed:', err);
      }
    },
    [refreshChat]
  );

  const handleShirtColorChange = async (hex: string) => {
    const nextProfile = { ...profileRef.current, shirtColor: hex };
    setProfile(nextProfile);
    upsertLocalLicensePlayer(licenseRef.current, summaryRef.current, statsRef.current, nextProfile);
    if (user) {
      try {
        await updateUserProfileFields(user.uid, { shirtColor: hex });
        refreshDirectory();
      } catch (err) {
        console.error('Shirt update failed:', err);
      }
    }
  };

  const handleLockLogbook = () => {
    flushStatsToFirestore();
    setPlayersModalOpen(false);
    setMode('logbook');
    postToLogbook('LOCK_NOW');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#12161a]">
      {/* Exact original دفتر الحمام project — authentic license code login screen active */}
      <iframe
        ref={iframeRef}
        src="/logbook/index.html"
        title="دفتر الحمام"
        className={`fixed inset-0 h-full w-full border-0 ${mode !== 'logbook' ? 'invisible pointer-events-none' : ''}`}
      />

      {/* Full-screen عالم الغواة 3D launched from inside the Games tab */}
      {mode === 'world3d' && (
        <div className="fixed inset-0 z-40">
          <WorldGame3D
            profile={profile}
            stats={stats}
            ownedBirdNames={ownedBirdNames}
            sharedMessages={sharedMessages}
            currentUserId={user?.uid || (license.hasLicense ? `lic_${license.licenseTag}` : null)}
            isSignedIn={Boolean(user) || license.hasLicense}
            onUpdateStats={handleUpdateStats}
            onBuyBird={handleBuyBirdFromWorld}
            onSendSharedMessage={user ? handleSendSharedMessage : undefined}
            onExitToGames={() => {
              flushStatsToFirestore();
              setMode('logbook');
              postToLogbook('REQUEST_SUMMARY');
            }}
            onOpenKingdom={() => setMode('kingdom')}
            kingdomPower={kingdomPower}
            onSignInRequest={() => setPlayersModalOpen(true)}
          />
        </div>
      )}

      {/* Full-screen مملكة الغاوي (Kingdom Hub, Star/Path Upgrades, 5-Bird Raids & Conquerors Reports) */}
      {mode === 'kingdom' && (
        <KingdomHub
          kingdom={kingdom}
          stats={stats}
          onUpdateKingdom={setKingdom}
          onUpdateStats={handleUpdateStats}
          onExit={() => {
            flushStatsToFirestore();
            setMode('logbook');
            postToLogbook('REQUEST_SUMMARY');
          }}
          onEnterWorld3D={() => setMode('world3d')}
        />
      )}

      {/* License Account & Players Directory Modal */}
      {playersModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPlayersModalOpen(false);
          }}
        >
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2a333c] bg-[#1a2026] text-[#e9ecea] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#2a333c] px-5 py-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#d9a558]" />
                <h2 className="text-base font-extrabold">حساب الترخيص ولاعبو دفتر الحمام</h2>
              </div>
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={refreshDirectory}
                    disabled={usersLoading}
                    className="flex items-center gap-1 rounded-lg border border-[#2a333c] bg-[#202830] px-2.5 py-1.5 text-xs font-bold hover:border-[#4fb39a] cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPlayersModalOpen(false)}
                  aria-label="إغلاق"
                  className="rounded-lg p-1.5 text-[#8e99a5] hover:bg-[#202830] hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="subtle-scroll flex-1 space-y-4 overflow-y-auto p-5">
              {/* Active license account card */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2a333c] bg-[#202830] p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: profile.shirtColor }}
                  >
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold">
                      {license.hasLicense ? (
                        <>
                          {profile.name} ·{' '}
                          <span dir="ltr" className="font-mono text-[#d9a558]">
                            {license.licenseTag}
                          </span>
                        </>
                      ) : (
                        'النسخة غير مفعّلة بعد'
                      )}
                    </p>
                    <p className="truncate text-xs text-[#8e99a5]">
                      {license.hasLicense ? (
                        <>
                          <span dir="ltr" className="font-mono">{license.licenseMask}</span> · {stats.points} نقطة
                        </>
                      ) : (
                        'ادخل كود ترخيص دفتر الحمام في شاشة الدخول لتفعيل حسابك.'
                      )}
                    </p>
                  </div>
                </div>
                {license.hasLicense && (
                  <button
                    type="button"
                    onClick={handleLockLogbook}
                    className="flex items-center gap-1.5 rounded-xl border border-[#2a333c] bg-[#1a2026] px-3 py-2 text-xs font-bold hover:border-[#d9a558]/60 cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5 text-[#d9a558]" />
                    <span>قفل / تغيير الكود</span>
                  </button>
                )}
              </div>

              {/* 3D Avatar Shirt Color */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2a333c] bg-[#12161a]/60 px-4 py-3">
                <span className="text-xs font-bold text-[#8e99a5]">لون شخصيتك في عالم الغواة 3D:</span>
                <div className="flex gap-2">
                  {SHIRT_SWATCHES.map((s) => (
                    <button
                      key={s.hex}
                      type="button"
                      title={s.label}
                      onClick={() => handleShirtColorChange(s.hex)}
                      className={`h-7 w-7 rounded-full border-2 cursor-pointer transition-transform ${
                        profile.shirtColor === s.hex ? 'scale-110 border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Directory table */}
              {mergedPlayers.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#8e99a5]">
                  ادخل بكود ترخيص النسخة ليظهر حسابك في لوحة اللاعبين.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#2a333c]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#202830] text-[#8e99a5]">
                      <tr>
                        <th className="px-3 py-2.5 font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">الغاوي</th>
                        <th className="px-3 py-2.5 font-bold">الغية / النسخة</th>
                        <th className="px-3 py-2.5 font-bold">الحمام</th>
                        <th className="px-3 py-2.5 font-bold">الوراثة</th>
                        <th className="px-3 py-2.5 font-bold">النقاط</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2a333c]">
                      {mergedPlayers.map((u, idx) => {
                        const isMe =
                          (user && u.uid === user.uid) ||
                          (license.hasLicense && u.uid === `lic_${license.licenseTag}`);
                        return (
                          <tr key={u.uid} className={isMe ? 'bg-[#4fb39a]/12' : ''}>
                            <td className="px-3 py-2.5 font-mono font-bold text-[#d9a558]">{idx + 1}</td>
                            <td className="px-3 py-2.5 font-bold">
                              <div className="flex items-center gap-2">
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: u.shirtColor }}
                                />
                                <span>{u.displayName}</span>
                                {isMe && <span className="text-[10px] text-[#4fb39a]">(أنت)</span>}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-[#8e99a5]">{u.loftName}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums">{u.pigeonsCount}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums">{u.geneticsStars}/30</td>
                            <td className="px-3 py-2.5 font-mono font-extrabold text-[#4fb39a] tabular-nums">
                              {u.points}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Optional Cloud Sync row (for multi-device online leaderboard/chat) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#2a333c] px-4 py-3 text-xs">
                <div className="flex items-center gap-2 text-[#8e99a5]">
                  <Cloud className="h-4 w-4 text-[#4fb39a]" />
                  <span>
                    {user
                      ? 'المزامنة السحابية مفعّلة (تظهر بين كل الأجهزة بدون عرض كود الترخيص).'
                      : 'اختياري: مزامنة التقدم والشات مع لاعبي الأجهزة الأخرى عبر السحابة.'}
                  </span>
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={handleCloudSignOut}
                    className="flex items-center gap-1 rounded-lg border border-[#2a333c] px-2.5 py-1.5 font-bold hover:border-red-400/50 cursor-pointer"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>إيقاف المزامنة</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCloudSignIn}
                    disabled={authLoading}
                    className="rounded-lg bg-[#1f6f5c] px-3 py-1.5 font-bold text-white hover:bg-[#27856f] cursor-pointer disabled:opacity-60"
                  >
                    تفعيل المزامنة
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle notice toast */}
      {authError && (
        <div
          dir="rtl"
          className="fixed bottom-4 left-4 z-50 rounded-xl border border-[#d9a558]/40 bg-[#1a2026] px-4 py-2.5 text-xs font-bold text-[#f2cf94] shadow-xl"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            className="mr-3 underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
