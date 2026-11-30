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
  // Mobile touch smoothing: smooth drag with longer, silkier inertial glide
  syncTouch: true,
  syncTouchLerp: 0.05,
  touchInertiaExponent: 1.75,
  touchMultiplier: 1.3,
  stopInertiaOnNavigate: true,
};

export default function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      {children}
    </ReactLenis>
  );
}
