"use client";

import { useCallback, useEffect, useRef } from "react";
import { useLenis } from "lenis/react";

interface Spring {
  x: number;
  v: number;
}

interface CardSnapshot {
  index: number;
  el: HTMLElement;
  top: number;
  bottom: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function stepSpring(s: Spring, target: number, omega: number, zeta: number, dt: number): boolean {
  const disp = s.x - target;
  if (Math.abs(disp) < 0.04 && Math.abs(s.v) < 0.4) {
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

function resetCardStyles(el: HTMLElement) {
  if (el.style.transform) el.style.transform = "";
  if (el.style.opacity) el.style.opacity = "";
  if (el.style.willChange) el.style.willChange = "";
}

/**
 * Applies iMessage-like per-bubble elastic scroll inertia and viewport-edge rise/focus
 * to a list of verse card elements. Uses IntersectionObserver + batched reads/writes
 * and on-demand will-change so Safari, mobile, and desktop stay smooth across long lists.
 */
export function useScrollMessageEffect(itemCount: number) {
  const cardsRef = useRef<(HTMLElement | null)[]>([]);
  const indexMapRef = useRef(new WeakMap<Element, number>());
  const visibleSetRef = useRef(new Set<number>());
  const cardSpringsRef = useRef<Spring[]>([]);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const stateRef = useRef({
    smoothVel: 0,
    lastScrollY: 0,
    lastEventTime: 0,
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
        ? Math.min(0.032, Math.max(0.004, (now - state.lastFrameTime) / 1000))
        : 1 / 60;
      state.lastFrameTime = now;

      // Measure actual frame-rate-independent scroll velocity (smooth on 60Hz/120Hz Safari, mobile, desktop)
      const currentY = window.scrollY;
      const deltaY = currentY - state.lastScrollY;
      state.lastScrollY = currentY;

      if (Math.abs(deltaY) > 0.05) {
        state.lastEventTime = now;
      }

      const instantVel = now - state.lastEventTime > 52 ? 0 : clamp(deltaY / dt, -2400, 2400);
      const blend = Math.min(1, dt * 22);
      state.smoothVel += (instantVel - state.smoothVel) * blend;
      if (Math.abs(state.smoothVel) < 0.5 && instantVel === 0) {
        state.smoothVel = 0;
      }

      const vh = window.visualViewport?.height || window.innerHeight || 800;
      const vw = window.innerWidth || 1024;
      const isMobile = vw < 640;
      const halfVh = vh * 0.5;
      const dir = state.smoothVel >= 0 ? 1 : -1;
      const maxElastic = isMobile ? 19 : 25;
      const maxShift = isMobile ? 25 : 32;
      let anyMoving = Math.abs(state.smoothVel) > 0.5 || Math.abs(deltaY) > 0.05;

      // Pass 1: Batch all DOM geometry reads before any style writes (prevents Safari/WebKit layout thrashing)
      const snapshots: CardSnapshot[] = [];
      const indicesToMeasure =
        visibleSetRef.current.size > 0
          ? Array.from(visibleSetRef.current)
          : cardsRef.current.map((_, idx) => idx);

      for (let k = 0; k < indicesToMeasure.length; k++) {
        const i = indicesToMeasure[k];
        const el = cardsRef.current[i];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        snapshots.push({
          index: i,
          el,
          top: rect.top,
          bottom: rect.bottom,
          height: rect.height,
        });
      }

      // Pass 2: Step springs and batch all GPU-composited style writes
      for (let k = 0; k < snapshots.length; k++) {
        const { index: i, el, top, bottom, height } = snapshots[k];
        const spring = (cardSpringsRef.current[i] ??= { x: 0, v: 0 });

        if (bottom < -240 || top > vh + 240) {
          spring.x = 0;
          spring.v = 0;
          resetCardStyles(el);
          continue;
        }

        const centerY = top + height * 0.5;
        const norm = clamp((centerY - halfVh) / halfVh, -1.2, 1.2);

        // Leading-edge bubbles stretch slightly more than trailing bubbles like iMessage's elastic tether
        const posWeight = 0.55 + (dir * norm + 1) * 0.45;
        const targetElastic = clamp(
          (state.smoothVel / 560) * (isMobile ? 11.5 : 14.5) * posWeight,
          -maxElastic,
          maxElastic,
        );

        const cardMoving = stepSpring(spring, targetElastic, 14.8, 0.38, dt);
        if (cardMoving) anyMoving = true;

        // Smooth iOS-style entrance/exit focus near viewport edges
        const bottomEdge = clamp((top - vh * 0.78) / (vh * 0.22), 0, 1);
        const topEdge = clamp((vh * 0.14 - bottom) / (vh * 0.2), 0, 1);
        const edge = Math.max(bottomEdge, topEdge);

        const liftY = bottomEdge * (isMobile ? 14 : 18) - topEdge * (isMobile ? 8 : 11);
        const totalY = clamp(spring.x + liftY, -maxShift, maxShift);
        const scale = 1 - edge * (isMobile ? 0.042 : 0.05);
        const opacity = 1 - edge * (isMobile ? 0.34 : 0.4);

        const hasTransform = Math.abs(totalY) >= 0.05 || Math.abs(scale - 1) >= 0.0005;
        const hasOpacity = Math.abs(opacity - 1) >= 0.005;

        if (hasTransform || hasOpacity) {
          if (el.style.willChange !== "transform, opacity") {
            el.style.willChange = "transform, opacity";
          }
        } else if (el.style.willChange && !anyMoving) {
          el.style.willChange = "";
        }

        if (!hasTransform) {
          if (el.style.transform) el.style.transform = "";
        } else {
          el.style.transform = `translate3d(0, ${totalY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        }

        if (!hasOpacity) {
          if (el.style.opacity) el.style.opacity = "";
        } else {
          el.style.opacity = opacity.toFixed(3);
        }
      }

      if (anyMoving) {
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

  useLenis(() => {
    scheduleFrame();
  }, [scheduleFrame]);

  useEffect(() => {
    const state = stateRef.current;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    state.reducedMotion = mq.matches;
    state.lastScrollY = window.scrollY;

    const io = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const idx = indexMapRef.current.get(entry.target);
          if (idx === undefined) continue;
          if (entry.isIntersecting) {
            visibleSetRef.current.add(idx);
          } else {
            visibleSetRef.current.delete(idx);
            const spring = cardSpringsRef.current[idx];
            if (spring) {
              spring.x = 0;
              spring.v = 0;
            }
            resetCardStyles(entry.target as HTMLElement);
          }
        }
      },
      { rootMargin: "240px 0px" },
    );
    observerRef.current = io;

    for (let i = 0; i < cardsRef.current.length; i++) {
      const el = cardsRef.current[i];
      if (el) io.observe(el);
    }

    const onMotionChange = () => {
      state.reducedMotion = mq.matches;
      if (mq.matches) {
        if (state.rafId) cancelAnimationFrame(state.rafId);
        state.rafId = 0;
        state.smoothVel = 0;
        for (let i = 0; i < cardsRef.current.length; i++) {
          const el = cardsRef.current[i];
          if (cardSpringsRef.current[i]) {
            cardSpringsRef.current[i].x = 0;
            cardSpringsRef.current[i].v = 0;
          }
          if (el) resetCardStyles(el);
        }
      } else {
        state.lastScrollY = window.scrollY;
        scheduleFrame();
      }
    };

    mq.addEventListener("change", onMotionChange);
    window.addEventListener("scroll", scheduleFrame, { passive: true });
    window.addEventListener("resize", scheduleFrame, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleFrame, { passive: true });
    scheduleFrame();

    return () => {
      io.disconnect();
      observerRef.current = null;
      mq.removeEventListener("change", onMotionChange);
      window.removeEventListener("scroll", scheduleFrame);
      window.removeEventListener("resize", scheduleFrame);
      window.visualViewport?.removeEventListener("resize", scheduleFrame);
      if (state.rafId) cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    };
  }, [scheduleFrame]);

  useEffect(() => {
    cardsRef.current.length = itemCount;
    cardSpringsRef.current.length = itemCount;
    for (const idx of Array.from(visibleSetRef.current)) {
      if (idx >= itemCount) visibleSetRef.current.delete(idx);
    }
    stateRef.current.lastScrollY = window.scrollY;
    scheduleFrame();
  }, [itemCount, scheduleFrame]);

  return useCallback(
    (index: number) => (el: HTMLElement | null) => {
      const prev = cardsRef.current[index];
      if (prev && prev !== el) {
        observerRef.current?.unobserve(prev);
        indexMapRef.current.delete(prev);
        visibleSetRef.current.delete(index);
      }
      cardsRef.current[index] = el;
      if (el) {
        indexMapRef.current.set(el, index);
        observerRef.current?.observe(el);
      }
    },
    [],
  );
}
