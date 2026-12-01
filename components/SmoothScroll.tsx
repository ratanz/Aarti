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
  // Enable Lenis on mobile touch devices using Lenis's built-in defaults
  // (syncTouchLerp: 0.075, touchInertiaExponent: 1.7, touchMultiplier: 1)
  syncTouch: true,
  stopInertiaOnNavigate: true,
};

export default function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      {children}
    </ReactLenis>
  );
}
