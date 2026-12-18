import React, { useMemo, useState } from 'react';
import { ArrowRight, Dna, Egg, Lock, RotateCcw, Star } from 'lucide-react';
import {
  GENETICS_LEVELS,
  LOCI,
  buildGeneticsLevel,
  computeCross,
  phenotype,
  sampleOffspring,
} from '../lib/genetics';
import type { GeneticsProgress } from '../types/logbook';

interface GeneticsGameProps {
  progress: GeneticsProgress;
  dark: boolean;
  onSaveProgress: (next: GeneticsProgress, rewardPoints?: number, levelWon?: number) => void;
  onBack: () => void;
}

export const GeneticsGame: React.FC<GeneticsGameProps> = ({
  progress,
  dark,
  onSaveProgress,
  onBack,
}) => {
  const [currentLevel, setCurrentLevel] = useState<number>(progress.unlocked || 1);
  const [selectedMale, setSelectedMale] = useState<string>('');
  const [selectedFemale, setSelectedFemale] = useState<string>('');
  const [eggsLeft, setEggsLeft] = useState<number>(3);
  const [hatched, setHatched] = useState<{ label: string; color: string }[]>([]);
  const [result, setResult] = useState<{
    label: string;
    color: string;
    matched: boolean;
    stars: number;
  } | null>(null);
  const [won, setWon] = useState(false);
  const [lost, setLost] = useState(false);

  const levelData = useMemo(() => buildGeneticsLevel(currentLevel), [currentLevel]);

  const selectLevel = (n: number) => {
    setCurrentLevel(n);
    setSelectedMale('');
    setSelectedFemale('');
    setEggsLeft(3);
    setHatched([]);
    setResult(null);
    setWon(false);
    setLost(false);
  };

  const pairDist = useMemo(() => {
    if (!levelData || !selectedMale || !selectedFemale) return [];
    const m = levelData.males.find((x) => x.id === selectedMale);
    const f = levelData.females.find((x) => x.id === selectedFemale);
    if (!m || !f) return [];
    return computeCross(m.geno, f.geno);
  }, [levelData, selectedMale, selectedFemale]);

  const targetProb = useMemo(() => {
    if (!levelData || pairDist.length === 0) return 0;
    return (
      pairDist.find(
        (d) => d.label === levelData.target.label && d.color === levelData.target.color
      )?.p ?? 0
    );
  }, [levelData, pairDist]);

  const handleHatch = () => {
    if (!levelData || !selectedMale || !selectedFemale || won || lost || eggsLeft <= 0) return;
    const m = levelData.males.find((x) => x.id === selectedMale);
    const f = levelData.females.find((x) => x.id === selectedFemale);
    if (!m || !f) return;

    const sex = Math.random() < 0.5 ? 'male' : 'female';
    const offspringGeno = sampleOffspring(m.geno, f.geno, sex);
    const ph = phenotype(offspringGeno);
    const nextEggs = eggsLeft - 1;
    const matched = ph.label === levelData.target.label && ph.color === levelData.target.color;

    setHatched((prev) => [...prev, ph]);
    setEggsLeft(nextEggs);

    if (matched) {
      const earnedStars = Math.max(1, eggsLeft); // 3 eggs left before hatch = 3 stars
      setWon(true);
      setResult({ label: ph.label, color: ph.color, matched: true, stars: earnedStars });

      const prevBest = Number(progress.stars[String(currentLevel)] || 0);
      const nextStars = {
        ...progress.stars,
        [String(currentLevel)]: Math.max(prevBest, earnedStars),
      };
      const totalStars = Object.values(nextStars).reduce((a, b) => a + (Number(b) || 0), 0);
      const nextUnlocked = Math.min(
        GENETICS_LEVELS,
        Math.max(progress.unlocked, currentLevel + 1)
      );
      onSaveProgress(
        { unlocked: nextUnlocked, totalStars, stars: nextStars },
        earnedStars * 15,
        currentLevel
      );
    } else if (nextEggs <= 0) {
      setLost(true);
      setResult({ label: ph.label, color: ph.color, matched: false, stars: 0 });
    } else {
      setResult({ label: ph.label, color: ph.color, matched: false, stars: 0 });
    }
  };

  if (!levelData) return null;

  const cardBg = dark ? 'bg-[#1a2026] border-[#2a333c]' : 'bg-[#fffdf8] border-[#e4dfd4]';
  const softBg = dark ? 'bg-[#202830] border-[#2a333c]' : 'bg-[#f9f6ef] border-[#e4dfd4]';
  const mutedText = dark ? 'text-[#8e99a5]' : 'text-[#7b8494]';

  return (
    <div className="space-y-4">
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${cardBg}`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${softBg}`}
          >
            <ArrowRight className="h-4 w-4" />
            <span>قسم الألعاب</span>
          </button>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#1f6f5c] dark:text-[#4fb39a]">
              <Dna className="h-5 w-5" />
              <span>تحدي الوراثة</span>
            </h2>
            <p className={`text-xs ${mutedText}`}>
              وصّل لون الزغلول المطلوب بالتزاوج الصح — ٣ بيضات في كل مستوى
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-lg border border-[#a9752b]/30 bg-[#f8eeda] px-3 py-1.5 text-sm font-extrabold text-[#a9752b] tabular-nums dark:bg-[#332716] dark:text-[#d9a558]">
          <Star className="h-4 w-4 fill-current" />
          <span>
            {progress.totalStars} / {GENETICS_LEVELS * 3}
          </span>
        </div>
      </div>

      {/* Levels Bar */}
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
        {Array.from({ length: GENETICS_LEVELS }, (_, i) => i + 1).map((n) => {
          const locked = n > progress.unlocked;
          const stars = Number(progress.stars[String(n)] || 0);
          const active = n === currentLevel;
          return (
            <button
              key={n}
              type="button"
              disabled={locked}
              onClick={() => selectLevel(n)}
              className={`flex flex-col items-center justify-center rounded-xl border py-2 text-xs font-extrabold transition-colors ${
                locked
                  ? `${softBg} cursor-not-allowed opacity-50`
                  : active
                  ? 'border-[#1f6f5c] bg-[#1f6f5c] text-white cursor-pointer'
                  : `${cardBg} hover:border-[#1f6f5c] cursor-pointer`
              }`}
            >
              {locked ? <Lock className="h-3.5 w-3.5" /> : <span className="tabular-nums">{n}</span>}
              {stars > 0 && (
                <span className={`mt-0.5 text-[9px] ${active ? 'text-[#ffd985]' : 'text-[#a9752b]'}`}>
                  {'★'.repeat(stars)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Target Goal */}
      <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${cardBg}`}>
        <div className="flex items-center gap-3">
          <div
            className="h-12 w-12 shrink-0 rounded-xl border border-black/15 shadow-inner"
            style={{ backgroundColor: levelData.target.color }}
          />
          <div>
            <p className={`text-[11px] font-semibold ${mutedText}`}>اللون المطلوب (المستوى {currentLevel})</p>
            <h3 className="text-base font-extrabold">{levelData.target.label}</h3>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm font-bold tabular-nums">
          <Egg className="h-4 w-4 text-[#a9752b]" />
          <span>البيض المتبقي: {eggsLeft}</span>
        </div>
      </div>

      {/* Parents Selection */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h4 className="mb-3 text-sm font-extrabold text-[#2563a8] dark:text-[#7fb4ef]">اختر الذكر (ZZ)</h4>
          <div className="space-y-2">
            {levelData.males.map((b) => {
              const ph = phenotype(b.geno);
              const genes = LOCI.map((l) => `${l.key}:${(b.geno[l.key] || []).join('/')}`).join(' · ');
              const selected = selectedMale === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={won || lost}
                  onClick={() => setSelectedMale(b.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-right transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#2563a8] bg-[#e7eef9] dark:bg-[#172a41]'
                      : `${softBg} hover:border-[#2563a8]/60`
                  }`}
                >
                  <span
                    className="h-8 w-8 shrink-0 rounded-lg border border-black/15"
                    style={{ backgroundColor: ph.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold">{ph.label}</div>
                    <div className={`truncate font-mono text-[10px] ${mutedText}`} dir="ltr">
                      {genes}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h4 className="mb-3 text-sm font-extrabold text-[#ab4468] dark:text-[#eb9bb7]">اختر الأنثى (ZW)</h4>
          <div className="space-y-2">
            {levelData.females.map((b) => {
              const ph = phenotype(b.geno);
              const genes = LOCI.map((l) => `${l.key}:${(b.geno[l.key] || []).join('/')}`).join(' · ');
              const selected = selectedFemale === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={won || lost}
                  onClick={() => setSelectedFemale(b.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-right transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#ab4468] bg-[#fae9ef] dark:bg-[#361e28]'
                      : `${softBg} hover:border-[#ab4468]/60`
                  }`}
                >
                  <span
                    className="h-8 w-8 shrink-0 rounded-lg border border-black/15"
                    style={{ backgroundColor: ph.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-extrabold">{ph.label}</div>
                    <div className={`truncate font-mono text-[10px] ${mutedText}`} dir="ltr">
                      {genes}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Probabilities & Hatch */}
      <div className={`rounded-2xl border p-4 ${cardBg}`}>
        {pairDist.length === 0 ? (
          <p className={`text-sm ${mutedText}`}>اختر ذكر وأنثى من فوق عشان تشوف احتمالات ألوان الزغاليل قبل الفقس.</p>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {pairDist.slice(0, 6).map((d) => {
                const isTarget =
                  d.label === levelData.target.label && d.color === levelData.target.color;
                return (
                  <div
                    key={`${d.label}-${d.color}`}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                      isTarget
                        ? 'border-[#1f6f5c] bg-[#e2f1eb] font-bold text-[#0c4a3c] dark:bg-[#14312a] dark:text-[#d6f4eb]'
                        : softBg
                    }`}
                  >
                    <span
                      className="h-5 w-5 shrink-0 rounded-md border border-black/15"
                      style={{ backgroundColor: d.color }}
                    />
                    <span className="min-w-0 flex-1 truncate">{d.label}</span>
                    <span className="font-mono font-bold tabular-nums">{(d.p * 100).toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={won || lost || eggsLeft <= 0}
                onClick={handleHatch}
                className="flex items-center gap-2 rounded-xl bg-[#1f6f5c] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#185949] disabled:opacity-50 cursor-pointer"
              >
                <Egg className="h-4 w-4" />
                <span>فقس بيضة ({eggsLeft} متبقية)</span>
              </button>
              <span className={`text-xs ${mutedText} tabular-nums`}>
                احتمال الهدف مع الزوج ده: <strong className="text-[#1f6f5c] dark:text-[#4fb39a]">{(targetProb * 100).toFixed(1)}%</strong>
              </span>
            </div>
          </div>
        )}

        {/* Result Banner */}
        {result && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
              result.matched
                ? 'border-[#2f7d4f] bg-[#e7f3ea] text-[#1f5936] dark:bg-[#17301f] dark:text-[#9ae0b4]'
                : 'border-[#b23b3b]/40 bg-[#fbeaea] text-[#8a2828] dark:bg-[#3a1c1c] dark:text-[#f5aaaa]'
            }`}
          >
            <div className="flex items-center gap-3">
              <span
                className="h-10 w-10 shrink-0 rounded-lg border border-black/15"
                style={{ backgroundColor: result.color }}
              />
              <div>
                <div className="text-sm font-extrabold">
                  {result.matched ? 'مبروك! طلع الزغلول المطلوب' : `الزغلول طلع: ${result.label}`}
                </div>
                <div className="text-xs">
                  {result.matched
                    ? `حصلت على ${'★'.repeat(result.stars)} و+${result.stars * 15} نقطة في دفتر الحمام`
                    : lost
                    ? 'خلص البيض — جرّب المستوى تاني'
                    : 'جرّب زوج تاني بالبيضة الجاية'}
                </div>
              </div>
            </div>
            {won ? (
              currentLevel >= GENETICS_LEVELS ? (
                <button
                  type="button"
                  onClick={() => selectLevel(1)}
                  className="rounded-lg bg-[#1f6f5c] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  العب من الأول
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => selectLevel(currentLevel + 1)}
                  className="rounded-lg bg-[#1f6f5c] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  المستوى الجاي
                </button>
              )
            ) : lost ? (
              <button
                type="button"
                onClick={() => selectLevel(currentLevel)}
                className="flex items-center gap-1 rounded-lg bg-[#b23b3b] px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            ) : null}
          </div>
        )}

        {hatched.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {hatched.map((h, i) => (
              <span
                key={i}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${softBg}`}
              >
                <span className="h-3 w-3 rounded border border-black/15" style={{ backgroundColor: h.color }} />
                <span>{h.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
