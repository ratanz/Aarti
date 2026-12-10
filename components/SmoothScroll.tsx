"use client";

import React, { useEffect } from "react";
import type Lenis from "lenis";
import { ReactLenis, useLenis } from "lenis/react";
import "lenis/dist/lenis.css";

interface SmoothScrollProps {
  children: React.ReactNode;
}

const LENIS_OPTIONS = {
  lerp: 0.08,
  duration: 1.2,
  smoothWheel: true,
  wheelMultiplier: 1,
  // Keep native touch scrolling on mobile devices
  syncTouch: false,
};

function LenisBridge() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    const win = window as unknown as { __lenis?: Lenis };
    win.__lenis = lenis;
    window.dispatchEvent(new CustomEvent("lenis:ready", { detail: lenis }));
    return () => {
      if (win.__lenis === lenis) {
        delete win.__lenis;
      }
    };
  }, [lenis]);

  return null;
}

export default function SmoothScroll({ children }: SmoothScrollProps) {
  return (
    <ReactLenis root options={LENIS_OPTIONS}>
      <LenisBridge />
      {children}
    </ReactLenis>
  );
}
