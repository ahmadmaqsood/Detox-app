import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/**
 * Smooth, Fabric-safe animation loop hook returning normalized phase [0, 1).
 * Automatically respects OS reduced-motion preference and pauses cleanly.
 */
export function useLoopPhase(
  periodMs: number,
  paused = false,
  fps = 30,
): number {
  const [phase, setPhase] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) => {
      setReduceMotion(Boolean(v));
    });
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (paused || reduceMotion || periodMs <= 0) return;
    let rafId = 0;
    let lastDraw = 0;
    const minInterval = 1000 / Math.max(10, fps);
    const start = Date.now();

    const tick = () => {
      const now = Date.now();
      if (now - lastDraw >= minInterval) {
        lastDraw = now;
        const p = ((now - start) % periodMs) / periodMs;
        setPhase(p);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [periodMs, paused, fps, reduceMotion]);

  return reduceMotion ? 0.35 : phase;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

