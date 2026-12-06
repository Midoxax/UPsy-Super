import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";
import { useLocation } from "@/lib/router-compat";
import { stripLocalePrefix } from "@/lib/i18n/utils";

/**
 * Pages that are tools rather than reading: dashboards, portals, forms.
 * They keep the browser's own scrolling. Smoothed wheel scrolling lags behind
 * content that loads in and changes height, and it fights the scrollable
 * lists and tab bars inside panels.
 */
const APP_AREA =
  /^\/(dashboard|my-space|admin|league|inbox|notifications|exams|athlete-hub|ops|crew|center|session|intake|booking|apply|campaign-desk)(\/|$)/;

const isAppArea = (pathname: string) =>
  APP_AREA.test(stripLocalePrefix(pathname));

/**
 * Lenis smooth scroll — drives the "Breath" cadence on the reading pages.
 * Honors prefers-reduced-motion (skips initialization).
 */
const SmoothScrollProvider = ({ children }: { children: ReactNode }) => {
  const appArea = isAppArea(useLocation().pathname);

  useEffect(() => {
    if (typeof window === "undefined" || appArea) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.2,
      // Let a list, dropdown or dialog under the pointer scroll itself
      // instead of the page.
      allowNestedScroll: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [appArea]);

  return <>{children}</>;
};

export default SmoothScrollProvider;
