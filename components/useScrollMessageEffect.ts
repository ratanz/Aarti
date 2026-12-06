"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLenis } from "lenis/react";

interface Spring {
  x: number;
  v: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function stepSpring(s: Spring, target: number, omega: number, zeta: number, dt: number): boolean {
  const disp = s.x - target;
  if (Math.abs(disp) < 0.05 && Math.abs(s.v) < 0.5) {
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

/**
 * Applies subtle iMessage-like elastic scroll inertia and viewport-edge rise/focus
 * to a list of verse card elements without triggering React re-renders.
 */
export function useScrollMessageEffect(itemCount: number) {
  const cardsRef = useRef<(HTMLElement | null)[]>([]);
  const stateRef = useRef({
    velSpring: { x: 0, v: 0 } as Spring,
    targetVel: 0,
    lastScrollY: 0,
    lastVelTime: 0,
    lastFrameTime: 0,
    rafId: 0,
    reducedMotion: false,
  });

  const applyFrame = useCallback(() => {
    const tick = () => {
      const state = stateRef.current;
      state.rafId = 0;
      if (state.reducedMotion) return;

      const now = performance.now();
      const dt = state.lastFrameTime
        ? Math.min(0.032, Math.max(0.001, (now - state.lastFrameTime) / 1000))
        : 1 / 60;
      state.lastFrameTime = now;

      // Decay target velocity if no recent scroll event arrived
      if (now - state.lastVelTime > 36) {
        state.targetVel = 0;
      }

      const springMoving = stepSpring(state.velSpring, state.targetVel, 17.5, 0.58, dt);
      const velNorm = clamp(state.velSpring.x / 950, -1.1, 1.1);
      const vh = window.innerHeight || 800;
      const vw = window.innerWidth || 1024;
      const isMobile = vw < 640;
      const halfVh = vh * 0.5;
      const mobileFactor = isMobile ? 0.65 : 1;

      for (let i = 0; i < cardsRef.current.length; i++) {
        const el = cardsRef.current[i];
        if (!el) continue;

        const rect = el.getBoundingClientRect();
        // Skip far off-screen cards and clear any leftover transform
        if (rect.bottom < -160 || rect.top > vh + 160) {
          if (el.style.transform) el.style.transform = "";
          if (el.style.opacity) el.style.opacity = "";
          continue;
        }

        const centerY = rect.top + rect.height * 0.5;
        const norm = clamp((centerY - halfVh) / halfVh, -1.15, 1.15);

        // Subtle elastic iMessage bubble separation along scroll direction
        const elasticY = velNorm * (7 + norm * 4.5) * mobileFactor;

        // Minimal entrance/exit scale & rise near top and bottom viewport edges
        const bottomEdge = clamp((rect.top - vh * 0.85) / (vh * 0.18), 0, 1);
        const topEdge = clamp((vh * 0.13 - rect.bottom) / (vh * 0.18), 0, 1);
        const edge = Math.max(bottomEdge, topEdge);

        const liftY = (bottomEdge * 9 - topEdge * 5) * mobileFactor;
        const maxShift = isMobile ? 10 : 16;
        const totalY = clamp(elasticY + liftY, -maxShift, maxShift);
        const scale = 1 - edge * (isMobile ? 0.018 : 0.025);
        const opacity = 1 - edge * (isMobile ? 0.22 : 0.3);

        if (Math.abs(totalY) < 0.06 && Math.abs(scale - 1) < 0.0005) {
          if (el.style.transform) el.style.transform = "";
        } else {
          el.style.transform = `translate3d(0, ${totalY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        }

        if (Math.abs(opacity - 1) < 0.005) {
          if (el.style.opacity) el.style.opacity = "";
        } else {
          el.style.opacity = opacity.toFixed(3);
        }
      }

      if (springMoving || Math.abs(state.targetVel) > 1) {
        state.rafId = requestAnimationFrame(tick);
      } else {
        state.lastFrameTime = 0;
      }
    };

    tick();
  }, []);

  const scheduleFrame = useCallback(() => {
    const state = stateRef.current;
    if (state.reducedMotion || state.rafId) return;
    state.rafId = requestAnimationFrame(applyFrame);
  }, [applyFrame]);

  useLenis(
    (lenis) => {
      const state = stateRef.current;
      if (state.reducedMotion) return;
      const now = performance.now();
      state.targetVel = clamp(lenis.velocity * 60, -1100, 1100);
      state.lastVelTime = now;
      state.lastScrollY = window.scrollY;
      scheduleFrame();
    },
    [scheduleFrame],
  );

  useEffect(() => {
    const state = stateRef.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    state.reducedMotion = mq.matches;
    state.lastScrollY = window.scrollY;

    const onMotionChange = () => {
      state.reducedMotion = mq.matches;
      if (mq.matches) {
        if (state.rafId) cancelAnimationFrame(state.rafId);
        state.rafId = 0;
        for (const el of cardsRef.current) {
          if (el) {
            el.style.transform = "";
            el.style.opacity = "";
          }
        }
      } else {
        scheduleFrame();
      }
    };

    const onNativeScroll = () => {
      if (state.reducedMotion) return;
      const now = performance.now();
      const dt = Math.max(0.008, (now - state.lastVelTime) / 1000);
      const y = window.scrollY;
      const delta = y - state.lastScrollY;
      state.lastScrollY = y;
      // Only use native delta when Lenis hasn't just supplied velocity (e.g., mobile syncTouch: false)
      if (Math.abs(delta) > 0.2 && now - state.lastVelTime > 8) {
        state.targetVel = clamp(delta / dt, -1100, 1100);
        state.lastVelTime = now;
      }
      scheduleFrame();
    };

    mq.addEventListener("change", onMotionChange);
    window.addEventListener("scroll", onNativeScroll, { passive: true });
    window.addEventListener("resize", scheduleFrame, { passive: true });
    scheduleFrame();

    return () => {
      mq.removeEventListener("change", onMotionChange);
      window.removeEventListener("scroll", onNativeScroll);
      window.removeEventListener("resize", scheduleFrame);
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    };
  }, [scheduleFrame]);

  useEffect(() => {
    cardsRef.current.length = itemCount;
    scheduleFrame();
  }, [itemCount, scheduleFrame]);

  return useCallback(
    (index: number) => (el: HTMLElement | null) => {
      cardsRef.current[index] = el;
    },
    [],
  );
}
