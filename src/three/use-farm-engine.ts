"use client";

import { useEffect, useRef, useState } from "react";
import type { EngineEvent, FarmEngine, Quality } from "./engine";

export type EngineStatus = "idle" | "loading" | "ready" | "failed";

export type FarmSceneConfig = {
  seed: number;
  varieties: string[];
  nameAr: string;
  nameEn: string;
  qr?: boolean[][];
  qrCaption?: string;
  /** Time of day to open on, 0 (first light) to 1 (night). */
  time: number;
};

function detectQuality(): Quality {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return coarse || window.innerWidth < 820 || cores <= 4 || memory <= 4 ? "low" : "high";
}

/**
 * Mount the farm engine on a canvas. The 3D code is loaded only in the
 * browser, after the page is interactive, and is paused whenever the canvas is
 * off screen or the tab is hidden.
 */
export function useFarmEngine(config: FarmSceneConfig, onEvent: (event: EngineEvent) => void) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<FarmEngine | null>(null);
  const handler = useRef(onEvent);
  const [status, setStatus] = useState<EngineStatus>("idle");
  handler.current = onEvent;

  // The scene is built once per farm; later prop changes go through the engine.
  const initial = useRef(config);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let engine: FarmEngine | null = null;
    let visible = true;

    const sync = () => {
      if (!engine) return;
      if (visible && !document.hidden) engine.start();
      else engine.stop();
    };

    const build = async () => {
      try {
        const { FarmEngine: Engine } = await import("./engine");
        if (cancelled) return;
        engine = new Engine({
          canvas,
          ...initial.current,
          quality: detectQuality(),
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onEvent: (event) => handler.current(event),
        });
        engineRef.current = engine;
        if (process.env.NODE_ENV !== "production") {
          (window as unknown as { __farm?: FarmEngine }).__farm = engine;
        }
        sync();
        setStatus("ready");
      } catch (error) {
        console.warn("[mahsool] 3D farm unavailable:", error);
        if (!cancelled) setStatus("failed");
      }
    };

    setStatus("loading");
    const timer = window.setTimeout(() => void build(), 80);

    const observer = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        sync();
      },
      { threshold: 0.01 },
    );
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  return { canvasRef, engineRef, status };
}
