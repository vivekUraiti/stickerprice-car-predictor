"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { ExternalLink, ImageOff } from "lucide-react";
import type { CarPhotoResponse } from "@/lib/carPhotoClient";
import { TiltCard3D } from "@/components/three/TiltCard3D";

interface CarPhotoFrameProps {
  make?: string | null;
  model?: string | null;
  year?: number | null;
  photo: CarPhotoResponse | null;
  loading: boolean;
  onSwitchTo3D: () => void;
  className?: string;
  compact?: boolean;
  highlightBorder?: boolean;
  bayLabel?: string;
}

export function CarPhotoFrame({
  make,
  model,
  year,
  photo,
  loading,
  onSwitchTo3D,
  className = "h-[250px] w-full sm:h-[310px]",
  compact = false,
  highlightBorder = false,
  bayLabel,
}: CarPhotoFrameProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgLoaded(false);
    setImgError(false);
  }, [photo?.imageUrl]);

  const titleLabel = [year, make, model].filter(Boolean).join(" ") || "Selected vehicle";
  const showImage = Boolean(photo?.found && photo.imageUrl && !imgError);
  const showFallback = !loading && !showImage;

  const creditSource =
    photo?.source === "wikipedia" ? "Wikipedia" : "Wikimedia Commons";
  const licenseLabel = photo?.license || "CC";

  return (
    <TiltCard3D maxTilt={2.5} className={`w-full ${className}`}>
      <div
        className={`relative h-full w-full overflow-hidden rounded-[2px] border bg-subtle/60 ${
          highlightBorder ? "border-accent ring-1 ring-accent/40" : "border-hairline"
        }`}
      >
        {/* Corner blueprint crop ticks */}
        <span
          aria-hidden="true"
          className="font-mono-spec pointer-events-none absolute left-2 top-1.5 z-20 text-[11px] leading-none text-[var(--press-crop)]"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-spec pointer-events-none absolute right-2 top-1.5 z-20 text-[11px] leading-none text-[var(--press-crop)]"
        >
          +
        </span>

        {bayLabel && (
          <span className="font-mono-spec absolute left-2.5 top-2.5 z-20 rounded-[2px] border border-[#FAFBFC]/25 bg-[#181D22]/85 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.08em] text-[#FAFBFC] backdrop-blur-sm">
            {bayLabel}
          </span>
        )}

        {/* Loading blueprint shimmer skeleton */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="press-grid-bg flex h-full w-full flex-col items-center justify-center gap-2.5 px-4"
          >
            <div className="h-2.5 w-32 animate-pulse rounded-[2px] bg-hairline" />
            <div className="font-mono-spec text-[10px] font-medium uppercase tracking-[0.12em] text-ink-muted">
              Fetching public photo · {titleLabel}
            </div>
          </div>
        )}

        {/* Real exterior photo */}
        {showImage && photo?.imageUrl && (
          <>
            {!imgLoaded && (
              <div
                aria-hidden="true"
                className="press-grid-bg absolute inset-0 animate-pulse bg-subtle/80"
              />
            )}
            <img
              src={photo.imageUrl}
              alt={`${titleLabel} exterior photograph`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setImgLoaded(true)}
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover object-center transition-opacity duration-300 ${
                imgLoaded ? "opacity-100" : "opacity-0"
              }`}
            />

            {/* Crisp monospaced attribution bottom bar */}
            <div className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-[#181D22]/88 px-3 py-2 text-[#FAFBFC] backdrop-blur-sm">
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-mono-spec truncate text-[10px] font-semibold uppercase tracking-[0.06em]">
                  {titleLabel}
                </span>
                <span
                  className={`font-mono-spec shrink-0 rounded-[2px] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.06em] ${
                    photo.exactYearMatch
                      ? "bg-[#00664F] text-[#FAFBFC]"
                      : "bg-[#FAFBFC]/15 text-[#E4E7EB]"
                  }`}
                >
                  {photo.exactYearMatch ? "Exact Year" : "Model Reference"}
                </span>
              </div>

              {photo.pageUrl ? (
                <a
                  href={photo.pageUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="font-mono-spec inline-flex shrink-0 items-center gap-1 text-[9px] uppercase tracking-[0.05em] text-[#CBD2D9] underline-offset-2 transition-colors hover:text-[#F5C518] hover:underline"
                >
                  <span>
                    {creditSource} · {licenseLabel}
                  </span>
                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-mono-spec shrink-0 text-[9px] uppercase tracking-[0.05em] text-[#CBD2D9]">
                  {creditSource} · {licenseLabel}
                </span>
              )}
            </div>
          </>
        )}

        {/* Graceful unavailable / error state */}
        {showFallback && (
          <div className="press-grid-bg flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
            <ImageOff className="h-5 w-5 text-ink-muted" aria-hidden="true" />
            <div className="space-y-1">
              <p
                className={`font-mono-spec uppercase tracking-[0.06em] text-ink ${
                  compact ? "text-[10px]" : "text-[11px]"
                }`}
              >
                No public photo found for this trim — showing 3D spec
              </p>
              <p className="font-mono-spec text-[10px] text-ink-muted">{titleLabel}</p>
            </div>
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="font-mono-spec inline-flex min-h-8 items-center rounded-[2px] border border-frame bg-surface px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-ink transition-colors hover:bg-ink hover:text-canvas"
            >
              Switch to 3D Studio
            </button>
          </div>
        )}
      </div>
    </TiltCard3D>
  );
}
