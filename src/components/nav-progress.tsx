"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/** Call before a programmatic router.push() to show the top progress bar. */
export function startNavProgress() {
  window.dispatchEvent(new Event("nav-progress:start"));
}

/**
 * Slim progress bar at the top of the page. Starts the moment an internal link is clicked
 * (so every click gets instant feedback) and completes when the new route renders.
 */
export function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const start = () => {
      if (timer.current) clearTimeout(timer.current);
      setState("loading");
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const href = a.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      start();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("nav-progress:start", start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("nav-progress:start", start);
    };
  }, []);

  useEffect(() => {
    setState((s) => (s === "loading" ? "done" : s));
    timer.current = setTimeout(() => setState("idle"), 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [pathname]);

  if (state === "idle") return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-[3px]">
      <div
        className="h-full origin-left bg-sand-400 shadow-[0_0_8px_rgba(200,180,138,0.8)]"
        style={
          state === "loading"
            ? { animation: "nav-progress 8s cubic-bezier(0.1, 0.7, 0.2, 1) forwards" }
            : { transform: "scaleX(1)", opacity: 0, transition: "transform 200ms ease-out, opacity 300ms 150ms" }
        }
      />
    </div>
  );
}
