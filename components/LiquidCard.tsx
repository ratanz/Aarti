"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GlassLayer, type GlassOptics } from "@/components/liquid-glass";

interface LiquidCardProps {
  href: string;
  className?: string;
  children: React.ReactNode;
}

const CARD_GLASS_OPTICS: GlassOptics = {
  borderColor: "#000000",
  borderAlpha: 0.1,
  borderWidth: 1,
  outlineAlpha: 0,
  saturation: 1.05,
  refraction: 0.25,
  dispersion: 0,
  bevel: 0.3,
  rim: 0.15,
  rimWidth: 0.45,
  fresnel: 0.18,
  inner: 0.15,
  reflection: 0.25,
  caustic: 0,
  light: 0.25,
  shadow: 0.4,
  shadowFlush: true,
  dark: {
    tintColor: "#0c0c12",
    tint: 0.85,
    borderColor: "#ffffff",
    borderAlpha: 0.12,
    outlineAlpha: 0,
  },
};

const DRAG_LIMIT_PX = 9;
const DRAG_RESISTANCE = 0.35;
const DRAG_CLICK_THRESHOLD_PX = 6;

/** Subtle rubber-band displacement when a card is held and pulled. */
function rubberBand(offset: number, limit: number, resistance: number): number {
  if (offset === 0 || limit <= 0) return 0;
  const abs = Math.abs(offset);
  const damped = (abs * resistance * limit) / (limit + abs * resistance);
  return offset < 0 ? -damped : damped;
}

interface SpringState {
  x: number;
  v: number;
}

/** Damped harmonic oscillator step towards target. */
function stepSpring(s: SpringState, target: number, omega: number, zeta: number, dt: number): boolean {
  const disp = s.x - target;
  if (Math.abs(disp) < 0.005 && Math.abs(s.v) < 0.02) {
    s.x = target;
    s.v = 0;
    return false;
  }
  const f = 1 + 2 * dt * zeta * omega;
  const oo = omega * omega;
  const hoo = dt * oo;
  const hhoo = dt * hoo;
  const det = f + hhoo;
  s.x = (f * s.x + dt * s.v + hhoo * target) / det;
  s.v = (s.v + hoo * (target - s.x)) / det;
  return true;
}

export default function LiquidCard({ href, className = "", children }: LiquidCardProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [isActiveLayer, setIsActiveLayer] = useState(false);

  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,
    maxDist: 0,
    suppressClick: false,
    rafId: 0,
    lastTime: 0,
    sx: { x: 0, v: 0 } as SpringState,
    sy: { x: 0, v: 0 } as SpringState,
    stretchX: { x: 1, v: 0 } as SpringState,
    stretchY: { x: 1, v: 0 } as SpringState,
  });

  useEffect(() => {
    const state = dragRef.current;
    const el = wrapperRef.current;
    return () => {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      if (el) el.style.transform = "";
    };
  }, []);

  const scheduleTick = () => {
    const state = dragRef.current;
    if (state.rafId) return;
    state.lastTime = performance.now();

    const tick = (now: number) => {
      state.rafId = 0;
      const dt = Math.min(0.032, Math.max(0.001, (now - state.lastTime) / 1000));
      state.lastTime = now;

      const held = state.pointerId !== -1;
      // Smooth follow while held; gentle, minimal settle on release
      const posOmega = held ? 26 : 20;
      const posZeta = held ? 0.9 : 0.68;
      const scaleOmega = held ? 26 : 22;
      const scaleZeta = held ? 0.9 : 0.72;

      const mag = Math.hypot(state.targetX, state.targetY);
      const baseScale = held ? 0.99 : 1;
      const stretchAmt = held ? Math.min(0.015, (mag / DRAG_LIMIT_PX) * 0.015) : 0;
      const absX = Math.abs(state.targetX);
      const absY = Math.abs(state.targetY);
      const norm = Math.max(1, absX + absY);
      const targetScaleX = baseScale + stretchAmt * (absX / norm) - stretchAmt * 0.4 * (absY / norm);
      const targetScaleY = baseScale + stretchAmt * (absY / norm) - stretchAmt * 0.4 * (absX / norm);

      const movingX = stepSpring(state.sx, state.targetX, posOmega, posZeta, dt);
      const movingY = stepSpring(state.sy, state.targetY, posOmega, posZeta, dt);
      const movingSX = stepSpring(state.stretchX, targetScaleX, scaleOmega, scaleZeta, dt);
      const movingSY = stepSpring(state.stretchY, targetScaleY, scaleOmega, scaleZeta, dt);

      const el = wrapperRef.current;
      if (el) {
        const atRest = !held && !movingX && !movingY && !movingSX && !movingSY;
        if (atRest) {
          el.style.transform = "";
          setIsActiveLayer(false);
        } else {
          el.style.transform = `translate3d(${state.sx.x.toFixed(2)}px, ${state.sy.x.toFixed(2)}px, 0) scale(${state.stretchX.x.toFixed(4)}, ${state.stretchY.x.toFixed(4)})`;
          state.rafId = requestAnimationFrame(tick);
        }
      }
    };

    state.rafId = requestAnimationFrame(tick);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.button !== 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const state = dragRef.current;
    state.pointerId = e.pointerId;
    state.startX = e.clientX;
    state.startY = e.clientY;
    state.targetX = 0;
    state.targetY = 0;
    state.maxDist = 0;
    state.suppressClick = false;
    setIsActiveLayer(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture isn't supported for this input
    }
    scheduleTick();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    state.maxDist = Math.max(state.maxDist, Math.hypot(dx, dy));
    if (state.maxDist > DRAG_CLICK_THRESHOLD_PX) {
      state.suppressClick = true;
    }

    state.targetX = rubberBand(dx, DRAG_LIMIT_PX, DRAG_RESISTANCE);
    state.targetY = rubberBand(dy, DRAG_LIMIT_PX, DRAG_RESISTANCE);
    scheduleTick();
  };

  const releasePointer = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const state = dragRef.current;
    if (state.pointerId !== e.pointerId) return;

    state.pointerId = -1;
    state.targetX = 0;
    state.targetY = 0;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    scheduleTick();
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative will-change-transform ${isActiveLayer ? "z-20" : "z-0"}`}
      onMouseEnter={() => setIsActiveLayer(true)}
      onMouseLeave={() => {
        if (dragRef.current.pointerId === -1 && !dragRef.current.rafId) {
          setIsActiveLayer(false);
        }
      }}
    >
      <Link
        href={href}
        data-glass-host=""
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={releasePointer}
        onPointerCancel={releasePointer}
        onClick={(e) => {
          if (dragRef.current.suppressClick) {
            e.preventDefault();
            dragRef.current.suppressClick = false;
          }
        }}
        className={`relative select-none touch-pan-y ${className}`}
      >
        <GlassLayer
          material="clear"
          tint={0.9}
          blur={4}
          swell={false}
          pull={false}
          optics={CARD_GLASS_OPTICS}
        />
        {children}
      </Link>
    </div>
  );
}
