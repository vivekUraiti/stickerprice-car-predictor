"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { useMarket } from "@/lib/MarketContext";
import { withMarketHref } from "@/lib/share";
import { RouteProgressBar, ScrollSpecRule } from "@/components/motion";
import { MarketSwitcher } from "./MarketSwitcher";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "/estimate", label: "Estimate", idx: "01" },
  { href: "/what-if", label: "What If", idx: "02" },
  { href: "/compare", label: "Compare", idx: "03" },
  { href: "/insights", label: "Insights", idx: "04" },
  { href: "/model", label: "Model", idx: "05" },
  { href: "/method", label: "Method", idx: "06" },
];

export function Header() {
  const pathname = usePathname();
  const { market, isRussia } = useMarket();
  const reduced = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <Link
          href={withMarketHref("/", market)}
          className="font-display inline-flex min-h-11 shrink-0 items-center gap-2 text-sm font-black tracking-[-0.03em] text-ink sm:gap-2.5 sm:text-lg"
          onClick={() => setMenuOpen(false)}
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border-2 border-frame bg-accent text-xs font-black text-accent-ink"
          >
            {isRussia ? "ПТС" : "SP"}
          </span>
          <span className="hidden xs:inline sm:inline">STICKERPRICE</span>
          <span className="font-mono-spec hidden rounded-[2px] border border-hairline bg-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted xl:inline-block">
            {isRussia ? "RU · RUB" : "US · USD"}
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={withMarketHref(link.href, market)}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex min-h-10 items-center rounded-[2px] px-2.5 text-sm font-medium transition-colors xl:px-3 ${
                  active ? "text-canvas" : "text-ink-muted hover:text-ink"
                }`}
              >
                {active && (
                  <m.span
                    layoutId="nav-active-pill"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                    className="absolute inset-x-0.5 inset-y-1 -z-10 rounded-[2px] bg-ink"
                  />
                )}
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <MarketSwitcher layoutNamespace="navbar" />
          <ThemeToggle />
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={{ duration: 0.12 }}
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-[2px] border border-hairline bg-surface text-ink hover:border-frame lg:hidden"
          >
            {menuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </m.button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <>
            <m.div
              key="mobile-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0 : 0.18 }}
              onClick={() => setMenuOpen(false)}
              className="fixed inset-x-0 bottom-0 top-16 z-30 bg-ink/40 lg:hidden"
              aria-hidden="true"
            />
            <m.nav
              key="mobile-drawer"
              id="mobile-nav"
              aria-label="Mobile navigation"
              initial={reduced ? false : { opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? undefined : { opacity: 0, y: -10 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 380, damping: 32 }
              }
              className="absolute inset-x-0 top-16 z-40 border-b-2 border-frame bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-xl lg:hidden"
            >
              <div className="mb-3 flex items-center justify-between border-b border-hairline pb-3">
                <span className="font-mono-spec text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Active Market
                </span>
                <MarketSwitcher layoutNamespace="drawer" />
              </div>

              <ul className="divide-y divide-hairline">
                <li>
                  <Link
                    href={withMarketHref("/", market)}
                    aria-current={pathname === "/" ? "page" : undefined}
                    onClick={() => setMenuOpen(false)}
                    className={`flex min-h-11 items-center justify-between py-2.5 text-base font-semibold ${
                      pathname === "/" ? "text-accent-text" : "text-ink"
                    }`}
                  >
                    <span>Home</span>
                    <span className="font-mono-spec text-xs text-ink-muted">00</span>
                  </Link>
                </li>
                {NAV_LINKS.map((link) => {
                  const active = pathname === link.href;
                  return (
                    <li key={link.href}>
                      <Link
                        href={withMarketHref(link.href, market)}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-11 items-center justify-between py-2.5 text-base font-semibold ${
                          active ? "text-accent-text" : "text-ink"
                        }`}
                      >
                        <span>{link.label}</span>
                        <span className="font-mono-spec text-xs text-ink-muted">
                          {link.idx}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex flex-col gap-2.5 border-t border-hairline pt-4">
                <Link
                  href={withMarketHref("/estimate", market)}
                  onClick={() => setMenuOpen(false)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[2px] bg-accent px-4 text-sm font-semibold text-accent-ink transition-opacity hover:opacity-90"
                >
                  {isRussia ? "Open ПТС Estimator (₽)" : "Estimate Now ($)"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <ThemeToggle showLabel className="w-full" />
              </div>
            </m.nav>
          </>
        )}
      </AnimatePresence>
      <ScrollSpecRule />
      <RouteProgressBar />
    </header>
  );
}
