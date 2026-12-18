import React, { useState } from 'react';
import { Award, RotateCcw, Shield, Star, Swords, Trophy, X } from 'lucide-react';
import { MEDAL_DEFINITIONS, PATH_DEFINITIONS } from '../data/kingdomEngine';
import type { BattleReport } from '../types/kingdom';
import { BattleArena3D } from './BattleArena3D';
import { HeroPigeon3D } from './HeroPigeon3D';

interface BattleReportModalProps {
  report: BattleReport;
  onClose: () => void;
  onRematch: (rivalId: string) => void;
  onGoUpgrade: () => void;
}

function formatReportDate(ms: number): string {
  try {
    return new Date(ms).toLocaleString('ar-EG', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'الآن';
  }
}

export const BattleReportModal: React.FC<BattleReportModalProps> = ({
  report,
  onClose,
  onRematch,
  onGoUpgrade,
}) => {
  const [sideTab, setSideTab] = useState<'attacker' | 'defender'>('attacker');
  const mvpUnit = report.attackerUnits.find((u) => u.isMvp) || report.attackerUnits[0];
  const shownUnits = sideTab === 'attacker' ? report.attackerUnits : report.defenderUnits;
  const maxTotal = Math.max(1, report.attackerPower + report.defenderPower);
  const atkBarPct = Math.round((report.attackerPower / maxTotal) * 100);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#2f3944] bg-[#12171d] text-[#f3efe6] shadow-2xl">
        {/* Dramatic Conquerors-Style 3D Arena Banner */}
        <div className="relative h-44 sm:h-52 shrink-0 overflow-hidden bg-[#1a222b]">
          <BattleArena3D
            attackers={report.attackerUnits.map((u) => ({
              id: u.id,
              path: u.path,
              stars: u.stars,
              colorHex: '#4fb39a',
            }))}
            defenders={report.defenderUnits.map((u) => ({
              id: u.id,
              path: u.path,
              stars: u.stars,
              colorHex: '#e05a47',
            }))}
            activeRound={0}
            attackerHpPct={report.victory ? 85 : 20}
            defenderHpPct={report.victory ? 20 : 85}
            victoryMode={report.victory}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12171d] via-[#12171d]/30 to-transparent" />

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التقرير"
            className="absolute left-3 top-3 rounded-lg bg-black/55 p-2 text-[#e6dfd1] transition-colors hover:bg-black/80 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute inset-x-5 bottom-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#d9a558]">
                تقرير معركة رسمي · {formatReportDate(report.createdAtMs)}
              </p>
              <h2
                className={`mt-0.5 text-2xl sm:text-3xl font-extrabold tracking-tight ${
                  report.victory ? 'text-[#4fb39a]' : 'text-[#e05a47]'
                }`}
              >
                {report.victory ? 'انتصار حاسم!' : 'انسحاب تكتيكي'}
              </h2>
              <p className="mt-0.5 text-xs text-[#d6cec0]">
                ضد {report.rivalName} ({report.rivalLeader}) · {report.synergyLabel}
              </p>
            </div>

            {report.winStreakAfter >= 2 && (
              <div className="text-left">
                <p className="text-[11px] text-[#c5bdb0]">سلسلة الانتصارات</p>
                <p className="font-mono text-xl font-extrabold text-[#fbbf24] tabular-nums">
                  {report.winStreakAfter}× متتالية
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="subtle-scroll flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
          {/* Summary prose */}
          <p className="text-sm leading-relaxed text-[#dfd8ca]">{report.summaryText}</p>

          {/* Power Comparison Bar */}
          <section className="space-y-2 border-y border-[#f3efe6]/10 py-4">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-[#4fb39a]">قوة سربك: {report.attackerPower}</span>
              <span className="text-[#e05a47]">قوة {report.rivalName}: {report.defenderPower}</span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#e05a47]/35">
              <div
                className="h-full bg-[#4fb39a] transition-all duration-300"
                style={{ width: `${atkBarPct}%` }}
              />
            </div>
          </section>

          {/* Loot + MVP Two-Column Strip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 items-stretch">
            {/* Loot */}
            <div className="rounded-xl border border-[#2a333c] bg-[#171e26] p-4">
              <h3 className="text-xs font-extrabold text-[#d9a558]">غنائم المعركة</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <p className="text-[11px] text-[#9b9385]">نقاط / ذهب</p>
                  <p className="font-mono text-lg font-extrabold text-[#f2cf94]">+{report.loot.points}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">شظايا نجوم</p>
                  <p className="font-mono text-lg font-extrabold text-[#c084fc]">+{report.loot.shards}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">كُلفة</p>
                  <p className="font-mono text-lg font-extrabold text-[#4fb39a]">+{report.loot.grain}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#9b9385]">خشب للبناء</p>
                  <p className="font-mono text-lg font-extrabold text-[#d9a558]">+{report.loot.wood}</p>
                </div>
              </div>
            </div>

            {/* MVP Hero Bird (3D Turntable) */}
            {mvpUnit && (
              <div className="flex items-center gap-3.5 rounded-xl border border-[#2a333c] bg-[#171e26] p-3">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#d9a558]/40 bg-[#0e131b]">
                  <HeroPigeon3D
                    path={mvpUnit.path}
                    stars={mvpUnit.stars}
                    bodyColorHex="#4fb39a"
                    interactive={false}
                    cameraDistance={4.3}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-[11px] font-bold text-[#fbbf24]">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>بطل المعركة</span>
                  </p>
                  <p className="truncate text-base font-extrabold text-[#f3efe6]">{mvpUnit.name}</p>
                  <p className="mt-0.5 text-xs text-[#a79f90] tabular-nums">
                    {PATH_DEFINITIONS[mvpUnit.path].name} · {mvpUnit.damageDealt} ضرر · {mvpUnit.crits} قاضية
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Newly Unlocked Medals */}
          {report.newMedals.length > 0 && (
            <section className="rounded-xl border border-[#d9a558]/30 bg-[#1c1a14] p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#fbbf24]">
                <Award className="h-4 w-4" />
                <span>أوسمة جديدة مُكتسبة ({report.newMedals.length})</span>
              </h3>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
                {report.newMedals.map((nm, idx) => {
                  const meta = MEDAL_DEFINITIONS[nm.medalId];
                  return (
                    <div key={`${nm.birdName}-${nm.medalId}-${idx}`} className="text-[#e6dfd1]">
                      <span className="font-extrabold" style={{ color: meta.accent }}>
                        {meta.name}
                      </span>
                      <span className="text-[#9b9385]"> — {nm.birdName} ({meta.bonusText})</span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5-Bird Performance Table */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#f3efe6]">تفصيل أداء الـ٥ حمامات</h3>
              <div className="flex items-center gap-1 rounded-lg bg-[#1a222c] p-1">
                <button
                  type="button"
                  onClick={() => setSideTab('attacker')}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    sideTab === 'attacker' ? 'bg-[#1f6f5c] text-white' : 'text-[#a79f90] hover:text-white'
                  }`}
                >
                  سربك المهاجم
                </button>
                <button
                  type="button"
                  onClick={() => setSideTab('defender')}
                  className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    sideTab === 'defender' ? 'bg-[#9a3b30] text-white' : 'text-[#a79f90] hover:text-white'
                  }`}
                >
                  سرب {report.rivalName}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#2a333c]">
              <table className="w-full text-right text-xs tabular-nums">
                <thead className="bg-[#1a222c] text-[#a79f90]">
                  <tr>
                    <th className="px-3 py-2.5 font-bold">الطائر</th>
                    <th className="px-3 py-2.5 font-bold">المسار</th>
                    <th className="px-3 py-2.5 font-bold">الضرر</th>
                    <th className="px-3 py-2.5 font-bold">التصدّي</th>
                    <th className="px-3 py-2.5 font-bold">قاضية / إقصاء</th>
                    <th className="px-3 py-2.5 font-bold">الطاقة المتبقية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2a333c] bg-[#141a21]">
                  {shownUnits.map((u) => {
                    const pct = Math.max(0, Math.round((u.hpLeft / Math.max(1, u.maxHp)) * 100));
                    return (
                      <tr key={u.id} className={u.isMvp ? 'bg-[#d9a558]/8' : ''}>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-[#f3efe6]">
                            {u.name}
                            {u.isMvp && (
                              <span className="mr-1.5 text-[10px] font-bold text-[#fbbf24]">بطل</span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#9b9385]">
                            {Array.from({ length: u.stars }).map((_, i) => (
                              <Star key={i} className="inline h-2.5 w-2.5 fill-[#fbbf24] text-[#fbbf24]" />
                            ))}{' '}
                            · {u.breed}
                          </div>
                        </td>
                        <td
                          className="px-3 py-2.5 font-semibold whitespace-nowrap"
                          style={{ color: PATH_DEFINITIONS[u.path].accent }}
                        >
                          {u.path === 'hawk' ? 'صقر هجومي' : u.path === 'fortress' ? 'قلعة دفاعية' : 'قيادة وتكتيك'}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-[#e05a47]">{u.damageDealt}</td>
                        <td className="px-3 py-2.5 font-mono text-[#7aa2f7]">{u.damageBlocked}</td>
                        <td className="px-3 py-2.5 font-mono text-[#d9a558]">
                          {u.crits} / {u.kos}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#242e3a]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: pct > 45 ? '#4fb39a' : pct > 0 ? '#d9a558' : '#e05a47',
                                }}
                              />
                            </div>
                            <span className="font-mono text-[11px] text-[#cfc7b8]">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Round-by-Round Playbook */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#f3efe6]">مجريات المعركة جولة بجولة</h3>
            <div className="divide-y divide-[#25303b] rounded-xl border border-[#2a333c] bg-[#161d25]">
              {report.rounds.map((r) => (
                <div key={r.round} className="space-y-2 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#f2cf94]">{r.title}</span>
                    <span className="font-mono text-[11px] text-[#a79f90] tabular-nums">
                      سربك {r.attackerHpPct}% · الخصم {r.defenderHpPct}%
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-[#cfc7b8]">
                    {r.highlights.map((h, idx) => (
                      <li key={idx}>• {h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2a333c] bg-[#161d25] px-4 py-3">
          <button
            type="button"
            onClick={onGoUpgrade}
            className="flex items-center gap-1.5 rounded-xl border border-[#2f3c49] bg-[#1f2833] px-4 py-2 text-xs font-bold text-[#f3efe6] hover:border-[#d9a558]/50 cursor-pointer whitespace-nowrap"
          >
            <Shield className="h-3.5 w-3.5 text-[#d9a558]" />
            <span>تطوير الحمام والأوسمة</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRematch(report.rivalId)}
              className="flex items-center gap-1.5 rounded-xl bg-[#b84638] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#cc5243] cursor-pointer whitespace-nowrap"
            >
              {report.victory ? <Swords className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
              <span>{report.victory ? 'هجوم مجدد' : 'ثأر وإعادة الهجوم'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#2f3c49] px-4 py-2 text-xs font-bold text-[#c5bdb0] hover:text-white cursor-pointer whitespace-nowrap"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
