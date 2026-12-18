import React, { useRef, useState } from 'react';

interface JoystickProps {
  onChange: (x: number, y: number) => void;
}

export const Joystick: React.FC<JoystickProps> = ({ onChange }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = 38;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    // Normalized: x right (+1), y up (+1)
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setActive(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="عصا التحكم بالحركة"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="relative flex h-[112px] w-[112px] touch-none select-none items-center justify-center rounded-full border border-[#f3efe6]/20 bg-[#0e131b]/75 shadow-lg transition-colors sm:h-[124px] sm:w-[124px]"
    >
      {/* Subtle directional cross ticks */}
      <span className="pointer-events-none absolute top-2 text-[10px] font-semibold text-[#f3efe6]/45">ش</span>
      <span className="pointer-events-none absolute bottom-2 text-[10px] font-semibold text-[#f3efe6]/45">ج</span>
      <span className="pointer-events-none absolute left-2 text-[10px] font-semibold text-[#f3efe6]/45">غ</span>
      <span className="pointer-events-none absolute right-2 text-[10px] font-semibold text-[#f3efe6]/45">شـر</span>

      <div className="pointer-events-none h-16 w-16 rounded-full border border-dashed border-[#f3efe6]/20" />

      <div
        className={`pointer-events-none absolute h-11 w-11 rounded-full border shadow-md transition-colors ${
          active
            ? 'border-[#e9a967] bg-[#d97736]'
            : 'border-[#f3efe6]/40 bg-[#f3efe6]/20'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
};
