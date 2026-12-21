"use client";

import { useTheme } from "next-themes";
import * as THREE from "three";
import { useMarket } from "@/lib/MarketContext";

export interface ThreeThemeTokens {
  isDark: boolean;
  clay: string;
  claySecondary: string;
  wheelTire: string;
  wheelRim: string;
  edgeInk: string;
  edgeMuted: string;
  accent: string;
  signal: string;
  danger: string;
  gridPrimary: string;
  gridSecondary: string;
  shadowColor: string;
  shadowOpacity: number;
  ambientIntensity: number;
  keyIntensity: number;
  fillIntensity: number;
  rimIntensity: number;
}

const US_LIGHT: ThreeThemeTokens = {
  isDark: false,
  clay: "#FFFFFF",
  claySecondary: "#E7ECEF",
  wheelTire: "#F1F3F5",
  wheelRim: "#DDE1E4",
  edgeInk: "#1C2126",
  edgeMuted: "#6B7682",
  accent: "#00664F",
  signal: "#F5C518",
  danger: "#C8331F",
  gridPrimary: "#98A2AD",
  gridSecondary: "#DDE1E4",
  shadowColor: "#1C2126",
  shadowOpacity: 0.14,
  ambientIntensity: 0.85,
  keyIntensity: 1.15,
  fillIntensity: 0.55,
  rimIntensity: 0.45,
};

const US_DARK: ThreeThemeTokens = {
  isDark: true,
  clay: "#2A323B",
  claySecondary: "#1D232A",
  wheelTire: "#20262E",
  wheelRim: "#343E49",
  edgeInk: "#E6ECF2",
  edgeMuted: "#7E8B98",
  accent: "#34B896",
  signal: "#F5C518",
  danger: "#F26B5B",
  gridPrimary: "#4B5663",
  gridSecondary: "#2B333C",
  shadowColor: "#050709",
  shadowOpacity: 0.45,
  ambientIntensity: 0.72,
  keyIntensity: 1.2,
  fillIntensity: 0.65,
  rimIntensity: 0.65,
};

const RU_LIGHT: ThreeThemeTokens = {
  isDark: false,
  clay: "#FCFBF8",
  claySecondary: "#E6E3DA",
  wheelTire: "#ECEAE3",
  wheelRim: "#D6D9DF",
  edgeInk: "#14171C",
  edgeMuted: "#606978",
  accent: "#1D4ED8",
  signal: "#D97706",
  danger: "#C8331F",
  gridPrimary: "#8B93A1",
  gridSecondary: "#D6D9DF",
  shadowColor: "#14171C",
  shadowOpacity: 0.15,
  ambientIntensity: 0.86,
  keyIntensity: 1.15,
  fillIntensity: 0.55,
  rimIntensity: 0.45,
};

const RU_DARK: ThreeThemeTokens = {
  isDark: true,
  clay: "#1E2634",
  claySecondary: "#141A24",
  wheelTire: "#18202C",
  wheelRim: "#2C384B",
  edgeInk: "#EEF2F8",
  edgeMuted: "#7A889E",
  accent: "#60A5FA",
  signal: "#D97706",
  danger: "#F26B5B",
  gridPrimary: "#3D4B63",
  gridSecondary: "#202836",
  shadowColor: "#04060A",
  shadowOpacity: 0.48,
  ambientIntensity: 0.72,
  keyIntensity: 1.2,
  fillIntensity: 0.65,
  rimIntensity: 0.65,
};

export function useThreeTheme(): ThreeThemeTokens {
  const { resolvedTheme } = useTheme();
  const { isRussia } = useMarket();
  const isDark = resolvedTheme === "dark";
  if (isRussia) return isDark ? RU_DARK : RU_LIGHT;
  return isDark ? US_DARK : US_LIGHT;
}

let cachedShadowTex: THREE.CanvasTexture | null = null;

export function getSoftShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedShadowTex) return cachedShadowTex;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.5
  );
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.52, "rgba(255,255,255,0.68)");
  grad.addColorStop(0.82, "rgba(255,255,255,0.18)");
  grad.addColorStop(1, "rgba(255,255,255,0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  tex.userData = { shared: true };
  cachedShadowTex = tex;
  return tex;
}
