"use client";

import React from "react";
import { ReactLenis } from "lenis/react";
import "lenis/dist/lenis.css";

interface SmoothScrollProps {
  children: React.ReactNode;
}

const LENIS_OPTIONS = {
  // Desktop wheel smoothing (unchanged)
  lerp: 0.08,
  duration: 1.2,
  smoothWheel: true,
  wheelMultiplier: 1,
  // Mobile touch smoothing: responsive drag with balanced inertial glide
  syncTouch: true,
  syncTouchLerp: 0.07,
  touchInertiaExponent: 1.55,
  touchMultiplier: 1.2,
  stopInertiaOnNavigate: true,
};

export default function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      {children}
    </ReactLenis>
  );
}
