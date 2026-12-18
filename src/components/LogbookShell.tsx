import React, { useEffect, useMemo, useState } from 'react';
import {
  Bird,
  BookOpen,
  CalendarDays,
  Dna,
  Egg,
  Feather,
  Gamepad2,
  HeartHandshake,
  Home,
  LogIn,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
  Sun,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  BirdSpecialty,
  PlayerProfile,
  PlayerStats,
  SHIRT_SWATCHES,
  SPECIALTY_OPTIONS,
} from '../data/worldData';
import type {
  ActiveGame,
  AppTab,
  GeneticsProgress,
  LogRecord,
  LogType,
  PairRecord,
  PairStatus,
  PigeonRecord,
  PigeonStatus,
  UserProfileDoc,
} from '../types/logbook';
import { GeneticsGame } from './GeneticsGame';

const PIGEON_STATUSES: PigeonStatus[] = [
  'جاهز للطيران',
  'راقد',
  'فرخ صغير',
  'مبطّل راحة',
  'مباع',
];
const PAIR_STATUSES: PairStatus[] = ['نشط', 'راقد على بيض', 'فقس', 'مفصول'];
const LOG_TYPES: LogType[] = [
  'تزاوج',
  'تبييض',
  'فقس',
  'طيران',
  'تغذية',
  'دواء',
  'بيع',
  'إنجاز لعبة',
  'ملاحظة',
];

function formatExpectedHatch(eggDate?: string, incubateDays = 18): string | null {
  if (!eggDate) return null;
  const parsed = new Date(`${eggDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const target = new Date(parsed.getTime() + incubateDays * 86400000);
  const diffDays = Math.ceil((target.getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000);
  const label = target.toISOString().slice(0, 10);
  if (diffDays > 0) return `متوقع الفقس ${label} (باقي ${diffDays} يوم)`;
  if (diffDays === 0) return `موعد الفقس اليوم (${label})`;
  return `تجاوز الموعد (${label})`;
}

interface LogbookShellProps {
  dark: boolean;
  onToggleDark: () => void;
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  activeGame: ActiveGame;
  onActiveGameChange: (game: ActiveGame) => void;
  isSignedIn: boolean;
  currentUserId: string | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  profile: PlayerProfile;
  prefix: string;
  stats: PlayerStats;
  onSaveProfile: (next: PlayerProfile, nextPrefix: string) => void;
  pigeons: PigeonRecord[];
  onAddPigeon: (p: Omit<PigeonRecord, 'id' | 'ownerId' | 'code'>) => void;
  onUpdatePigeon: (id: string, patch: Partial<Omit<PigeonRecord, 'id' | 'ownerId'>>) => void;
  onDeletePigeon: (id: string) => void;
  pairs: PairRecord[];
  onAddPair: (pair: Omit<PairRecord, 'id' | 'ownerId' | 'code'>) => void;
  onHatchPair: (pair: PairRecord) => void;
  onDeletePair: (id: string) => void;
  logs: LogRecord[];
  onAddLog: (log: Omit<LogRecord, 'id' | 'ownerId'>) => void;
  onDeleteLog: (id: string) => void;
  geneticsProgress: GeneticsProgress;
  onSaveGeneticsProgress: (next: GeneticsProgress, rewardPoints?: number, levelWon?: number) => void;
  usersDirectory: UserProfileDoc[];
  usersLoading: boolean;
  onRefreshUsers: () => void;
}

export const LogbookShell: React.FC<LogbookShellProps> = ({
  dark,
  onToggleDark,
  activeTab,
  onTabChange,
  activeGame,
  onActiveGameChange,
  isSignedIn,
  currentUserId,
  authLoading,
  onSignIn,
  onSignOut,
  profile,
  prefix,
  stats,
  onSaveProfile,
  pigeons,
  onAddPigeon,
  onUpdatePigeon,
  onDeletePigeon,
  pairs,
  onAddPair,
  onHatchPair,
  onDeletePair,
  logs,
  onAddLog,
  onDeleteLog,
  geneticsProgress,
  onSaveGeneticsProgress,
  usersDirectory,
  usersLoading,
  onRefreshUsers,
}) => {
  // Theme classes following authentic دفتر الحمام palette
  const pageBg = dark ? 'bg-[#12161a] text-[#e9ecea]' : 'bg-[#f4f2ec] text-[#22262b]';
  const surface = dark
    ? 'bg-[#1a2026] border-[#2a333c]'
    : 'bg-[#fffdf8] border-[#e4dfd4]';
  const surface2 = dark
    ? 'bg-[#202830] border-[#2a333c]'
    : 'bg-[#f9f6ef] border-[#e4dfd4]';
  const muted = dark ? 'text-[#8e99a5]' : 'text-[#7b8494]';
  const brandText = dark ? 'text-[#4fb39a]' : 'text-[#1f6f5c]';
  const brandBg = dark
    ? 'bg-[#4fb39a] text-[#0e1514] hover:bg-[#5ec2a9]'
    : 'bg-[#1f6f5c] text-white hover:bg-[#195b4b]';
  const accentText = dark ? 'text-[#d9a558]' : 'text-[#a9752b]';
  const inputCls = dark
    ? 'bg-[#12161a] border-[#2a333c] text-[#e9ecea] placeholder-[#6c7682] focus:border-[#4fb39a]'
    : 'bg-white border-[#dfd9cc] text-[#22262b] placeholder-[#949aa6] focus:border-[#1f6f5c]';

  // Pigeons filters + modal state
  const [pigeonSearch, setPigeonSearch] = useState('');
  const [breedFilter, setBreedFilter] = useState<'all' | BirdSpecialty>('all');
  const [sexFilter, setSexFilter] = useState<'all' | 'male' | 'female'>('all');
  const [pigeonModalOpen, setPigeonModalOpen] = useState(false);
  const [editingPigeon, setEditingPigeon] = useState<PigeonRecord | null>(null);
  const [pForm, setPForm] = useState({
    name: '',
    breed: profile.specialty as BirdSpecialty,
    sex: 'male' as 'male' | 'female',
    colorDesc: '',
    status: 'جاهز للطيران' as PigeonStatus,
    hatchDate: '',
    ring: '',
    fatherId: '',
    motherId: '',
    source: '',
    notes: '',
  });

  // Pair modal state
  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [pairForm, setPairForm] = useState({
    maleId: '',
    femaleId: '',
    eggDate: '',
    incubateDays: 18,
    status: 'نشط' as PairStatus,
    notes: '',
  });

  // Logs filter + quick-add form
  const [logFilter, setLogFilter] = useState<'all' | LogType>('all');
  const [logForm, setLogForm] = useState({
    type: 'ملاحظة' as LogType,
    date: new Date().toISOString().slice(0, 10),
    pigeonCode: '',
    note: '',
  });

  // Profile editor inside Games tab
  const [editName, setEditName] = useState(profile.name);
  const [editLoft, setEditLoft] = useState(profile.loftName);
  const [editSpecialty, setEditSpecialty] = useState<BirdSpecialty>(profile.specialty);
  const [editShirt, setEditShirt] = useState(profile.shirtColor);
  const [editPrefix, setEditPrefix] = useState(prefix);
  const [profileSavedFlash, setProfileSavedFlash] = useState(false);

  useEffect(() => {
    setEditName(profile.name);
    setEditLoft(profile.loftName);
    setEditSpecialty(profile.specialty);
    setEditShirt(profile.shirtColor);
    setEditPrefix(prefix);
  }, [profile.loftName, profile.name, profile.shirtColor, profile.specialty, prefix]);

  const openNewPigeonModal = () => {
    setEditingPigeon(null);
    setPForm({
      name: '',
      breed: profile.specialty,
      sex: 'male',
      colorDesc: '',
      status: 'جاهز للطيران',
      hatchDate: '',
      ring: '',
      fatherId: '',
      motherId: '',
      source: '',
      notes: '',
    });
    setPigeonModalOpen(true);
  };

  const openEditPigeonModal = (p: PigeonRecord) => {
    setEditingPigeon(p);
    setPForm({
      name: p.name,
      breed: p.breed,
      sex: p.sex,
      colorDesc: p.colorDesc || '',
      status: p.status,
      hatchDate: p.hatchDate || '',
      ring: p.ring || '',
      fatherId: p.fatherId || '',
      motherId: p.motherId || '',
      source: p.source || '',
      notes: p.notes || '',
    });
    setPigeonModalOpen(true);
  };

  const submitPigeon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pForm.name.trim()) return;
    if (editingPigeon) {
      onUpdatePigeon(editingPigeon.id, { ...pForm, name: pForm.name.trim() });
    } else {
      onAddPigeon({ ...pForm, name: pForm.name.trim() });
    }
    setPigeonModalOpen(false);
  };

  const submitPair = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pairForm.maleId || !pairForm.femaleId) return;
    onAddPair({
      maleId: pairForm.maleId,
      femaleId: pairForm.femaleId,
      eggDate: pairForm.eggDate,
      incubateDays: Number(pairForm.incubateDays) || 18,
      status: pairForm.status,
      chicksCount: 0,
      notes: pairForm.notes,
    });
    setPairModalOpen(false);
    setPairForm({ maleId: '', femaleId: '', eggDate: '', incubateDays: 18, status: 'نشط', notes: '' });
  };

  const submitLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.note.trim()) return;
    onAddLog({
      type: logForm.type,
      date: logForm.date || new Date().toISOString().slice(0, 10),
      pigeonCode: logForm.pigeonCode.trim(),
      note: logForm.note.trim(),
    });
    setLogForm((prev) => ({ ...prev, pigeonCode: '', note: '' }));
  };

  const saveProfileDraft = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(
      {
        ...profile,
        name: editName.trim() || 'غاوي الأمل',
        loftName: editLoft.trim() || 'غيتي',
        specialty: editSpecialty,
        shirtColor: editShirt,
      },
      editPrefix.trim().toUpperCase().slice(0, 6) || 'P'
    );
    setProfileSavedFlash(true);
    window.setTimeout(() => setProfileSavedFlash(false), 2000);
  };

  const filteredPigeons = useMemo(() => {
    const q = pigeonSearch.trim().toLowerCase();
    return pigeons.filter((p) => {
      if (breedFilter !== 'all' && p.breed !== breedFilter) return false;
      if (sexFilter !== 'all' && p.sex !== sexFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.ring || '').toLowerCase().includes(q) ||
        (p.colorDesc || '').toLowerCase().includes(q)
      );
    });
  }, [pigeons, pigeonSearch, breedFilter, sexFilter]);

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs;
    return logs.filter((l) => l.type === logFilter);
  }, [logs, logFilter]);

  const males = useMemo(() => pigeons.filter((p) => p.sex === 'male'), [pigeons]);
  const females = useMemo(() => pigeons.filter((p) => p.sex === 'female'), [pigeons]);
  const pigeonById = useMemo(() => {
    const map = new Map<string, PigeonRecord>();
    pigeons.forEach((p) => map.set(p.id, p));
    return map;
  }, [pigeons]);

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dash', label: 'الرئيسية', icon: <Home className="h-4 w-4" /> },
    { id: 'pigeons', label: 'الحمام', icon: <Bird className="h-4 w-4" /> },
    { id: 'pairs', label: 'الأزواج', icon: <HeartHandshake className="h-4 w-4" /> },
    { id: 'logs', label: 'اليوميات', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'games', label: 'الألعاب', icon: <Gamepad2 className="h-4 w-4" /> },
    { id: 'users', label: 'المستخدمون', icon: <Users className="h-4 w-4" /> },
  ];

  return (
    <div dir="rtl" className={`min-h-screen w-full transition-colors duration-200 ${pageBg}`}>
      {/* Sticky Top Header */}
      <header
        className={`sticky top-0 z-30 border-b ${
          dark ? 'border-[#2a333c] bg-[#1a2026]/95' : 'border-[#e4dfd4] bg-[#fffdf8]/95'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                dark ? 'bg-[#4fb39a]/20 text-[#4fb39a]' : 'bg-[#1f6f5c]/12 text-[#1f6f5c]'
              }`}
            >
              <Feather className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-sm font-extrabold sm:text-base">دفتر الحمام</h1>
                <span className={`hidden text-xs font-medium sm:inline ${muted}`}>
                  · {profile.loftName}
                </span>
              </div>
              <p className={`truncate text-[11px] ${muted}`}>
                {isSignedIn ? `${profile.name} · حساب متزامن` : 'وضع الضيف المحلي'}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDark}
              aria-label={dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${surface2}`}
            >
              {dark ? <Sun className="h-4 w-4 text-[#d9a558]" /> : <Moon className="h-4 w-4 text-[#1f6f5c]" />}
            </button>

            {isSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${surface2}`}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${brandBg}`}
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>دخول بحساب Google</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="أقسام دفتر الحمام"
          className="subtle-scroll mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  if (item.id !== 'games') onActiveGameChange('hub');
                }}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? dark
                      ? 'bg-[#4fb39a]/20 text-[#4fb39a]'
                      : 'bg-[#1f6f5c] text-white'
                    : `${muted} ${dark ? 'hover:bg-[#202830] hover:text-[#e9ecea]' : 'hover:bg-[#f1ede3] hover:text-[#22262b]'}`
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Guest sign-in banner (compact) */}
        {!isSignedIn && activeTab !== 'games' && (
          <div
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
              dark ? 'border-[#d9a558]/35 bg-[#d9a558]/10' : 'border-[#a9752b]/30 bg-[#a9752b]/8'
            }`}
          >
            <p className="text-xs font-semibold sm:text-sm">
              أنت تتصفح بوضع الضيف المحلي. سجّل دخولك بحساب Google لتصبح مستخدماً مسجلاً في{' '}
              <span className="font-extrabold">دفتر الحمام</span> وتظهر في لوحة اللاعبين وتحفظ تقدمك على كل الأجهزة.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>تسجيل الدخول</span>
            </button>
          </div>
        )}

        {/* ─── TAB: الرئيسية ─── */}
        {activeTab === 'dash' && (
          <div className="space-y-6">
            {/* KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'عدد الحمام', value: pigeons.length, color: brandText },
                { label: 'الأزواج النشطة', value: pairs.filter((p) => p.status !== 'مفصول').length, color: brandText },
                { label: 'اليوميات', value: logs.length, color: accentText },
                { label: 'نقاط الألعاب', value: stats.points, color: accentText },
                { label: 'نجوم الوراثة', value: `${geneticsProgress.totalStars}/30`, color: brandText },
                { label: 'مستخدمو الدفتر', value: usersDirectory.length || (isSignedIn ? 1 : 0), color: accentText },
              ].map((kpi) => (
                <div key={kpi.label} className={`rounded-2xl border p-4 ${surface}`}>
                  <p className={`text-xs font-medium ${muted}`}>{kpi.label}</p>
                  <p className={`mt-1.5 text-2xl font-extrabold tabular-nums ${kpi.color}`}>
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div className={`rounded-2xl border p-4 ${surface}`}>
              <h2 className="mb-3 text-sm font-extrabold">إجراءات سريعة</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('pigeons');
                    openNewPigeonModal();
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
                >
                  <Plus className="h-4 w-4" />
                  <span>حمامة جديدة</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('pairs');
                    setPairModalOpen(true);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${surface2}`}
                >
                  <HeartHandshake className="h-4 w-4" />
                  <span>زوج جديد</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTabChange('logs')}
                  className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${surface2}`}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>تسجيل يومية</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('games');
                    onActiveGameChange('world3d');
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                    dark
                      ? 'bg-[#d9a558] text-[#15181c] hover:bg-[#e5b56c]'
                      : 'bg-[#a9752b] text-white hover:bg-[#936524]'
                  }`}
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span>العب عالم الغواة 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTabChange('games');
                    onActiveGameChange('genetics');
                  }}
                  className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${surface2}`}
                >
                  <Dna className="h-4 w-4" />
                  <span>تحدي الوراثة</span>
                </button>
              </div>
            </div>

            {/* 3-Column Summary */}
            <div className="grid gap-4 lg:grid-cols-3">
              {/* Recent Pigeons */}
              <div className={`rounded-2xl border p-4 ${surface}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">أحدث الحمام المسجل</h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('pigeons')}
                    className={`text-xs font-bold cursor-pointer ${brandText}`}
                  >
                    عرض الكل
                  </button>
                </div>
                {pigeons.length === 0 ? (
                  <p className={`py-6 text-center text-xs ${muted}`}>لا يوجد حمام مسجل بعد.</p>
                ) : (
                  <div className="space-y-2">
                    {pigeons.slice(0, 5).map((p) => (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 ${surface2}`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">
                            <span className={`font-mono ml-1.5 ${brandText}`}>{p.code}</span>
                            {p.name}
                          </p>
                          <p className={`truncate text-[11px] ${muted}`}>
                            {p.breed} · {p.sex === 'male' ? 'ذكر' : 'أنثى'} · {p.status}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Logs */}
              <div className={`rounded-2xl border p-4 ${surface}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">آخر اليوميات</h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('logs')}
                    className={`text-xs font-bold cursor-pointer ${brandText}`}
                  >
                    عرض الكل
                  </button>
                </div>
                {logs.length === 0 ? (
                  <p className={`py-6 text-center text-xs ${muted}`}>لا توجد يوميات مسجلة بعد.</p>
                ) : (
                  <div className="space-y-2">
                    {logs.slice(0, 5).map((l) => (
                      <div key={l.id} className={`rounded-xl border px-3 py-2 ${surface2}`}>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className={`font-bold ${accentText}`}>{l.type}</span>
                          <span className={`font-mono ${muted}`}>{l.date}</span>
                        </div>
                        <p className="mt-0.5 text-xs">{l.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Top Players */}
              <div className={`rounded-2xl border p-4 ${surface}`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold">
                    <Trophy className={`h-4 w-4 ${accentText}`} />
                    <span>أبرز لاعبي الدفتر</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => onTabChange('users')}
                    className={`text-xs font-bold cursor-pointer ${brandText}`}
                  >
                    كل المستخدمين
                  </button>
                </div>
                {usersDirectory.length === 0 ? (
                  <p className={`py-6 text-center text-xs ${muted}`}>
                    {isSignedIn
                      ? 'لا توجد بيانات مستخدمين بعد.'
                      : 'سجّل دخولك لعرض قائمة اللاعبين المتصلين.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {usersDirectory.slice(0, 5).map((u, idx) => (
                      <div
                        key={u.uid}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 ${surface2}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-mono text-xs font-bold w-5 ${accentText}`}>
                            #{idx + 1}
                          </span>
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: u.shirtColor }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold">{u.displayName}</p>
                            <p className={`truncate text-[10px] ${muted}`}>{u.loftName}</p>
                          </div>
                        </div>
                        <span className={`font-mono text-xs font-extrabold tabular-nums ${brandText}`}>
                          {u.points}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB: الحمام ─── */}
        {activeTab === 'pigeons' && (
          <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surface}`}>
              <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[220px]">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${muted}`} />
                  <input
                    type="text"
                    value={pigeonSearch}
                    onChange={(e) => setPigeonSearch(e.target.value)}
                    placeholder="بحث بالاسم، الكود، الدبلة أو اللون..."
                    className={`w-full rounded-xl border py-2 pr-9 pl-3 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <select
                  value={breedFilter}
                  onChange={(e) => setBreedFilter(e.target.value as 'all' | BirdSpecialty)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${inputCls}`}
                >
                  <option value="all">كل السلالات</option>
                  {SPECIALTY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.value}
                    </option>
                  ))}
                </select>
                <select
                  value={sexFilter}
                  onChange={(e) => setSexFilter(e.target.value as 'all' | 'male' | 'female')}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${inputCls}`}
                >
                  <option value="all">الكل</option>
                  <option value="male">ذكور</option>
                  <option value="female">إناث</option>
                </select>
              </div>
              <button
                type="button"
                onClick={openNewPigeonModal}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
              >
                <Plus className="h-4 w-4" />
                <span>إضافة حمامة</span>
              </button>
            </div>

            {filteredPigeons.length === 0 ? (
              <div className={`rounded-2xl border py-12 text-center ${surface}`}>
                <p className={`text-sm font-semibold ${muted}`}>لا توجد نتائج مطابقة.</p>
              </div>
            ) : (
              <div className={`overflow-hidden rounded-2xl border ${surface}`}>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className={dark ? 'bg-[#202830] text-[#8e99a5]' : 'bg-[#f4f0e6] text-[#5e6675]'}>
                      <tr>
                        <th className="px-4 py-3 font-bold">الكود</th>
                        <th className="px-4 py-3 font-bold">الاسم</th>
                        <th className="px-4 py-3 font-bold">السلالة</th>
                        <th className="px-4 py-3 font-bold">الجنس</th>
                        <th className="px-4 py-3 font-bold">الوصف / اللون</th>
                        <th className="px-4 py-3 font-bold">الدبلة</th>
                        <th className="px-4 py-3 font-bold">الحالة</th>
                        <th className="px-4 py-3 font-bold">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className={dark ? 'divide-y divide-[#2a333c]' : 'divide-y divide-[#ebe6db]'}>
                      {filteredPigeons.map((p) => (
                        <tr key={p.id} className={dark ? 'hover:bg-[#202830]/60' : 'hover:bg-[#faf7f0]'}>
                          <td className={`px-4 py-3 font-mono font-bold ${brandText}`}>{p.code}</td>
                          <td className="px-4 py-3 font-bold">{p.name}</td>
                          <td className="px-4 py-3">{p.breed}</td>
                          <td className="px-4 py-3">{p.sex === 'male' ? 'ذكر' : 'أنثى'}</td>
                          <td className={`px-4 py-3 max-w-[200px] truncate ${muted}`}>{p.colorDesc || '—'}</td>
                          <td className="px-4 py-3 font-mono">{p.ring || '—'}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                                dark ? 'bg-[#4fb39a]/15 text-[#4fb39a]' : 'bg-[#1f6f5c]/10 text-[#1f6f5c]'
                              }`}
                            >
                              {p.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPigeonModal(p)}
                                aria-label="تعديل"
                                className={`rounded-lg border p-1.5 cursor-pointer ${surface2}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePigeon(p.id)}
                                aria-label="حذف"
                                className="rounded-lg border border-red-500/30 p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── TAB: الأزواج ─── */}
        {activeTab === 'pairs' && (
          <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surface}`}>
              <div>
                <h2 className="text-sm font-extrabold">سجل الأزواج والتفريخ</h2>
                <p className={`text-xs ${muted}`}>تابع مواعيد البيض والفقس وسجّل الزغاليل تلقائياً في الدفتر.</p>
              </div>
              <button
                type="button"
                onClick={() => setPairModalOpen(true)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
              >
                <Plus className="h-4 w-4" />
                <span>إضافة زوج</span>
              </button>
            </div>

            {pairs.length === 0 ? (
              <div className={`rounded-2xl border py-12 text-center ${surface}`}>
                <p className={`text-sm font-semibold ${muted}`}>لا توجد أزواج مسجلة حالياً.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {pairs.map((pair) => {
                  const male = pigeonById.get(pair.maleId);
                  const female = pigeonById.get(pair.femaleId);
                  const hatchInfo = formatExpectedHatch(pair.eggDate, pair.incubateDays);
                  return (
                    <div key={pair.id} className={`flex flex-col justify-between rounded-2xl border p-4 ${surface}`}>
                      <div>
                        <div className="flex items-center justify-between">
                          <span className={`font-mono text-xs font-bold ${brandText}`}>{pair.code}</span>
                          <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${surface2} border`}>
                            {pair.status}
                          </span>
                        </div>
                        <div className="mt-3 space-y-1.5 text-xs">
                          <p>
                            <span className={muted}>الذكر: </span>
                            <span className="font-bold">
                              {male ? `${male.code} · ${male.name}` : pair.maleId}
                            </span>
                          </p>
                          <p>
                            <span className={muted}>الأنثى: </span>
                            <span className="font-bold">
                              {female ? `${female.code} · ${female.name}` : pair.femaleId}
                            </span>
                          </p>
                          <p>
                            <span className={muted}>الزغاليل المسجلة: </span>
                            <span className={`font-mono font-bold tabular-nums ${accentText}`}>
                              {pair.chicksCount}
                            </span>
                          </p>
                          {hatchInfo && (
                            <p className={`flex items-center gap-1 pt-1 text-[11px] font-semibold ${accentText}`}>
                              <CalendarDays className="h-3.5 w-3.5" />
                              <span>{hatchInfo}</span>
                            </p>
                          )}
                          {pair.notes && <p className={`pt-1 text-[11px] ${muted}`}>{pair.notes}</p>}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-dashed pt-3 border-current/15">
                        <button
                          type="button"
                          onClick={() => onHatchPair(pair)}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
                        >
                          <Egg className="h-3.5 w-3.5" />
                          <span>تسجيل فقس</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePair(pair.id)}
                          aria-label="حذف الزوج"
                          className="rounded-xl border border-red-500/30 p-2 text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB: اليوميات ─── */}
        {activeTab === 'logs' && (
          <div className="space-y-4">
            <form onSubmit={submitLog} className={`grid gap-3 rounded-2xl border p-4 sm:grid-cols-12 ${surface}`}>
              <select
                value={logForm.type}
                onChange={(e) => setLogForm((p) => ({ ...p, type: e.target.value as LogType }))}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold outline-none sm:col-span-2 ${inputCls}`}
              >
                {LOG_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={logForm.date}
                onChange={(e) => setLogForm((p) => ({ ...p, date: e.target.value }))}
                className={`rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2 ${inputCls}`}
              />
              <input
                type="text"
                value={logForm.pigeonCode}
                onChange={(e) => setLogForm((p) => ({ ...p, pigeonCode: e.target.value }))}
                placeholder="كود الحمامة (اختياري)"
                className={`rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-2 ${inputCls}`}
              />
              <input
                type="text"
                value={logForm.note}
                onChange={(e) => setLogForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="اكتب ملاحظة اليوم..."
                className={`rounded-xl border px-3 py-2 text-xs outline-none sm:col-span-4 ${inputCls}`}
              />
              <button
                type="submit"
                className={`flex items-center justify-center gap-1 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer sm:col-span-2 ${brandBg}`}
              >
                <Plus className="h-4 w-4" />
                <span>إضافة</span>
              </button>
            </form>

            {/* Filter pills */}
            <div className="subtle-scroll flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setLogFilter('all')}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  logFilter === 'all' ? brandBg : `${surface2} border`
                }`}
              >
                الكل ({logs.length})
              </button>
              {LOG_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setLogFilter(t)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    logFilter === t ? brandBg : `${surface2} border`
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {filteredLogs.length === 0 ? (
              <div className={`rounded-2xl border py-12 text-center ${surface}`}>
                <p className={`text-sm font-semibold ${muted}`}>لا توجد يوميات في هذا التصنيف.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredLogs.map((l) => (
                  <div
                    key={l.id}
                    className={`flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 ${surface}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-extrabold ${accentText}`}>{l.type}</span>
                        {l.pigeonCode && (
                          <span className={`font-mono font-bold ${brandText}`}>{l.pigeonCode}</span>
                        )}
                        <span className={`font-mono text-[11px] ${muted}`}>{l.date}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed">{l.note}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(l.id)}
                      aria-label="حذف اليومية"
                      className="rounded-lg border border-red-500/25 p-1.5 text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB: الألعاب ─── */}
        {activeTab === 'games' && activeGame === 'genetics' && (
          <GeneticsGame
            progress={geneticsProgress}
            dark={dark}
            onSaveProgress={onSaveGeneticsProgress}
            onBack={() => onActiveGameChange('hub')}
          />
        )}

        {activeTab === 'games' && activeGame === 'hub' && (
          <div className="space-y-6">
            {/* Game Cards */}
            <div className="grid gap-4 md:grid-cols-2">
              {/* 3D World Card */}
              <div className={`flex flex-col justify-between rounded-2xl border p-6 ${surface}`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                        dark ? 'bg-[#d9a558]/20 text-[#d9a558]' : 'bg-[#a9752b]/12 text-[#a9752b]'
                      }`}
                    >
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>ثلاثية الأبعاد · حيّ كيلو ٤.٥</span>
                    </span>
                    <span className={`font-mono text-xs font-bold tabular-nums ${brandText}`}>
                      {stats.points} نقطة
                    </span>
                  </div>
                  <h2 className="mt-4 text-xl font-extrabold">عالم الغواة 3D — مدينة الأمل</h2>
                  <p className={`mt-2 text-xs leading-relaxed ${muted}`}>
                    تمشَّ في شوارع كيلو ٤.٥، مسجد الأمل، الملعب، طريق السويس، والسوق الشعبي. صفّر للحمام، ارمِ الكُلفة، وتبادل الطيور مع الغواة لتُضاف تلقائياً إلى دفتر الحمام الخاص بك.
                  </p>
                  <div className={`mt-4 flex flex-wrap gap-4 text-xs font-bold tabular-nums ${muted}`}>
                    <span>الكُلفة: {stats.grain}</span>
                    <span>·</span>
                    <span>التصفيرات: {stats.whistleCount}</span>
                    <span>·</span>
                    <span>المقتنيات: {stats.collectedCount}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onActiveGameChange('world3d')}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold cursor-pointer ${
                    dark
                      ? 'bg-[#d9a558] text-[#14171b] hover:bg-[#e5b56c]'
                      : 'bg-[#a9752b] text-white hover:bg-[#936524]'
                  }`}
                >
                  <Gamepad2 className="h-4 w-4" />
                  <span>دخول مدينة الأمل 3D</span>
                </button>
              </div>

              {/* Genetics Game Card */}
              <div className={`flex flex-col justify-between rounded-2xl border p-6 ${surface}`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                        dark ? 'bg-[#4fb39a]/20 text-[#4fb39a]' : 'bg-[#1f6f5c]/12 text-[#1f6f5c]'
                      }`}
                    >
                      <Dna className="h-3.5 w-3.5" />
                      <span>١٠ مراحل تعليمية</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${accentText}`}>
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {geneticsProgress.totalStars}/30
                    </span>
                  </div>
                  <h2 className="mt-4 text-xl font-extrabold">تحدي الوراثة</h2>
                  <p className={`mt-2 text-xs leading-relaxed ${muted}`}>
                    اختبر معرفتك بصفات ألوان الحمام (البني المرتبط بالجنس، النمط، التوزيع، التخفيف، وغيرها) وزوّج الطيور لتحصل على اللون المطلوب واكسب نقاطاً إضافية لحسابك.
                  </p>
                  <div className={`mt-4 flex flex-wrap gap-4 text-xs font-bold tabular-nums ${muted}`}>
                    <span>المراحل المفتوحة: {geneticsProgress.unlocked}/10</span>
                    <span>·</span>
                    <span>النجوم: {geneticsProgress.totalStars}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onActiveGameChange('genetics')}
                  className={`mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold cursor-pointer ${brandBg}`}
                >
                  <Dna className="h-4 w-4" />
                  <span>ابدأ تحدي الوراثة</span>
                </button>
              </div>
            </div>

            {/* Profile & Avatar Customization + Leaderboard */}
            <div className="grid gap-4 lg:grid-cols-12">
              <form
                onSubmit={saveProfileDraft}
                className={`space-y-4 rounded-2xl border p-5 lg:col-span-5 ${surface}`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold">ملف الغاوي في الدفتر والألعاب</h3>
                  {profileSavedFlash && (
                    <span className={`text-xs font-bold ${brandText}`}>تم الحفظ ✓</span>
                  )}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${muted}`}>اسم الغاوي</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      maxLength={40}
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${muted}`}>اسم الغية</label>
                    <input
                      type="text"
                      value={editLoft}
                      onChange={(e) => setEditLoft(e.target.value)}
                      maxLength={50}
                      className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${muted}`}>التخصص</label>
                    <select
                      value={editSpecialty}
                      onChange={(e) => setEditSpecialty(e.target.value as BirdSpecialty)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold outline-none ${inputCls}`}
                    >
                      {SPECIALTY_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.value}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={`mb-1 block text-[11px] font-bold ${muted}`}>بادئة الترقيم</label>
                    <input
                      type="text"
                      value={editPrefix}
                      onChange={(e) => setEditPrefix(e.target.value.toUpperCase())}
                      maxLength={6}
                      dir="ltr"
                      className={`w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none ${inputCls}`}
                    />
                  </div>
                </div>
                <div>
                  <label className={`mb-1.5 block text-[11px] font-bold ${muted}`}>لون القميص في عالم 3D</label>
                  <div className="flex flex-wrap gap-2">
                    {SHIRT_SWATCHES.map((s) => (
                      <button
                        key={s.hex}
                        type="button"
                        onClick={() => setEditShirt(s.hex)}
                        title={s.label}
                        className={`h-8 w-8 rounded-full border-2 transition-transform cursor-pointer ${
                          editShirt === s.hex ? 'scale-110 border-current' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                </div>
                <button
                  type="submit"
                  className={`w-full rounded-xl py-2.5 text-xs font-bold cursor-pointer ${brandBg}`}
                >
                  حفظ بيانات الغاوي
                </button>
              </form>

              {/* Players Leaderboard */}
              <div className={`rounded-2xl border p-5 lg:col-span-7 ${surface}`}>
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className={`h-4 w-4 ${accentText}`} />
                    <h3 className="text-sm font-extrabold">لوحة لاعبي دفتر الحمام</h3>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshUsers}
                    disabled={!isSignedIn || usersLoading}
                    className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${surface2}`}
                  >
                    <RefreshCw className={`h-3 w-3 ${usersLoading ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                </div>

                {!isSignedIn ? (
                  <div className={`rounded-xl border border-dashed p-6 text-center ${surface2}`}>
                    <p className={`text-xs font-semibold ${muted}`}>
                      كل لاعب يُسجّل كمستخدم فعلي في دفتر الحمام. سجّل دخولك بحساب Google لتظهر هنا وتتحدى باقي الغواة.
                    </p>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className={`mt-3 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${brandBg}`}
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>دخول بحساب Google</span>
                    </button>
                  </div>
                ) : usersDirectory.length === 0 ? (
                  <p className={`py-8 text-center text-xs ${muted}`}>لا يوجد لاعبون مسجلون بعد.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className={muted}>
                        <tr className="border-b border-current/10">
                          <th className="py-2 font-bold">#</th>
                          <th className="py-2 font-bold">الغاوي</th>
                          <th className="py-2 font-bold">الغية</th>
                          <th className="py-2 font-bold">الحمام</th>
                          <th className="py-2 font-bold">الوراثة</th>
                          <th className="py-2 font-bold">النقاط</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-current/8">
                        {usersDirectory.slice(0, 10).map((u, i) => {
                          const isMe = u.uid === currentUserId;
                          return (
                            <tr
                              key={u.uid}
                              className={isMe ? (dark ? 'bg-[#4fb39a]/10' : 'bg-[#1f6f5c]/6') : ''}
                            >
                              <td className={`py-2.5 font-mono font-bold ${accentText}`}>{i + 1}</td>
                              <td className="py-2.5 font-bold">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: u.shirtColor }}
                                  />
                                  <span>{u.displayName}</span>
                                  {isMe && <span className={`text-[10px] ${brandText}`}>(أنت)</span>}
                                </div>
                              </td>
                              <td className={`py-2.5 ${muted}`}>{u.loftName}</td>
                              <td className="py-2.5 font-mono tabular-nums">{u.pigeonsCount}</td>
                              <td className="py-2.5 font-mono tabular-nums">{u.geneticsStars}/30</td>
                              <td className={`py-2.5 font-mono font-extrabold tabular-nums ${brandText}`}>
                                {u.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ─── TAB: المستخدمون ─── */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${surface}`}>
              <div>
                <h2 className="text-sm font-extrabold">مستخدمو دفتر الحمام واللاعبون</h2>
                <p className={`text-xs ${muted}`}>
                  كل غاوٍ يلعب في قسم الألعاب يكون مسجلاً هنا كمستخدم في دفتر الحمام (لا يتم عرض أي بيانات شخصية أو بريد إلكتروني).
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshUsers}
                disabled={!isSignedIn || usersLoading}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-50 ${surface2}`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${usersLoading ? 'animate-spin' : ''}`} />
                <span>تحديث القائمة</span>
              </button>
            </div>

            {!isSignedIn ? (
              <div className={`rounded-2xl border p-10 text-center ${surface}`}>
                <Users className={`mx-auto h-10 w-10 ${muted}`} />
                <p className="mt-3 text-sm font-bold">سجّل دخولك لاستعراض دليل المستخدمين</p>
                <p className={`mt-1 text-xs ${muted}`}>
                  عند الدخول بحساب Google يتم تسجيلك تلقائياً كمستخدم في دفتر الحمام ولاعب في قسم الألعاب.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className={`mt-4 inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold cursor-pointer ${brandBg}`}
                >
                  <LogIn className="h-4 w-4" />
                  <span>دخول بحساب Google</span>
                </button>
              </div>
            ) : usersDirectory.length === 0 ? (
              <div className={`rounded-2xl border py-12 text-center ${surface}`}>
                <p className={`text-sm font-semibold ${muted}`}>لا يوجد مستخدمون مسجلون حالياً.</p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {usersDirectory.map((u) => {
                  const isMe = u.uid === currentUserId;
                  return (
                    <div
                      key={u.uid}
                      className={`rounded-2xl border p-4 ${surface} ${
                        isMe ? (dark ? 'ring-1 ring-[#4fb39a]' : 'ring-1 ring-[#1f6f5c]') : ''
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white"
                          style={{ backgroundColor: u.shirtColor }}
                        >
                          {u.displayName.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold">
                            {u.displayName}{' '}
                            {isMe && <span className={`text-[11px] ${brandText}`}>(أنت)</span>}
                          </p>
                          <p className={`truncate text-xs ${muted}`}>
                            {u.loftName} · {u.specialty}
                          </p>
                        </div>
                      </div>
                      <div className={`mt-4 grid grid-cols-3 gap-2 rounded-xl border p-2.5 text-center text-xs ${surface2}`}>
                        <div>
                          <p className={`text-[10px] ${muted}`}>الحمام</p>
                          <p className="font-mono font-bold tabular-nums">{u.pigeonsCount}</p>
                        </div>
                        <div>
                          <p className={`text-[10px] ${muted}`}>الوراثة</p>
                          <p className="font-mono font-bold tabular-nums">{u.geneticsStars}/30</p>
                        </div>
                        <div>
                          <p className={`text-[10px] ${muted}`}>النقاط</p>
                          <p className={`font-mono font-extrabold tabular-nums ${brandText}`}>{u.points}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Pigeon Add/Edit Modal */}
      {pigeonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={submitPigeon}
            className={`w-full max-w-lg rounded-2xl border p-5 shadow-2xl ${surface}`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {editingPigeon ? `تعديل ${editingPigeon.code}` : 'إضافة حمامة جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setPigeonModalOpen(false)}
                className="rounded-lg p-1 hover:bg-current/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الاسم *</label>
                <input
                  required
                  type="text"
                  value={pForm.name}
                  onChange={(e) => setPForm((p) => ({ ...p, name: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>السلالة</label>
                <select
                  value={pForm.breed}
                  onChange={(e) => setPForm((p) => ({ ...p, breed: e.target.value as BirdSpecialty }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  {SPECIALTY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.value}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الجنس</label>
                <select
                  value={pForm.sex}
                  onChange={(e) => setPForm((p) => ({ ...p, sex: e.target.value as 'male' | 'female' }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  <option value="male">ذكر</option>
                  <option value="female">أنثى</option>
                </select>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الحالة</label>
                <select
                  value={pForm.status}
                  onChange={(e) => setPForm((p) => ({ ...p, status: e.target.value as PigeonStatus }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  {PIGEON_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>وصف اللون والعلامات</label>
                <input
                  type="text"
                  value={pForm.colorDesc}
                  onChange={(e) => setPForm((p) => ({ ...p, colorDesc: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>رقم الدبلة</label>
                <input
                  type="text"
                  value={pForm.ring}
                  onChange={(e) => setPForm((p) => ({ ...p, ring: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>تاريخ الفقس</label>
                <input
                  type="date"
                  value={pForm.hatchDate}
                  onChange={(e) => setPForm((p) => ({ ...p, hatchDate: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الأب (اختياري)</label>
                <select
                  value={pForm.fatherId}
                  onChange={(e) => setPForm((p) => ({ ...p, fatherId: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  <option value="">غير محدد</option>
                  {males.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} · {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الأم (اختياري)</label>
                <select
                  value={pForm.motherId}
                  onChange={(e) => setPForm((p) => ({ ...p, motherId: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  <option value="">غير محدد</option>
                  {females.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} · {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>المصدر</label>
                <input
                  type="text"
                  value={pForm.source}
                  onChange={(e) => setPForm((p) => ({ ...p, source: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>ملاحظات</label>
                <textarea
                  rows={2}
                  value={pForm.notes}
                  onChange={(e) => setPForm((p) => ({ ...p, notes: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPigeonModalOpen(false)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${surface2}`}
              >
                إلغاء
              </button>
              <button type="submit" className={`rounded-xl px-5 py-2 text-xs font-bold cursor-pointer ${brandBg}`}>
                حفظ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pair Add Modal */}
      {pairModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={submitPair}
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${surface}`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold">إضافة زوج جديد</h3>
              <button
                type="button"
                onClick={() => setPairModalOpen(false)}
                className="rounded-lg p-1 hover:bg-current/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الذكر *</label>
                <select
                  required
                  value={pairForm.maleId}
                  onChange={(e) => setPairForm((p) => ({ ...p, maleId: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  <option value="">اختر ذكراً</option>
                  {males.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} · {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الأنثى *</label>
                <select
                  required
                  value={pairForm.femaleId}
                  onChange={(e) => setPairForm((p) => ({ ...p, femaleId: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  <option value="">اختر أنثى</option>
                  {females.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.code} · {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={`mb-1 block text-[11px] font-bold ${muted}`}>تاريخ البيض</label>
                  <input
                    type="date"
                    value={pairForm.eggDate}
                    onChange={(e) => setPairForm((p) => ({ ...p, eggDate: e.target.value }))}
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block text-[11px] font-bold ${muted}`}>مدة الرقاد (يوم)</label>
                  <input
                    type="number"
                    min={14}
                    max={24}
                    value={pairForm.incubateDays}
                    onChange={(e) =>
                      setPairForm((p) => ({ ...p, incubateDays: Number(e.target.value) || 18 }))
                    }
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                </div>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>الحالة</label>
                <select
                  value={pairForm.status}
                  onChange={(e) => setPairForm((p) => ({ ...p, status: e.target.value as PairStatus }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                >
                  {PAIR_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`mb-1 block text-[11px] font-bold ${muted}`}>ملاحظات</label>
                <input
                  type="text"
                  value={pairForm.notes}
                  onChange={(e) => setPairForm((p) => ({ ...p, notes: e.target.value }))}
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPairModalOpen(false)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold cursor-pointer ${surface2}`}
              >
                إلغاء
              </button>
              <button type="submit" className={`rounded-xl px-5 py-2 text-xs font-bold cursor-pointer ${brandBg}`}>
                حفظ الزوج
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
