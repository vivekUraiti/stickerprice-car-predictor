"use client";

import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import * as THREE from "three";

let cachedWebglSupport: boolean | null = null;

function checkWebglSupport(): boolean {
  if (typeof window === "undefined") return false;
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    cachedWebglSupport = Boolean(gl);
  } catch {
    cachedWebglSupport = false;
  }
  return cachedWebglSupport;
}

export interface PointerRefState {
  x: number;
  y: number;
}

interface StudioCanvasProps {
  children:
    | React.ReactNode
    | ((ctx: {
        pointerRef: React.MutableRefObject<PointerRefState>;
        invalidateRef: React.MutableRefObject<(() => void) | null>;
        isTouch: boolean;
      }) => React.ReactNode);
  className?: string;
  cameraPosition?: [number, number, number];
  fov?: number;
  frameloop?: "always" | "demand";
  fallback?: React.ReactNode;
  ariaLabel?: string;
  enablePointerTrack?: boolean;
  onCanvasReady?: (invalidate: () => void) => void;
}

function CanvasLifecycle({
  invalidateRef,
  onCanvasReady,
}: {
  invalidateRef: React.MutableRefObject<(() => void) | null>;
  onCanvasReady?: (invalidate: () => void) => void;
}) {
  const { scene, invalidate, gl } = useThree();

  useEffect(() => {
    invalidateRef.current = invalidate;
    onCanvasReady?.(invalidate);

    const dom = gl.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    dom.addEventListener("webglcontextlost", handleContextLost, false);

    return () => {
      dom.removeEventListener("webglcontextlost", handleContextLost, false);
      invalidateRef.current = null;
      // Cleanly dispose non-shared geometries and materials on route unmount
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !mesh.geometry.userData?.shared) {
          mesh.geometry.dispose();
        }
        const mat = mesh.material;
        if (mat) {
          const mats = Array.isArray(mat) ? mat : [mat];
          for (const m of mats) {
            if (m && !m.userData?.shared) {
              m.dispose();
            }
          }
        }
      });
    };
  }, [scene, invalidate, gl, invalidateRef, onCanvasReady]);

  return null;
}

export function StudioCanvas({
  children,
  className = "h-[280px] w-full",
  cameraPosition = [4.9, 2.25, 5.2],
  fov = 32,
  frameloop = "always",
  fallback = null,
  ariaLabel = "Interactive 3D visualization",
  enablePointerTrack = true,
  onCanvasReady,
}: StudioCanvasProps) {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const [webglOk, setWebglOk] = useState(false);
  const [isTouch, setIsTouch] = useState(false);
  const [inView, setInView] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<PointerRefState>({ x: 0, y: 0 });
  const invalidateRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setMounted(true);
    setWebglOk(checkWebglSupport());
    if (typeof window !== "undefined") {
      setIsTouch(window.matchMedia("(pointer: coarse)").matches);
    }
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
      },
      { rootMargin: "160px 0px", threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [mounted, webglOk, reduced]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enablePointerTrack || e.pointerType === "touch") return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerRef.current.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    if (frameloop === "demand") {
      invalidateRef.current?.();
    }
  };

  const handlePointerLeave = () => {
    if (!enablePointerTrack) return;
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
    if (frameloop === "demand") {
      invalidateRef.current?.();
    }
  };

  if (!mounted || reduced || !webglOk) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`relative select-none ${className}`}
      style={{ touchAction: "pan-y" }}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={inView ? frameloop : "never"}
        camera={{ position: cameraPosition, fov, near: 0.1, far: 80 }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        }}
        style={{ background: "transparent", touchAction: "pan-y" }}
        onCreated={({ gl, invalidate }) => {
          gl.localClippingEnabled = true;
          gl.setClearColor(0x000000, 0);
          gl.domElement.style.touchAction = "pan-y";
          invalidateRef.current = invalidate;
        }}
      >
        <CanvasLifecycle
          invalidateRef={invalidateRef}
          onCanvasReady={onCanvasReady}
        />
        {typeof children === "function"
          ? children({ pointerRef, invalidateRef, isTouch })
          : children}
      </Canvas>
    </div>
  );
}
