import React, { useRef, useState } from 'react';
import { ArrowUp, Hand, Zap } from 'lucide-react';
import type { InteractionTarget } from '../types/game';

interface MobileControlsProps {
  interactionTarget: InteractionTarget | null;
  sprintActive: boolean;
  onToggleSprint: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onCameraDrag: (dx: number, dy: number) => void;
  onCameraZoom: (delta: number) => void;
  onJump: () => void;
  onInteract: () => void;
}

const DEADZONE = 0.14;
const MAX_RADIUS = 48;
const STRAIGHT_CONE_RAD = (22 * Math.PI) / 180;

export const MobileControls: React.FC<MobileControlsProps> = ({
  interactionTarget,
  sprintActive,
  onToggleSprint,
  onJoystickMove,
  onCameraDrag,
  onCameraZoom,
  onJump,
  onInteract,
}) => {
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [floatingCenter, setFloatingCenter] = useState<{ x: number; y: number } | null>(null);

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Multi-touch tracking on the right look surface (1 finger = orbit, 2 fingers = pinch zoom)
  const lookPointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const lastPinchDist = useRef<number | null>(null);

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

    // Gentle forward/backward straight-axis stabilization cone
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
    if (joyPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;

    // Clamp visual floating center slightly inside viewport so ring never clips off screen
    const safeX = Math.max(66, Math.min(window.innerWidth * 0.45, e.clientX));
    const safeY = Math.max(110, Math.min(window.innerHeight - 72, e.clientY));
    joyOrigin.current = { x: safeX, y: safeY };
    setFloatingCenter({ x: safeX, y: safeY });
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
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (lookPointers.current.size === 2) {
      const pts = Array.from(lookPointers.current.values());
      lastPinchDist.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = lookPointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    lookPointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (lookPointers.current.size >= 2) {
      const pts = Array.from(lookPointers.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDist.current !== null) {
        const pinchDelta = lastPinchDist.current - dist;
        if (Math.abs(pinchDelta) > 0.5) {
          onCameraZoom(pinchDelta * 0.022);
        }
      }
      lastPinchDist.current = dist;
      return;
    }

    onCameraDrag(dx * 1.24, dy * 1.12);
  };

  const handleLookEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    lookPointers.current.delete(e.pointerId);
    if (lookPointers.current.size < 2) {
      lastPinchDist.current = null;
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    onCameraZoom(e.deltaY * 0.005);
  };

  const stopBubble = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10">
      {/* Right-Side Touch-Drag Camera Look + 2-Finger Pinch-to-Zoom Surface */}
      <div
        className="pointer-events-auto fixed top-0 right-0 bottom-0 left-[48%] touch-none"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookEnd}
        onPointerCancel={handleLookEnd}
        onWheel={handleWheelZoom}
      />

      {/* Full Lower-Left Floating Virtual Joystick Capture Zone (80% height so left thumb never misses) */}
      <div
        className="pointer-events-auto fixed top-[20%] bottom-0 left-0 w-[48%] touch-none"
        onPointerDown={handleZoneJoyDown}
        onPointerMove={handleZoneJoyMove}
        onPointerUp={handleZoneJoyEnd}
        onPointerCancel={handleZoneJoyEnd}
        aria-label="Virtual Movement Joystick Area"
      >
        <div
          className={`w-[114px] h-[114px] sm:w-[122px] sm:h-[122px] rounded-full flex items-center justify-center pointer-events-none transition-opacity duration-150 ${
            joyActive
              ? 'bg-[#070D1F]/68 border-2 border-[#F3CA62]/65 opacity-100 shadow-[0_0_28px_rgba(230,184,77,0.22)]'
              : 'bg-[#070D1F]/44 border border-white/22 opacity-80'
          } ${floatingCenter ? 'fixed -translate-x-1/2 -translate-y-1/2' : 'fixed'}`}
          style={
            floatingCenter
              ? { left: floatingCenter.x, top: floatingCenter.y }
              : {
                  bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
                  left: 'calc(18px + env(safe-area-inset-left, 0px))',
                }
          }
        >
          {/* Subtle Cardinal Ticks */}
          <span className="absolute top-2 w-1 h-2 rounded-full bg-[#E6B84D]/50" />
          <span className="absolute bottom-2 w-1 h-2 rounded-full bg-[#E6B84D]/50" />
          <span className="absolute left-2 w-2 h-1 rounded-full bg-[#E6B84D]/50" />
          <span className="absolute right-2 w-2 h-1 rounded-full bg-[#E6B84D]/50" />

          {/* Inner Guide Ring */}
          <div className="w-10 h-10 rounded-full border border-white/12" />

          {/* Sculpted Thumb Puck */}
          <div
            className={`absolute w-12 h-12 rounded-full border transition-colors ${
              joyActive
                ? 'bg-gradient-to-b from-[#FFE89E] to-[#D49B2A] border-[#FFF8DC] shadow-[0_0_22px_rgba(243,202,98,0.7)]'
                : 'bg-[#121D3D]/86 border-[#E6B84D]/65 shadow-lg'
            }`}
            style={{
              transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
            }}
          />
        </div>
      </div>

      {/* Bottom-Right: Safe-Area Ergonomic INTERACT + SPRINT + JUMP Cluster */}
      <div
        className="pointer-events-auto fixed flex flex-col items-end gap-2.5 sm:gap-3"
        style={{
          bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))',
          right: 'calc(14px + env(safe-area-inset-right, 0px))',
        }}
      >
        {interactionTarget && (
          <button
            type="button"
            onPointerDown={stopBubble}
            onClick={onInteract}
            className="min-h-[50px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#D49B2A] via-[#F3CA62] to-[#E6B84D] hover:brightness-105 active:scale-95 text-[#070C1D] border border-[#FFF2B2]/85 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-[0_10px_28px_rgba(230,184,77,0.45)] cursor-pointer mv-scale-in"
          >
            <Hand className="w-4 h-4 shrink-0" />
            <span className="max-w-[175px] truncate">{interactionTarget.label}</span>
          </button>
        )}

        <div className="flex items-end gap-3">
          <button
            type="button"
            onPointerDown={stopBubble}
            onClick={onToggleSprint}
            aria-label="Toggle Sprint"
            aria-pressed={sprintActive}
            className={`w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] rounded-full border font-extrabold text-[10px] tracking-wider flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer active:scale-95 shadow-lg ${
              sprintActive
                ? 'bg-gradient-to-b from-[#F5CE67] to-[#C88E24] border-[#FFF2B2] text-[#070C1D] shadow-[0_0_22px_rgba(243,202,98,0.5)]'
                : 'bg-[#070D1F]/80 border-white/25 text-[#F5ECD8]/90 hover:border-[#E6B84D]/60'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>RUN</span>
          </button>

          <button
            type="button"
            onPointerDown={stopBubble}
            onClick={onJump}
            aria-label="Jump"
            className="w-[70px] h-[70px] sm:w-[74px] sm:h-[74px] rounded-full bg-[#070D1F]/82 hover:bg-[#101C3B] active:scale-95 border-2 border-[#E6B84D]/60 text-[#F6C953] font-extrabold text-[11px] tracking-wider flex flex-col items-center justify-center gap-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.52)] cursor-pointer transition-all"
          >
            <ArrowUp className="w-5 h-5" />
            <span>JUMP</span>
          </button>
        </div>
      </div>
    </div>
  );
};
