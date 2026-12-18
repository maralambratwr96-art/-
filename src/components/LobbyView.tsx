import React, { useState } from 'react';
import { ArrowRight, Feather, MapPin, Plus, Trash2, Users } from 'lucide-react';
import {
  BirdSpecialty,
  FANCIER_NPCS,
  LoftBird,
  PlayerProfile,
  PlayerStats,
  SHIRT_SWATCHES,
  SPECIALTY_OPTIONS,
} from '../data/worldData';

interface LobbyViewProps {
  profile: PlayerProfile;
  stats: PlayerStats;
  birds: LoftBird[];
  onSaveProfile: (next: PlayerProfile) => void;
  onAddBird: (bird: Omit<LoftBird, 'id'>) => void;
  onRemoveBird: (id: string) => void;
  onEnterWorld: (teleportTo?: { x: number; z: number }) => void;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  profile,
  stats,
  birds,
  onSaveProfile,
  onAddBird,
  onRemoveBird,
  onEnterWorld,
}) => {
  const [name, setName] = useState(profile.name);
  const [loftName, setLoftName] = useState(profile.loftName);
  const [specialty, setSpecialty] = useState<BirdSpecialty>(profile.specialty);
  const [shirtColor, setShirtColor] = useState(profile.shirtColor);

  const [newBirdName, setNewBirdName] = useState('');
  const [newBirdBreed, setNewBirdBreed] = useState<BirdSpecialty>(profile.specialty);
  const [newBirdColor, setNewBirdColor] = useState('');

  const handleSaveAndEnter = () => {
    onSaveProfile({
      ...profile,
      name: name.trim() || 'غاوي الأمل',
      loftName: loftName.trim() || 'غية النيل',
      specialty,
      shirtColor,
      pairsCount: Math.max(birds.length, profile.pairsCount),
    });
    onEnterWorld();
  };

  const handleAddBirdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBirdName.trim()) return;
    onAddBird({
      name: newBirdName.trim(),
      breed: newBirdBreed,
      colorDesc: newBirdColor.trim() || 'لون مميز',
      status: 'جاهز للطيران',
    });
    setNewBirdName('');
    setNewBirdColor('');
  };

  const rankTitle =
    stats.points >= 350
      ? 'كبير غواة'
      : stats.points >= 200
      ? 'غاوي محترف'
      : 'غاوي نشيط';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#0e1218] text-[#f3efe6]">
      {/* Single-row top bar */}
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-6 border-b border-[#f3efe6]/10 bg-[#0e1218]/95 px-5 sm:px-8">
        <span className="text-lg font-extrabold tracking-tight text-[#f3efe6] whitespace-nowrap shrink-0">
          عالم الغواة
        </span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleSaveAndEnter}
            className="flex items-center gap-2 rounded-xl bg-[#d97736] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#e58442] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>العودة للساحة ثلاثية الأبعاد</span>
            <ArrowRight className="h-4 w-4 rotate-180" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        {/* Hero strip */}
        <section className="mb-8 border-b border-[#f3efe6]/10 pb-8">
          <p className="mb-2 text-xs font-semibold text-[#e9a967]">
            مدينة الأمل (كيلو ٤.٥) · مدينة نصر، القاهرة · الرتبة: {rankTitle}
          </p>
          <h1 className="max-w-2xl text-3xl font-extrabold leading-tight text-[#f3efe6] sm:text-4xl">
            ملف الغاوي وسجل الغية
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#bfb7a8] sm:text-base">
            عدّل بيانات شخصيتك، ونظّم طيور غيتك، واستبدل نقاطك بسلالات مميزة من غواة مدينة الأمل.
          </p>

          {/* 4-column progress summary strip */}
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#f3efe6]/10 bg-[#141a24] p-4">
              <div className="text-xs text-[#a79f90]">نقاط الغواية</div>
              <div className="mt-1 text-2xl font-extrabold text-[#e9c46a] tabular-nums">
                {stats.points}
              </div>
            </div>
            <div className="rounded-xl border border-[#f3efe6]/10 bg-[#141a24] p-4">
              <div className="text-xs text-[#a79f90]">رصيد الكُلفة</div>
              <div className="mt-1 text-2xl font-extrabold text-[#66cfc2] tabular-nums">
                {stats.grain}
              </div>
            </div>
            <div className="rounded-xl border border-[#f3efe6]/10 bg-[#141a24] p-4">
              <div className="text-xs text-[#a79f90]">تحيات الساحة</div>
              <div className="mt-1 text-2xl font-extrabold text-[#f3efe6] tabular-nums">
                {stats.greetedNpcIds.length} / {FANCIER_NPCS.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#f3efe6]/10 bg-[#141a24] p-4">
              <div className="text-xs text-[#a79f90]">مرات الإطعام</div>
              <div className="mt-1 text-2xl font-extrabold text-[#f3efe6] tabular-nums">
                {stats.fedCount}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Player profile customization */}
          <section className="flex flex-col gap-5 rounded-2xl border border-[#f3efe6]/12 bg-[#141a24] p-6 lg:col-span-5">
            <h2 className="text-lg font-bold text-[#f3efe6]">بيانات شخصيتك في الساحة</h2>

            <div>
              <label htmlFor="player-name" className="mb-1.5 block text-xs font-semibold text-[#c5bdb0]">
                اسم الغاوي
              </label>
              <input
                id="player-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={28}
                className="w-full rounded-xl border border-[#f3efe6]/15 bg-[#0f141c] px-3.5 py-2.5 text-sm text-[#f3efe6] outline-none focus:border-[#d97736]"
              />
            </div>

            <div>
              <label htmlFor="loft-name" className="mb-1.5 block text-xs font-semibold text-[#c5bdb0]">
                اسم الغية
              </label>
              <input
                id="loft-name"
                type="text"
                value={loftName}
                onChange={(e) => setLoftName(e.target.value)}
                maxLength={32}
                className="w-full rounded-xl border border-[#f3efe6]/15 bg-[#0f141c] px-3.5 py-2.5 text-sm text-[#f3efe6] outline-none focus:border-[#d97736]"
              />
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#c5bdb0]">التخصص المفضل</span>
              <div className="grid grid-cols-3 gap-2">
                {SPECIALTY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSpecialty(opt.value)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                      specialty === opt.value
                        ? 'border-[#d97736] bg-[#d97736]/20 text-white'
                        : 'border-[#f3efe6]/12 bg-[#0f141c] text-[#c5bdb0] hover:border-[#f3efe6]/30'
                    }`}
                  >
                    {opt.value}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-2 block text-xs font-semibold text-[#c5bdb0]">لون ملابس شخصيتك</span>
              <div className="flex flex-wrap gap-2.5">
                {SHIRT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    aria-label={sw.label}
                    onClick={() => setShirtColor(sw.hex)}
                    className={`h-9 w-9 rounded-lg border-2 transition-transform cursor-pointer ${
                      shirtColor === sw.hex
                        ? 'scale-105 border-white'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveAndEnter}
              className="mt-2 w-full rounded-xl bg-[#2a9d8f] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#32b1a2] cursor-pointer"
            >
              حفظ ودخول الساحة
            </button>
          </section>

          {/* Loft Bird Registry */}
          <section className="flex flex-col gap-5 rounded-2xl border border-[#f3efe6]/12 bg-[#141a24] p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Feather className="h-5 w-5 text-[#e9a967]" />
                <h2 className="text-lg font-bold text-[#f3efe6]">سجل حمام {loftName || 'الغية'}</h2>
              </div>
              <span className="text-xs text-[#a79f90] tabular-nums">{birds.length} طائر مسجل</span>
            </div>

            <form onSubmit={handleAddBirdSubmit} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
              <input
                type="text"
                placeholder="اسم الطائر (مثلاً: النمر)"
                value={newBirdName}
                onChange={(e) => setNewBirdName(e.target.value)}
                className="rounded-lg border border-[#f3efe6]/12 bg-[#0f141c] px-3 py-2 text-xs text-[#f3efe6] outline-none focus:border-[#d97736] sm:col-span-4"
              />
              <select
                value={newBirdBreed}
                onChange={(e) => setNewBirdBreed(e.target.value as BirdSpecialty)}
                className="rounded-lg border border-[#f3efe6]/12 bg-[#0f141c] px-2.5 py-2 text-xs text-[#f3efe6] outline-none focus:border-[#d97736] sm:col-span-3"
              >
                {SPECIALTY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.value}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="اللون والمواصفات"
                value={newBirdColor}
                onChange={(e) => setNewBirdColor(e.target.value)}
                className="rounded-lg border border-[#f3efe6]/12 bg-[#0f141c] px-3 py-2 text-xs text-[#f3efe6] outline-none focus:border-[#d97736] sm:col-span-3"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-lg bg-[#d97736] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#e58442] sm:col-span-2 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة</span>
              </button>
            </form>

            <div className="divide-y divide-[#f3efe6]/8 border-t border-[#f3efe6]/10">
              {birds.map((bird) => (
                <div key={bird.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-bold text-[#f3efe6]">
                      <span>{bird.name}</span>
                      <span className="text-xs font-normal text-[#e9a967]">{bird.breed}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#a79f90]">
                      {bird.colorDesc} · {bird.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`حذف ${bird.name}`}
                    onClick={() => onRemoveBird(bird.id)}
                    className="rounded-lg p-2 text-[#9b9385] transition-colors hover:bg-[#e63946]/15 hover:text-[#ff6b77] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {birds.length === 0 && (
                <p className="py-6 text-center text-xs text-[#9b9385]">
                  لا توجد طيور مسجلة حالياً — أضف أول طائر في غيتك.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Directory of fanciers currently in Madinat Al-Amal */}
        <section className="mt-10">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-5 w-5 text-[#2a9d8f]" />
            <h2 className="text-lg font-bold text-[#f3efe6]">الغواة المتواجدون في مدينة الأمل</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FANCIER_NPCS.map((npc) => (
              <div
                key={npc.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#f3efe6]/12 bg-[#141a24] p-5"
              >
                <div>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold text-white"
                      style={{ backgroundColor: npc.shirtColor }}
                    >
                      {npc.shortLabel.slice(0, 1)}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#f3efe6]">{npc.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#a79f90]">
                        <MapPin className="h-3 w-3 text-[#e9a967]" />
                        <span>{npc.landmark}</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[#c5bdb0]">{npc.bio}</p>
                </div>

                <div className="flex items-center justify-between border-t border-[#f3efe6]/10 pt-3">
                  <span className="text-xs text-[#a79f90] tabular-nums">
                    {npc.pairsCount} جوز · خبرة {npc.experienceYears} سنة
                  </span>
                  <button
                    type="button"
                    onClick={() => onEnterWorld({ x: npc.position.x + 3.2, z: npc.position.z + 3.2 })}
                    className="rounded-lg border border-[#2a9d8f]/45 bg-[#2a9d8f]/15 px-3 py-1.5 text-xs font-bold text-[#66cfc2] transition-colors hover:bg-[#2a9d8f] hover:text-white cursor-pointer"
                  >
                    انتقل عنده
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
