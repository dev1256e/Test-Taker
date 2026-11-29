"use client";

import { useEffect, useState } from "react";

/** iPhone / iPad (iPadOS 13+ reports itself as a Mac, but with touch points). */
export function isAppleTouch(): boolean {
  if (typeof navigator === "undefined") return false;
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/** Phones and tablets, where Monaco's editor works badly with on-screen keyboards. */
export function isTouchFirst(): boolean {
  if (typeof window === "undefined") return false;
  if (isAppleTouch()) return true;
  try {
    return window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/**
 * Whether the test can require fullscreen. iPadOS Safari exits fullscreen as soon as the
 * keyboard opens, so it can't be required there (Android Chrome is fine).
 */
export function canEnforceFullscreen(): boolean {
  if (typeof document === "undefined") return false;
  return !!document.fullscreenEnabled && !isAppleTouch();
}

/** Reads a browser-only value after mount (renders `fallback` on the server and first paint). */
export function useClientValue<T>(read: () => T, fallback: T): T {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    setValue(read());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}
