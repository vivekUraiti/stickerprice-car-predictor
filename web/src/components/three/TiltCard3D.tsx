"use client";

import * as React from "react";
import { useRef } from "react";
import { useReducedMotion } from "motion/react";

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  disabled?: boolean;
}

/**
 * Lightweight GPU-composited micro-tilt card with subtle cursor-tracking paper sheen.
 * Active on desktop mouse hover only; automatically disabled on touch and reduced-motion.
 */
export function TiltCard3D({
  children,
  className = "",
  maxTilt = 3,
  disabled = false,
}: TiltCard3DProps) {
  const reduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef({ rx: 0, ry: 0, sx: 50, sy: 50, opacity: 0 });

  const flush = () => {
    rafRef.current = null;
    const card = cardRef.current;
    const sheen = sheenRef.current;
    if (!card) return;
    const { rx, ry, sx, sy, opacity } = pendingRef.current;
    card.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (sheen) {
      sheen.style.opacity = opacity.toFixed(2);
      sheen.style.background = `radial-gradient(420px circle at ${sx.toFixed(1)}% ${sy.toFixed(1)}%, rgba(255,255,255,0.22), rgba(255,255,255,0) 65%)`;
    }
  };

  const schedule = () => {
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(flush);
    }
  };

  const active = !disabled && !reduced;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || e.pointerType !== "mouse") return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    card.style.transition = "transform 110ms cubic-bezier(0.22, 1, 0.36, 1)";
    pendingRef.current = {
      rx: (0.5 - py) * maxTilt * 2,
      ry: (px - 0.5) * maxTilt * 2,
      sx: px * 100,
      sy: py * 100,
      opacity: 1,
    };
    schedule();
  };

  const handlePointerLeave = () => {
    if (!active) return;
    const card = cardRef.current;
    if (card) {
      card.style.transition = "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)";
    }
    pendingRef.current = { rx: 0, ry: 0, sx: 50, sy: 50, opacity: 0 };
    schedule();
  };

  React.useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  if (!active) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative will-change-transform ${className}`}
      style={{ transformStyle: "preserve-3d" }}
    >
      {children}
      <div
        ref={sheenRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 rounded-[2px] opacity-0 transition-opacity duration-300"
      />
    </div>
  );
}
