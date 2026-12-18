import React from 'react';
import { Award, Hand, MapPin, ShoppingBag, X } from 'lucide-react';
import { FancierNPC } from '../data/worldData';

interface FancierProfileModalProps {
  npc: FancierNPC;
  distance: number;
  playerPoints: number;
  alreadyOwnedBird: boolean;
  onClose: () => void;
  onGreet: (npc: FancierNPC) => void;
  onAskBreed: (npc: FancierNPC) => void;
  onBuyBird: (npc: FancierNPC) => void;
}

export const FancierProfileModal: React.FC<FancierProfileModalProps> = ({
  npc,
  distance,
  playerPoints,
  alreadyOwnedBird,
  onClose,
  onGreet,
  onAskBreed,
  onBuyBird,
}) => {
  const canAfford = playerPoints >= npc.tradeOffer.pricePoints;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fancier-dialog-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[#f3efe6]/15 bg-[#121822] p-5 text-[#f3efe6] shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-extrabold text-white"
              style={{ backgroundColor: npc.shirtColor }}
            >
              {npc.shortLabel.slice(0, 1)}
            </div>
            <div>
              <h3 id="fancier-dialog-title" className="text-base font-bold text-[#f3efe6]">
                {npc.name}
              </h3>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#b5ac9d]">
                <MapPin className="h-3.5 w-3.5 text-[#e9a967]" />
                <span>{npc.landmark}</span>
                <span>·</span>
                <span className="tabular-nums">{distance} م</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-[#a79f90] transition-colors hover:bg-[#f3efe6]/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-[#d7d0c2]">{npc.bio}</p>

        <div className="mb-4 grid grid-cols-3 gap-2 border-y border-[#f3efe6]/10 py-3 text-center">
          <div>
            <div className="text-[11px] text-[#9b9385]">التخصص</div>
            <div className="mt-0.5 text-sm font-bold text-[#f3efe6]">{npc.specialty}</div>
          </div>
          <div>
            <div className="text-[11px] text-[#9b9385]">عدد الأزواج</div>
            <div className="mt-0.5 text-sm font-bold text-[#f3efe6] tabular-nums">
              {npc.pairsCount} جوز
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#9b9385]">الخبرة</div>
            <div className="mt-0.5 text-sm font-bold text-[#f3efe6] tabular-nums">
              {npc.experienceYears} سنة
            </div>
          </div>
        </div>

        {/* Trade / adopt rare bird from this fancier's loft */}
        <div className="mb-4 rounded-xl border border-[#e9a967]/25 bg-[#19202b] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#f4c078]">
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>عرض الغية: {npc.tradeOffer.name}</span>
            </div>
            <span className="font-mono text-xs font-semibold text-[#e9c46a] tabular-nums">
              {npc.tradeOffer.pricePoints} نقطة
            </span>
          </div>
          <p className="mt-1 text-xs text-[#bfb7a8]">
            {npc.tradeOffer.breed} · {npc.tradeOffer.colorDesc}
          </p>
          <button
            type="button"
            disabled={alreadyOwnedBird || !canAfford}
            onClick={() => onBuyBird(npc)}
            className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
              alreadyOwnedBird
                ? 'cursor-default border border-[#2a9d8f]/40 bg-[#2a9d8f]/15 text-[#66cfc2]'
                : canAfford
                ? 'cursor-pointer bg-[#e9c46a] text-[#1a1610] hover:bg-[#f2d07e]'
                : 'cursor-not-allowed border border-[#f3efe6]/10 bg-[#121822] text-[#857e72]'
            }`}
          >
            {alreadyOwnedBird ? (
              <>
                <Award className="h-3.5 w-3.5" />
                <span>موجود في غيتك</span>
              </>
            ) : canAfford ? (
              <span>إضافة لغيتك ({npc.tradeOffer.pricePoints} نقطة)</span>
            ) : (
              <span>تحتاج {npc.tradeOffer.pricePoints - playerPoints} نقطة إضافية</span>
            )}
          </button>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => {
              onGreet(npc);
              onClose();
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#d97736] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#e58442] cursor-pointer"
          >
            <Hand className="h-4 w-4" />
            <span>تحية سريعة</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onAskBreed(npc);
              onClose();
            }}
            className="flex-1 rounded-xl border border-[#f3efe6]/20 bg-[#1c2430] px-4 py-2.5 text-sm font-semibold text-[#f3efe6] transition-colors hover:border-[#f3efe6]/40 cursor-pointer"
          >
            اسأل عن الحمام
          </button>
        </div>
      </div>
    </div>
  );
};
