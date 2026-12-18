import React, { useState } from 'react';
import {
  Compass,
  Eye,
  Footprints,
  Maximize2,
  Minimize2,
  Navigation,
  X,
  Zap,
} from 'lucide-react';
import {
  BUILDINGS,
  FANCIER_NPCS,
  KILO_45_LANDMARKS,
  LandmarkSpec,
  PICKUP_ITEMS,
  PROXIMITY_METERS,
  QUICK_TRAVEL_SPOTS,
  WORLD_HALF_EXTENT,
} from '../data/worldData';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  nearestNpcId: string | null;
  walkTarget: { x: number; z: number } | null;
  onNavigate: (x: number, z: number) => void;
  onTeleport: (x: number, z: number) => void;
  onClearTarget?: () => void;
}

const COMPACT_SIZE = 168;
const EXPANDED_SIZE = 468;
const RANGE = WORLD_HALF_EXTENT * 2.08;

function toSvg(v: number, size: number): number {
  return ((v + RANGE / 2) / RANGE) * size;
}

function landmarkColor(kind: LandmarkSpec['kind']): string {
  switch (kind) {
    case 'mosque':
      return '#22a06b';
    case 'pitch':
      return '#38a169';
    case 'market':
      return '#e69138';
    case 'highway':
      return '#94a3b8';
    case 'busstop':
      return '#3b82f6';
    case 'kiosk':
      return '#dc4c46';
    case 'workshop':
      return '#b45309';
    case 'cafe':
      return '#c08457';
    default:
      return '#e6dac5';
  }
}

export const MiniMap: React.FC<MiniMapProps> = ({
  playerX,
  playerZ,
  playerRotY,
  nearestNpcId,
  walkTarget,
  onNavigate,
  onTeleport,
  onClearTarget,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [actionMode, setActionMode] = useState<'walk' | 'teleport'>('walk');
  const [layers, setLayers] = useState({
    npcs: true,
    lofts: true,
    landmarks: true,
    pickups: true,
  });

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const routeDist = walkTarget
    ? Math.round(Math.hypot(walkTarget.x - playerX, walkTarget.z - playerZ))
    : null;

  const triggerDestination = (x: number, z: number, closeModal = false) => {
    if (actionMode === 'teleport') {
      onTeleport(x, z);
    } else {
      onNavigate(x, z);
    }
    if (closeModal) setExpanded(false);
  };

  const renderMapSvg = (size: number, showLabels: boolean) => {
    const px = toSvg(playerX, size);
    const pz = toSvg(playerZ, size);
    const proxR = (PROXIMITY_METERS / RANGE) * size;
    const headingDeg = (-playerRotY * 180) / Math.PI + 180;
    const roadW = (12 / RANGE) * size;
    const hwyW = (20 / RANGE) * size;

    const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const rx = ((e.clientX - rect.left) / rect.width) * RANGE - RANGE / 2;
      const rz = ((e.clientY - rect.top) / rect.height) * RANGE - RANGE / 2;
      triggerDestination(rx, rz, expanded && actionMode === 'teleport');
    };

    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        onClick={handleClick}
        className={`cursor-crosshair overflow-hidden rounded-lg border border-[#f3efe6]/12 bg-[#171d25] ${
          expanded ? 'h-auto w-full max-w-[min(468px,86vw)]' : ''
        }`}
        aria-label="خريطة مدينة الأمل"
      >
        {/* Suez Highway Boulevard ("محور السويس") */}
        <rect
          x={0}
          y={toSvg(-152, size)}
          width={size}
          height={hwyW}
          fill="#262c36"
          stroke="#475569"
          strokeWidth={showLabels ? 0.8 : 0.4}
        />
        <line
          x1={0}
          y1={toSvg(-142, size)}
          x2={size}
          y2={toSvg(-142, size)}
          stroke="#f0c96b"
          strokeWidth={showLabels ? 1.4 : 0.8}
          strokeDasharray={showLabels ? '6 5' : '3 3'}
          opacity={0.78}
        />

        {/* Cross main avenues */}
        <rect x={0} y={toSvg(-6, size)} width={size} height={roadW} fill="#313945" />
        <rect x={toSvg(-6, size)} y={0} width={roadW} height={size} fill="#313945" />

        {/* Outer ring roads (±56) */}
        <rect x={0} y={toSvg(50, size)} width={size} height={roadW} fill="#28303b" />
        <rect x={0} y={toSvg(-62, size)} width={size} height={roadW} fill="#28303b" />
        <rect x={toSvg(50, size)} y={0} width={roadW} height={size} fill="#28303b" />
        <rect x={toSvg(-62, size)} y={0} width={roadW} height={size} fill="#28303b" />

        {/* Football Pitch authentic green turf footprint */}
        <g>
          <rect
            x={toSvg(66 - 13, size)}
            y={toSvg(-112 - 9, size)}
            width={(26 / RANGE) * size}
            height={(18 / RANGE) * size}
            rx={showLabels ? 2 : 1}
            fill="#2b7a4b"
            stroke="#e8f5e9"
            strokeWidth={showLabels ? 1.1 : 0.6}
          />
          {showLabels && (
            <>
              <line
                x1={toSvg(66, size)}
                y1={toSvg(-121, size)}
                x2={toSvg(66, size)}
                y2={toSvg(-103, size)}
                stroke="#e8f5e9"
                strokeWidth={0.7}
                opacity={0.75}
              />
              <circle
                cx={toSvg(66, size)}
                cy={toSvg(-112, size)}
                r={(3.2 / RANGE) * size}
                fill="none"
                stroke="#e8f5e9"
                strokeWidth={0.7}
                opacity={0.75}
              />
            </>
          )}
        </g>

        {/* Al-Amal Mosque footprint & emerald dome */}
        <g>
          <rect
            x={toSvg(-62 - 11, size)}
            y={toSvg(-112 - 9.5, size)}
            width={(22 / RANGE) * size}
            height={(19 / RANGE) * size}
            rx={showLabels ? 2 : 1}
            fill="#2d4c43"
            stroke="#34d399"
            strokeWidth={showLabels ? 1.0 : 0.6}
          />
          <circle
            cx={toSvg(-62, size)}
            cy={toSvg(-113, size)}
            r={(4.4 / RANGE) * size}
            fill="#1e8a64"
            stroke="#d9aa45"
            strokeWidth={showLabels ? 0.9 : 0.4}
          />
        </g>

        {/* Central Plaza circle & dovecote tower */}
        <circle
          cx={toSvg(0, size)}
          cy={toSvg(0, size)}
          r={(10.5 / RANGE) * size}
          fill="#3d4652"
          stroke="#9c8f78"
          strokeWidth={showLabels ? 1.4 : 0.9}
        />
        <circle cx={toSvg(0, size)} cy={toSvg(0, size)} r={showLabels ? 4.5 : 2.3} fill="#e6dac5" />

        {/* Buildings (highlight wooden pigeon lofts when enabled) */}
        {BUILDINGS.map((b) => {
          const highlightLoft = layers.lofts && b.hasLoft;
          return (
            <rect
              key={b.id}
              x={toSvg(b.x - b.w / 2, size)}
              y={toSvg(b.z - b.d / 2, size)}
              width={(b.w / RANGE) * size}
              height={(b.d / RANGE) * size}
              rx={showLabels ? 2 : 1}
              fill={highlightLoft ? '#6b533c' : '#3d4550'}
              stroke={highlightLoft ? '#d4a373' : 'none'}
              strokeWidth={showLabels ? 0.9 : 0.5}
            />
          );
        })}

        {/* Pickup markers */}
        {layers.pickups &&
          PICKUP_ITEMS.map((pk) => {
            const sx = toSvg(pk.x, size);
            const sy = toSvg(pk.z, size);
            const r = showLabels ? 3.2 : 1.5;
            return (
              <rect
                key={pk.id}
                x={sx - r}
                y={sy - r}
                width={r * 2}
                height={r * 2}
                rx={1}
                fill={pk.kind === 'grain' ? '#e9c46a' : '#66cfc2'}
                opacity={0.85}
              />
            );
          })}

        {/* Active route dashed golden line from player to walkTarget */}
        {walkTarget && (
          <g>
            <line
              x1={px}
              y1={pz}
              x2={toSvg(walkTarget.x, size)}
              y2={toSvg(walkTarget.z, size)}
              stroke="#f4c078"
              strokeWidth={showLabels ? 2.2 : 1.4}
              strokeDasharray={showLabels ? '6 4' : '3 3'}
              opacity={0.92}
            />
            <circle
              cx={toSvg(walkTarget.x, size)}
              cy={toSvg(walkTarget.z, size)}
              r={showLabels ? 6.5 : 3.4}
              fill="rgba(244, 192, 120, 0.25)"
              stroke="#f4c078"
              strokeWidth={showLabels ? 1.8 : 1.1}
            />
            <circle
              cx={toSvg(walkTarget.x, size)}
              cy={toSvg(walkTarget.z, size)}
              r={showLabels ? 2.5 : 1.3}
              fill="#f4c078"
            />
          </g>
        )}

        {/* Player 35m proximity radar ring */}
        <circle
          cx={px}
          cy={pz}
          r={proxR}
          fill="rgba(42, 157, 143, 0.1)"
          stroke="rgba(42, 157, 143, 0.5)"
          strokeWidth={showLabels ? 1.3 : 0.8}
          strokeDasharray="4 3"
        />

        {/* Kilo 4.5 Landmark pins & captions */}
        {layers.landmarks &&
          KILO_45_LANDMARKS.map((lm) => {
            const lx = toSvg(lm.x, size);
            const ly = toSvg(lm.z, size);
            const col = landmarkColor(lm.kind);
            return (
              <g key={lm.id}>
                <circle
                  cx={lx}
                  cy={ly}
                  r={showLabels ? 4.2 : 2.1}
                  fill={col}
                  stroke="#0e131b"
                  strokeWidth={showLabels ? 1.1 : 0.5}
                />
                {showLabels && (
                  <text
                    x={lx}
                    y={lm.kind === 'highway' ? ly + 13 : ly - 8}
                    textAnchor="middle"
                    fill="#f8f4ea"
                    fontSize={lm.kind === 'highway' ? '11' : '9.5'}
                    fontWeight="800"
                    paintOrder="stroke"
                    stroke="#0f151d"
                    strokeWidth={3}
                  >
                    {lm.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* NPC markers */}
        {layers.npcs &&
          FANCIER_NPCS.map((npc) => {
            const nx = toSvg(npc.position.x, size);
            const ny = toSvg(npc.position.z, size);
            const isNearest = nearestNpcId === npc.id;
            return (
              <g key={npc.id}>
                {isNearest && (
                  <circle cx={nx} cy={ny} r={showLabels ? 10 : 4.8} fill="rgba(231, 111, 81, 0.35)" />
                )}
                <circle
                  cx={nx}
                  cy={ny}
                  r={showLabels ? (isNearest ? 6.0 : 5.0) : isNearest ? 3.2 : 2.3}
                  fill={npc.shirtColor}
                  stroke="#f3efe6"
                  strokeWidth={showLabels ? 1.3 : 0.7}
                />
                {showLabels && (
                  <text
                    x={nx}
                    y={ny + 14}
                    textAnchor="middle"
                    fill="#f4c078"
                    fontSize="9"
                    fontWeight="700"
                    paintOrder="stroke"
                    stroke="#0f151d"
                    strokeWidth={2.5}
                  >
                    {npc.shortLabel}
                  </text>
                )}
              </g>
            );
          })}

        {/* Player directional arrow */}
        <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
          <polygon
            points={showLabels ? '0,-8.5 6,6.5 0,3.2 -6,6.5' : '0,-4.5 3.2,3.6 0,1.7 -3.2,3.6'}
            fill="#2a9d8f"
            stroke="#ffffff"
            strokeWidth={showLabels ? 1.3 : 0.9}
          />
        </g>
      </svg>
    );
  };

  return (
    <>
      <div className="flex w-[184px] flex-col gap-1.5 rounded-xl border border-[#f3efe6]/15 bg-[#0e131b]/90 p-2 shadow-lg">
        <div className="flex items-center justify-between px-0.5 text-[10px] font-semibold text-[#d7d0c2]">
          <span className="flex items-center gap-1">
            <Compass className="h-3 w-3 text-[#e9a967]" />
            <span>خريطة ٤.٥</span>
          </span>
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="تكبير الخريطة"
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#e9a967] transition-colors hover:bg-[#f3efe6]/10 cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            <span>تكبير</span>
          </button>
        </div>

        {renderMapSvg(COMPACT_SIZE, false)}

        {/* Active route readout bar */}
        {routeDist !== null && (
          <div className="flex items-center justify-between rounded bg-[#232018] px-2 py-1 text-[10px] text-[#f4c078] tabular-nums">
            <span className="flex items-center gap-1 font-bold">
              <Navigation className="h-2.5 w-2.5" />
              <span>للموقع: {routeDist}م</span>
            </span>
            {onClearTarget && (
              <button
                type="button"
                onClick={onClearTarget}
                aria-label="إلغاء الوجهة"
                className="text-[#c5bdb0] hover:text-white cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}

        {/* Quick travel street shortcuts */}
        <div className="grid grid-cols-3 gap-1 pt-0.5">
          {QUICK_TRAVEL_SPOTS.slice(0, 6).map((spot) => (
            <button
              key={spot.id}
              type="button"
              onClick={() => onNavigate(spot.x, spot.z)}
              className="truncate whitespace-nowrap rounded border border-[#f3efe6]/10 bg-[#1a222d] px-1 py-0.5 text-[9px] font-semibold text-[#d2cabd] transition-colors hover:border-[#d97736]/60 hover:text-white cursor-pointer"
            >
              {spot.label.replace('الساحة والبرج', 'الساحة').replace('الملعب الخماسي', 'الملعب').replace('موقف الميكروباص', 'الموقف')}
            </button>
          ))}
        </div>
      </div>

      {/* Expanded Full Neighborhood Map Modal */}
      {expanded && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setExpanded(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="خريطة مدينة الأمل الكاملة"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[530px] flex-col gap-3 overflow-y-auto subtle-scroll rounded-2xl border border-[#f3efe6]/18 bg-[#101620] p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-[#f3efe6]">خريطة مدينة الأمل — كيلو ٤.٥</h2>
                <p className="text-xs text-[#a79f90]">
                  ٣٧٠ × ٣٧٠ متر · من ساحة الأمل حتى محور السويس السريع
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="تصغير الخريطة"
                className="flex items-center gap-1 rounded-lg border border-[#f3efe6]/15 bg-[#1a222d] px-2.5 py-1.5 text-xs font-semibold text-[#dfd8ca] hover:text-white cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">إغلاق</span>
              </button>
            </div>

            {/* Map Mode & Layer Filter Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f3efe6]/10 bg-[#151c27] px-2.5 py-2">
              {/* Click Action Mode */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActionMode('walk')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    actionMode === 'walk'
                      ? 'bg-[#d97736] text-white'
                      : 'text-[#b8b0a2] hover:bg-[#f3efe6]/10'
                  }`}
                >
                  <Footprints className="h-3 w-3" />
                  <span>مشي للمكان</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode('teleport')}
                  className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    actionMode === 'teleport'
                      ? 'bg-[#2a9d8f] text-white'
                      : 'text-[#b8b0a2] hover:bg-[#f3efe6]/10'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  <span>انتقال فوري</span>
                </button>
              </div>

              {/* Layer Filter Toggles */}
              <div className="flex items-center gap-1 text-[10px] font-semibold">
                <Eye className="ml-0.5 h-3 w-3 text-[#8f877b]" />
                {(
                  [
                    ['npcs', 'الغواة'],
                    ['lofts', 'الغيات'],
                    ['landmarks', 'المعالم'],
                    ['pickups', 'الكُلفة'],
                  ] as [keyof typeof layers, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleLayer(key)}
                    className={`rounded border px-1.5 py-0.5 transition-colors cursor-pointer ${
                      layers[key]
                        ? 'border-[#e9a967]/50 bg-[#e9a967]/15 text-[#f4c078]'
                        : 'border-[#f3efe6]/10 bg-transparent text-[#7d776c]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-center">{renderMapSvg(EXPANDED_SIZE, true)}</div>

            {/* Active Target Status inside Modal */}
            {routeDist !== null && (
              <div className="flex items-center justify-between rounded-lg border border-[#e9a967]/30 bg-[#1e1b14] px-3 py-1.5 text-xs text-[#f4c078] tabular-nums">
                <span>
                  المسار نشط · المسافة المتبقية: <strong>{routeDist} متر</strong> (اتبع العمود الذهبي في السماء)
                </span>
                {onClearTarget && (
                  <button
                    type="button"
                    onClick={onClearTarget}
                    className="rounded px-2 py-0.5 text-[11px] font-bold text-[#e5ddd0] hover:bg-[#f3efe6]/10 cursor-pointer"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            )}

            {/* Authentic Kilo 4.5 Landmarks Directory */}
            <div className="flex flex-col gap-1.5 border-t border-[#f3efe6]/10 pt-2.5">
              <div className="text-[11px] font-bold text-[#c5bdb0]">
                معالم أربعة ونص ({actionMode === 'teleport' ? 'اضغط للانتقال الفوري' : 'اضغط للمشي بالمسار'})
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {KILO_45_LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    type="button"
                    title={lm.desc}
                    onClick={() => triggerDestination(lm.x, lm.z, true)}
                    className="flex items-center gap-1.5 rounded-lg border border-[#f3efe6]/12 bg-[#1a222d] px-2.5 py-1.5 text-right text-[11px] font-semibold text-[#f3efe6] transition-colors hover:border-[#d97736] hover:bg-[#d97736]/15 cursor-pointer"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: landmarkColor(lm.kind) }}
                    />
                    <span className="truncate">{lm.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
