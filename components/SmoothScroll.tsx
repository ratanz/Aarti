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
  // Mobile touch smoothing: 1:1 finger tracking with gentle inertial glide
  syncTouch: true,
  syncTouchLerp: 0.06,
  touchInertiaExponent: 1.4,
  touchMultiplier: 1,
  stopInertiaOnNavigate: true,
};

export default function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      {children}
    </ReactLenis>
  );
}
