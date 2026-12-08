import React, { useRef, useState } from 'react';
import { ArrowUp, Hand, Zap } from 'lucide-react';
import type { InteractionTarget } from '../types/game';

interface MobileControlsProps {
  interactionTarget: InteractionTarget | null;
  sprintActive: boolean;
  onToggleSprint: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onJump: () => void;
  onInteract: () => void;
}

const DEADZONE = 0.16;
const MAX_RADIUS = 46;
const STRAIGHT_CONE_RAD = (24 * Math.PI) / 180;

export const MobileControls: React.FC<MobileControlsProps> = ({
  interactionTarget,
  sprintActive,
  onToggleSprint,
  onJoystickMove,
  onCameraDrag,
  onJump,
  onInteract,
}) => {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const processJoystickDelta = (rawDx: number, rawDy: number) => {
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(rawDy, rawDx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;
    setKnobOffset({ x: kx, y: ky });

    const normMag = clampedDist / MAX_RADIUS;
    if (normMag < DEADZONE) {
      onJoystickMove(0, 0);
      return;
    }

    const rescaled = (normMag - DEADZONE) / (1 - DEADZONE);
    let nx = (kx / Math.max(1e-5, clampedDist)) * rescaled;
    const ny = (-ky / Math.max(1e-5, clampedDist)) * rescaled;

    // Forward/backward straight-axis stabilization cone
    const angleFromVertical = Math.atan2(Math.abs(nx), Math.abs(ny));
    if (angleFromVertical < STRAIGHT_CONE_RAD) {
      nx = 0;
    } else if (angleFromVertical < STRAIGHT_CONE_RAD * 1.45) {
      const blend = (angleFromVertical - STRAIGHT_CONE_RAD) / (STRAIGHT_CONE_RAD * 0.45);
      nx *= blend;
    }

    onJoystickMove(nx, ny);
  };

  const handleZoneJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    joyOrigin.current = { x: e.clientX, y: e.clientY };
    setFloatingCenter({ x: e.clientX, y: e.clientY });
    setJoyActive(true);
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const handleZoneJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    processJoystickDelta(e.clientX - joyOrigin.current.x, e.clientY - joyOrigin.current.y);
  };

  const handleZoneJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyActive(false);
    setFloatingCenter(null);
    setKnobOffset({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onCameraDrag(dx * 1.18, dy * 1.08);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* Right-Side Touch-Drag Camera Look Surface */}
      <div
        className="pointer-events-auto fixed top-0 right-0 bottom-0 left-[46%] touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
      />

      {/* Bottom-Left Floating Virtual Joystick Zone */}
      <div
        className="pointer-events-auto fixed bottom-0 left-0 w-[46%] h-48 sm:h-56 touch-none"
        onPointerDown={handleZoneJoyDown}
        onPointerMove={handleZoneJoyMove}
        onPointerUp={handleZoneJoyEnd}
        onPointerCancel={handleZoneJoyEnd}
        aria-label="Virtual Movement Joystick Area"
      >
        <div
          className={`w-[116px] h-[116px] rounded-full flex items-center justify-center pointer-events-none transition-opacity duration-150 ${
            joyActive
              ? 'bg-[#070D1F]/65 border border-[#F3CA62]/55 opacity-100 shadow-[0_0_28px_rgba(230,184,77,0.18)]'
              : 'bg-[#070D1F]/45 border border-white/20 opacity-80'
          } ${
            floatingCenter ? 'fixed -translate-x-1/2 -translate-y-1/2' : 'fixed bottom-5 left-5 sm:bottom-7 sm:left-7'
          }`}
          style={floatingCenter ? { left: floatingCenter.x, top: floatingCenter.y } : undefined}
        >
          {/* Subtle Cardinal Ticks */}
          <span className="absolute top-2 w-1 h-2 rounded-full bg-[#E6B84D]/45" />
          <span className="absolute bottom-2 w-1 h-2 rounded-full bg-[#E6B84D]/45" />
          <span className="absolute left-2 w-2 h-1 rounded-full bg-[#E6B84D]/45" />
          <span className="absolute right-2 w-2 h-1 rounded-full bg-[#E6B84D]/45" />

          {/* Inner Guide Ring */}
          <div className="w-10 h-10 rounded-full border border-white/10" />

          {/* Sculpted Thumb Puck */}
          <div
            className={`absolute w-12 h-12 rounded-full border transition-colors ${
              joyActive
                ? 'bg-gradient-to-b from-[#FFE89E] to-[#D49B2A] border-[#FFF8DC] shadow-[0_0_20px_rgba(243,202,98,0.65)]'
                : 'bg-[#121D3D]/85 border-[#E6B84D]/60 shadow-lg'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Bottom-Right: Context-Sensitive INTERACT + SPRINT + JUMP Cluster */}
      <div className="pointer-events-auto fixed bottom-5 right-4 sm:bottom-7 sm:right-7 flex flex-col items-end gap-3">
        {interactionTarget && (
          <button
            type="button"
            onClick={onInteract}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#D49B2A] via-[#F3CA62] to-[#E6B84D] hover:brightness-105 active:scale-95 text-[#070C1D] border border-[#FFF2B2]/80 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-[0_10px_28px_rgba(230,184,77,0.42)] cursor-pointer mv-scale-in"
          >
            <Hand className="w-4 h-4 shrink-0" />
            <span className="max-w-[165px] truncate">{interactionTarget.label}</span>
          </button>
        )}

        <div className="flex items-end gap-3">
          <button
            type="button"
            onClick={onToggleSprint}
            aria-label="Toggle Sprint"
            aria-pressed={sprintActive}
            className={`w-[52px] h-[52px] sm:w-[56px] sm:h-[56px] rounded-full border font-extrabold text-[10px] tracking-wider flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer active:scale-95 shadow-lg ${
              sprintActive
                ? 'bg-gradient-to-b from-[#F5CE67] to-[#C88E24] border-[#FFF2B2] text-[#070C1D] shadow-[0_0_20px_rgba(243,202,98,0.45)]'
                : 'bg-[#070D1F]/78 border-white/20 text-[#F5ECD8]/85 hover:border-[#E6B84D]/55'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>RUN</span>
          </button>

          <button
            type="button"
            onClick={onJump}
            aria-label="Jump"
            className="w-[66px] h-[66px] sm:w-[72px] sm:h-[72px] rounded-full bg-[#070D1F]/80 hover:bg-[#101C3B] active:scale-95 border border-[#E6B84D]/55 text-[#F6C953] font-extrabold text-[11px] tracking-wider flex flex-col items-center justify-center gap-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.48)] cursor-pointer transition-all"
          >
            <ArrowUp className="w-5 h-5" />
            <span>JUMP</span>
          </button>
        </div>
      </div>
    </div>
  );
};
