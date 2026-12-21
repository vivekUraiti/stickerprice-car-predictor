"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  AnimatePresence,
  m,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useMarket } from "@/lib/MarketContext";
import type { InsightsData, MetricsData } from "@/lib/types";
import { InspectionChamber } from "./InspectionChamber";
import { StaticStoryFallback } from "./StaticStoryFallback";
import {
  type StoryModelData,
  type TelemetryChip,
  buildStoryModelData,
} from "./storyData";

interface ScrollStoryCanvas2DProps {
  insights: InsightsData | null;
  metrics: MetricsData | null;
}

function TelemetryChipRow({ chips }: { chips: TelemetryChip[] }) {
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      {chips.map((chip) => {
        const toneClasses =
          chip.tone === "accent"
            ? "border-accent/45 bg-accent/10 text-accent-text"
            : chip.tone === "signal"
              ? "border-signal/60 bg-signal/15 text-ink"
              : chip.tone === "danger"
                ? "border-danger/45 bg-danger/10 text-danger"
                : "border-hairline bg-surface text-ink";

        return (
          <div
            key={`${chip.label}-${chip.value}`}
            className={`inline-flex items-baseline gap-1.5 rounded-[2px] border px-2.5 py-1 font-mono-spec text-[11px] leading-none ${toneClasses}`}
          >
            <span className="text-[9.5px] font-semibold uppercase tracking-[0.08em] opacity-75">
              {chip.label}
            </span>
            <span className="font-bold">{chip.value}</span>
          </div>
        );
      })}
    </div>
  );
}

function DesktopPinnedStory({
  data,
}: {
  data: StoryModelData;
}) {
  const containerRef = useRef<HTMLElement>(null);
  const [stageFloat, setStageFloat] = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Unconditional <section ref={containerRef}> below ensures useScroll is always hydrated
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 28,
    mass: 0.25,
  });

  useEffect(() => {
    const unsub = smoothProgress.on("change", (p) => {
      const f = Math.max(0, Math.min(4, p * 4));
      setStageFloat(f);
      const idx = Math.max(0, Math.min(4, Math.round(f)));
      setActiveStage((prev) => (prev === idx ? prev : idx));
    });
    return () => unsub();
  }, [smoothProgress]);

  const jumpToStage = useCallback((index: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const sectionTop = rect.top + window.scrollY;
    const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
    const targetProgress = Math.max(0, Math.min(1, index / 4));
    const targetY = sectionTop + scrollable * targetProgress;
    window.scrollTo({ top: targetY, behavior: "smooth" });
  }, []);

  const currentBeat = data.beats[activeStage] ?? data.beats[0];

  return (
    <section
      ref={containerRef}
      aria-label="How raw listings become a calibrated estimate"
      className="relative hidden h-[340svh] border-y border-hairline bg-canvas lg:block"
    >
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] w-full items-center">
        <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-8 px-6 lg:px-8">
          {/* Left: Dark Architectural Inspection Chamber */}
          <div className="col-span-7">
            <InspectionChamber
              stageFloat={stageFloat}
              activeStage={activeStage}
              data={data}
              market={data.market}
              isVisible={isVisible && isDesktop}
            />
          </div>

          {/* Right: Interactive 5-Stage Vertical Step Rail + Editorial Copy */}
          <div className="col-span-5 flex items-center gap-5">
            {/* Vertical Interactive Step Rail */}
            <nav
              aria-label="Inspection stages"
              className="relative flex shrink-0 flex-col gap-1.5 border-l border-hairline pl-3"
            >
              {/* Animated active indicator bar */}
              <m.div
                aria-hidden="true"
                className="pointer-events-none absolute -left-[1.5px] top-0 h-9 w-[3px] rounded-[1px] bg-accent will-change-transform"
                animate={{ y: activeStage * 42 }}
                transition={{ type: "spring", stiffness: 320, damping: 30 }}
              />
              {data.beats.map((beat, idx) => {
                const isActive = idx === activeStage;
                return (
                  <button
                    key={beat.index}
                    type="button"
                    onClick={() => jumpToStage(idx)}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={`Jump to stage ${beat.index}: ${beat.shortLabel}`}
                    className={`group flex h-9 items-center gap-2 rounded-[2px] px-2 text-left font-mono-spec text-[11px] transition-colors ${
                      isActive
                        ? "bg-subtle font-bold text-accent-text"
                        : "text-ink-muted hover:bg-subtle/60 hover:text-ink"
                    }`}
                  >
                    <span>{beat.index}</span>
                  </button>
                );
              })}
            </nav>

            {/* Editorial Readout Column */}
            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait" initial={false}>
                <m.div
                  key={`${data.market}-${currentBeat.index}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-3"
                >
                  <div className="flex items-baseline gap-2.5">
                    <span className="font-display text-4xl font-black leading-none tracking-[-0.04em] text-accent-text">
                      {currentBeat.index}
                    </span>
                    <span className="font-mono-spec text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                      / 05 · {currentBeat.shortLabel}
                    </span>
                  </div>

                  {/* Hairline precision caliper rule */}
                  <div className="flex items-center gap-2" aria-hidden="true">
                    <span className="h-2.5 w-[1.5px] bg-accent-text" />
                    <div className="relative h-[1.5px] w-44 overflow-hidden bg-hairline">
                      <m.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: (activeStage + 1) / 5 }}
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full w-full origin-left bg-accent-text will-change-transform"
                      />
                    </div>
                    <span className="h-2.5 w-[1.5px] bg-accent-text" />
                  </div>

                  <h2 className="font-display text-3xl font-black leading-[1.08] tracking-[-0.03em] text-ink xl:text-[34px]">
                    {currentBeat.title}
                  </h2>

                  <div className="font-mono-spec text-2xl font-bold tracking-[-0.02em] text-accent-text">
                    {currentBeat.metric}
                  </div>

                  <p className="prose-measure text-sm leading-relaxed text-ink-muted">
                    {currentBeat.detail}
                  </p>

                  <TelemetryChipRow chips={currentBeat.chips} />
                </m.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function MobileInspectionStory({ data }: { data: StoryModelData }) {
  const [activeStage, setActiveStage] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.01 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const currentBeat = data.beats[activeStage] ?? data.beats[0];

  return (
    <section
      ref={sectionRef}
      aria-label="How raw listings become a calibrated estimate"
      className="border-y border-hairline bg-canvas py-8 pb-12 lg:hidden"
    >
      <div className="mx-auto max-w-2xl space-y-4 px-4 sm:px-6">
        {/* Compact section label + 5-stage tab bar */}
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-spec text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
            Inspection Chamber · 01–05
          </span>
          <span className="font-mono-spec text-[10px] font-semibold uppercase tracking-[0.08em] text-accent-text">
            {currentBeat.shortLabel}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Inspection stages"
          className="grid grid-cols-5 gap-1.5"
        >
          {data.beats.map((beat, idx) => {
            const isActive = idx === activeStage;
            return (
              <button
                key={beat.index}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => setActiveStage(idx)}
                className={`flex min-h-11 items-center justify-center rounded-[2px] border font-mono-spec text-xs font-bold transition-colors active:scale-[0.98] ${
                  isActive
                    ? "border-accent bg-accent text-accent-ink"
                    : "border-hairline bg-surface text-ink-muted hover:border-frame hover:text-ink"
                }`}
              >
                {beat.index}
              </button>
            );
          })}
        </div>

        {/* Compact Dark Inspection Chamber */}
        <InspectionChamber
          stageFloat={activeStage}
          activeStage={activeStage}
          data={data}
          market={data.market}
          compact
          isVisible={isVisible}
        />

        {/* Stacked Editorial Readout Card */}
        <div className="rounded-[2px] border border-hairline bg-surface p-4 sm:p-5">
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={`${data.market}-mob-${currentBeat.index}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-2.5"
            >
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-black leading-none text-accent-text">
                  {currentBeat.index}
                </span>
                <span className="font-mono-spec text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
                  / 05 · {currentBeat.shortLabel}
                </span>
              </div>

              <h2 className="font-display text-xl font-black leading-tight tracking-[-0.02em] text-ink sm:text-2xl">
                {currentBeat.title}
              </h2>

              <div className="font-mono-spec text-lg font-bold text-accent-text sm:text-xl">
                {currentBeat.metric}
              </div>

              <p className="text-sm leading-relaxed text-ink-muted">
                {currentBeat.detail}
              </p>

              <TelemetryChipRow chips={currentBeat.chips} />
            </m.div>
          </AnimatePresence>

          {/* Prev / Next touch controls */}
          <div className="mt-4 flex items-center justify-between gap-2 border-t border-hairline pt-3">
            <button
              type="button"
              onClick={() => setActiveStage((s) => Math.max(0, s - 1))}
              disabled={activeStage === 0}
              className="inline-flex min-h-10 items-center gap-1 rounded-[2px] border border-hairline bg-subtle px-3 font-mono-spec text-[11px] font-semibold uppercase text-ink transition-opacity disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="font-mono-spec text-[10px] text-ink-muted">
              Stage {currentBeat.index} of 05
            </span>
            <button
              type="button"
              onClick={() => setActiveStage((s) => Math.min(4, s + 1))}
              disabled={activeStage === 4}
              className="inline-flex min-h-10 items-center gap-1 rounded-[2px] border border-frame bg-accent px-3 font-mono-spec text-[11px] font-bold uppercase text-accent-ink transition-opacity disabled:opacity-35"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ScrollStoryCanvas2D({ insights, metrics }: ScrollStoryCanvas2DProps) {
  const { market } = useMarket();
  const reduced = useReducedMotion();

  const data = useMemo(
    () => buildStoryModelData(insights, metrics, market),
    [insights, metrics, market]
  );

  if (reduced) {
    return <StaticStoryFallback insights={insights} metrics={metrics} />;
  }

  return (
    <>
      <DesktopPinnedStory data={data} />
      <MobileInspectionStory data={data} />
    </>
  );
}
