"use client";

import * as React from "react";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Edges } from "@react-three/drei";
import * as THREE from "three";
import { ARCHETYPE_SPECS, type CarArchetype } from "./archetypes";
import type { PointerRefState } from "./StudioCanvas";
import { getSoftShadowTexture, useThreeTheme } from "./theme";

export type CarVisualMode = "studio" | "xray" | "scan";

interface ArchetypeGeometries {
  bodyGeo: THREE.ExtrudeGeometry;
  glassGeo: THREE.ExtrudeGeometry;
  shoulderPoints: THREE.Vector3[];
  mirrorOffset: [number, number, number];
  headlightPos: [number, number, number];
  headlightSize: [number, number, number];
  taillightPos: [number, number, number];
  taillightSize: [number, number, number];
  bedGeo?: THREE.BoxGeometry;
  bedPos?: [number, number, number];
  roofRailGeo?: THREE.BoxGeometry;
  roofRailY?: number;
  roofRailX?: number;
  skeletonCenter: [number, number, number];
  skeletonSize: [number, number, number];
}

const geoCache = new Map<CarArchetype, ArchetypeGeometries>();

function buildBodyWithArches(
  pointsFn: (shape: THREE.Shape) => void,
  frontAxleX: number,
  rearAxleX: number,
  wheelRadius: number,
  width: number,
  rearOverhang = 0.56,
  frontOverhang = 0.44
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const archR = wheelRadius + 0.055;
  const frontStart = frontAxleX - archR;
  const frontEnd = frontAxleX + archR;
  const rearStart = rearAxleX - archR;
  const sillY = wheelRadius - 0.09;

  // Start rear lower corner, carve rear wheel arch, sill, front wheel arch, then trace upper profile
  shape.moveTo(rearStart - rearOverhang, sillY + 0.05);
  shape.lineTo(rearStart, sillY);
  shape.absarc(rearAxleX, wheelRadius, archR, Math.PI, 0, true);
  shape.lineTo(frontStart, sillY);
  shape.absarc(frontAxleX, wheelRadius, archR, Math.PI, 0, true);
  shape.lineTo(frontEnd + frontOverhang, sillY + 0.03);

  pointsFn(shape);
  shape.closePath();

  const innerDepth = width - 0.16;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    curveSegments: 18,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  geo.userData = { shared: true };
  return geo;
}

function buildGlassExtrude(
  drawFn: (shape: THREE.Shape) => void,
  width: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  drawFn(shape);
  shape.closePath();
  const depth = width - 0.24;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    curveSegments: 14,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  geo.userData = { shared: true };
  return geo;
}

function getArchetypeGeometries(archetype: CarArchetype): ArchetypeGeometries {
  const cached = geoCache.get(archetype);
  if (cached) return cached;

  const spec = ARCHETYPE_SPECS[archetype];
  let result: ArchetypeGeometries;

  if (archetype === "hatchback") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.04, 0.36, 2.0, 0.72);
        s.quadraticCurveTo(1.88, 0.89, 1.44, 0.93);
        s.lineTo(0.88, 0.97);
        s.quadraticCurveTo(0.46, 1.38, 0.08, 1.41);
        s.lineTo(-1.12, 1.42);
        s.lineTo(-1.32, 1.45); // subtle hatch spoiler lip
        s.quadraticCurveTo(-1.46, 1.42, -1.78, 1.0);
        s.quadraticCurveTo(-1.95, 0.84, -1.97, 0.56);
        s.lineTo(-1.95, 0.34);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.34,
      0.38
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(0.8, 0.94);
      s.quadraticCurveTo(0.42, 1.31, 0.06, 1.33);
      s.lineTo(-1.14, 1.33);
      s.quadraticCurveTo(-1.42, 1.29, -1.66, 0.96);
    }, spec.width + 0.04);
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-1.88, 0.82, spec.width / 2 + 0.012),
        new THREE.Vector3(1.9, 0.74, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.6, 0.98, spec.width / 2 + 0.1],
      headlightPos: [1.96, 0.69, 0],
      headlightSize: [0.1, 0.1, spec.width * 0.78],
      taillightPos: [-1.95, 0.84, 0],
      taillightSize: [0.09, 0.11, spec.width * 0.84],
      skeletonCenter: [-0.04, 0.5, 0],
      skeletonSize: [2.85, 0.3, spec.width * 0.62],
    };
  } else if (archetype === "crossover") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.2, 0.4, 2.17, 0.8);
        s.quadraticCurveTo(2.05, 0.97, 1.62, 1.0);
        s.lineTo(1.04, 1.04);
        s.quadraticCurveTo(0.68, 1.49, 0.34, 1.54);
        s.lineTo(-1.18, 1.54);
        s.quadraticCurveTo(-1.66, 1.48, -1.96, 1.04);
        s.quadraticCurveTo(-2.14, 0.88, -2.18, 0.58);
        s.quadraticCurveTo(-2.18, 0.36, -2.02, 0.33);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.46,
      0.44
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(0.96, 1.01);
      s.quadraticCurveTo(0.62, 1.42, 0.32, 1.45);
      s.lineTo(-1.14, 1.45);
      s.quadraticCurveTo(-1.54, 1.4, -1.78, 1.02);
    }, spec.width + 0.04);
    const roofRailGeo = new THREE.BoxGeometry(1.42, 0.036, 0.05);
    roofRailGeo.userData = { shared: true };
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.06, 0.9, spec.width / 2 + 0.012),
        new THREE.Vector3(2.06, 0.85, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.74, 1.05, spec.width / 2 + 0.11],
      headlightPos: [2.14, 0.79, 0],
      headlightSize: [0.1, 0.11, spec.width * 0.78],
      taillightPos: [-2.12, 0.91, 0],
      taillightSize: [0.09, 0.1, spec.width * 0.84],
      roofRailGeo,
      roofRailY: 1.59,
      roofRailX: -0.42,
      skeletonCenter: [0, 0.55, 0],
      skeletonSize: [3.12, 0.34, spec.width * 0.62],
    };
  } else if (archetype === "suv") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.34, 0.44, 2.33, 0.94);
        s.quadraticCurveTo(2.24, 1.12, 1.84, 1.14);
        s.lineTo(1.16, 1.17);
        s.lineTo(0.76, 1.72);
        s.lineTo(-1.78, 1.74);
        s.quadraticCurveTo(-2.12, 1.71, -2.24, 1.16);
        s.lineTo(-2.32, 0.58);
        s.quadraticCurveTo(-2.32, 0.38, -2.14, 0.37);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.5,
      0.44
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(1.09, 1.14);
      s.lineTo(0.73, 1.63);
      s.lineTo(-1.72, 1.64);
      s.quadraticCurveTo(-1.98, 1.6, -2.08, 1.14);
    }, spec.width + 0.04);
    const roofRailGeo = new THREE.BoxGeometry(2.12, 0.065, 0.065);
    roofRailGeo.userData = { shared: true };
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.22, 1.0, spec.width / 2 + 0.012),
        new THREE.Vector3(2.24, 0.99, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.86, 1.18, spec.width / 2 + 0.12],
      headlightPos: [2.29, 0.91, 0],
      headlightSize: [0.1, 0.15, spec.width * 0.8],
      taillightPos: [-2.28, 1.02, 0],
      taillightSize: [0.09, 0.16, spec.width * 0.86],
      roofRailGeo,
      roofRailY: 1.81,
      roofRailX: -0.52,
      skeletonCenter: [0, 0.62, 0],
      skeletonSize: [3.42, 0.38, spec.width * 0.62],
    };
  } else if (archetype === "truck") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.44, 0.44, 2.43, 1.04);
        s.quadraticCurveTo(2.34, 1.18, 2.02, 1.2);
        s.lineTo(1.18, 1.21);
        s.lineTo(0.84, 1.78);
        s.lineTo(-0.52, 1.79);
        s.quadraticCurveTo(-0.62, 1.78, -0.64, 1.66);
        s.lineTo(-0.68, 1.18);
        s.lineTo(-2.36, 1.16);
        s.quadraticCurveTo(-2.45, 1.15, -2.44, 0.98);
        s.lineTo(-2.42, 0.54);
        s.quadraticCurveTo(-2.36, 0.38, -2.14, 0.38);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.56,
      0.44
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(1.09, 1.18);
      s.lineTo(0.79, 1.69);
      s.lineTo(-0.49, 1.7);
      s.lineTo(-0.54, 1.18);
    }, spec.width + 0.04);
    const bedGeo = new THREE.BoxGeometry(1.56, 0.14, spec.width - 0.36);
    bedGeo.userData = { shared: true };
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.38, 1.02, spec.width / 2 + 0.012),
        new THREE.Vector3(2.36, 1.04, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.88, 1.24, spec.width / 2 + 0.13],
      headlightPos: [2.4, 0.94, 0],
      headlightSize: [0.1, 0.16, spec.width * 0.8],
      taillightPos: [-2.42, 0.94, 0],
      taillightSize: [0.09, 0.22, spec.width * 0.86],
      bedGeo,
      bedPos: [-1.54, 1.19, 0],
      skeletonCenter: [0.08, 0.64, 0],
      skeletonSize: [3.65, 0.34, spec.width * 0.6],
    };
  } else if (archetype === "coupe") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.14, 0.32, 2.08, 0.64);
        s.quadraticCurveTo(1.9, 0.82, 1.38, 0.86);
        s.lineTo(0.84, 0.9);
        s.quadraticCurveTo(0.32, 1.26, -0.26, 1.25);
        s.quadraticCurveTo(-0.96, 1.21, -1.52, 0.94);
        s.lineTo(-1.98, 0.97); // subtle ducktail lip
        s.quadraticCurveTo(-2.1, 0.95, -2.12, 0.72);
        s.lineTo(-2.06, 0.36);
        s.quadraticCurveTo(-2.02, 0.24, -1.84, 0.24);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.5,
      0.42
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(0.76, 0.86);
      s.quadraticCurveTo(0.28, 1.18, -0.26, 1.18);
      s.quadraticCurveTo(-0.82, 1.14, -1.32, 0.88);
    }, spec.width + 0.04);
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-1.96, 0.74, spec.width / 2 + 0.012),
        new THREE.Vector3(1.96, 0.68, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.54, 0.88, spec.width / 2 + 0.1],
      headlightPos: [2.04, 0.62, 0],
      headlightSize: [0.1, 0.09, spec.width * 0.78],
      taillightPos: [-2.08, 0.76, 0],
      taillightSize: [0.09, 0.08, spec.width * 0.84],
      skeletonCenter: [0, 0.44, 0],
      skeletonSize: [3.05, 0.28, spec.width * 0.64],
    };
  } else if (archetype === "minivan") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.24, 0.42, 2.2, 0.74);
        s.quadraticCurveTo(2.1, 0.94, 1.62, 1.02);
        s.lineTo(1.22, 1.6); // steep cab-forward windshield
        s.quadraticCurveTo(1.12, 1.68, 0.96, 1.68);
        s.lineTo(-1.82, 1.68);
        s.quadraticCurveTo(-2.14, 1.66, -2.26, 1.18);
        s.lineTo(-2.34, 0.56);
        s.quadraticCurveTo(-2.34, 0.32, -2.18, 0.3);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.52,
      0.34
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(1.48, 0.98);
      s.lineTo(1.12, 1.56);
      s.lineTo(-1.82, 1.58);
      s.quadraticCurveTo(-2.06, 1.54, -2.16, 1.04);
      s.lineTo(-2.12, 0.98);
    }, spec.width + 0.04);
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.22, 0.88, spec.width / 2 + 0.012),
        new THREE.Vector3(2.12, 0.78, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [1.08, 1.04, spec.width / 2 + 0.12],
      headlightPos: [2.16, 0.72, 0],
      headlightSize: [0.1, 0.12, spec.width * 0.82],
      taillightPos: [-2.3, 0.94, 0],
      taillightSize: [0.09, 0.14, spec.width * 0.86],
      skeletonCenter: [-0.04, 0.54, 0],
      skeletonSize: [3.62, 0.34, spec.width * 0.64],
    };
  } else if (archetype === "wagon") {
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.22, 0.36, 2.18, 0.74);
        s.quadraticCurveTo(2.06, 0.92, 1.56, 0.95);
        s.lineTo(0.98, 0.98);
        s.quadraticCurveTo(0.56, 1.38, 0.18, 1.4);
        s.lineTo(-1.6, 1.4);
        s.quadraticCurveTo(-1.98, 1.36, -2.2, 0.96);
        s.quadraticCurveTo(-2.32, 0.8, -2.31, 0.54);
        s.quadraticCurveTo(-2.28, 0.28, -2.14, 0.28);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.6,
      0.44
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(0.9, 0.94);
      s.quadraticCurveTo(0.52, 1.31, 0.16, 1.32);
      s.lineTo(-1.56, 1.32);
      s.quadraticCurveTo(-1.86, 1.28, -2.04, 0.96);
    }, spec.width + 0.04);
    const roofRailGeo = new THREE.BoxGeometry(1.76, 0.036, 0.05);
    roofRailGeo.userData = { shared: true };
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.2, 0.82, spec.width / 2 + 0.012),
        new THREE.Vector3(2.1, 0.76, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.68, 0.98, spec.width / 2 + 0.1],
      headlightPos: [2.14, 0.72, 0],
      headlightSize: [0.1, 0.1, spec.width * 0.78],
      taillightPos: [-2.26, 0.84, 0],
      taillightSize: [0.09, 0.1, spec.width * 0.84],
      roofRailGeo,
      roofRailY: 1.46,
      roofRailX: -0.7,
      skeletonCenter: [-0.04, 0.49, 0],
      skeletonSize: [3.34, 0.3, spec.width * 0.62],
    };
  } else {
    // sedan
    const bodyGeo = buildBodyWithArches(
      (s) => {
        s.quadraticCurveTo(2.18, 0.36, 2.14, 0.74);
        s.quadraticCurveTo(2.02, 0.92, 1.54, 0.95);
        s.lineTo(0.98, 0.98);
        s.quadraticCurveTo(0.56, 1.38, 0.18, 1.4);
        s.lineTo(-0.78, 1.39);
        s.quadraticCurveTo(-1.26, 1.35, -1.62, 1.0);
        s.lineTo(-2.06, 0.94);
        s.quadraticCurveTo(-2.2, 0.9, -2.18, 0.66);
        s.lineTo(-2.14, 0.38);
        s.quadraticCurveTo(-2.1, 0.26, -1.94, 0.26);
      },
      spec.frontAxleX,
      spec.rearAxleX,
      spec.wheelRadius,
      spec.width,
      0.56,
      0.44
    );
    const glassGeo = buildGlassExtrude((s) => {
      s.moveTo(0.9, 0.94);
      s.quadraticCurveTo(0.52, 1.31, 0.16, 1.32);
      s.lineTo(-0.76, 1.31);
      s.quadraticCurveTo(-1.18, 1.28, -1.48, 0.96);
    }, spec.width + 0.04);
    result = {
      bodyGeo,
      glassGeo,
      shoulderPoints: [
        new THREE.Vector3(-2.08, 0.8, spec.width / 2 + 0.012),
        new THREE.Vector3(2.06, 0.76, spec.width / 2 + 0.012),
      ],
      mirrorOffset: [0.68, 0.98, spec.width / 2 + 0.1],
      headlightPos: [2.12, 0.72, 0],
      headlightSize: [0.1, 0.1, spec.width * 0.78],
      taillightPos: [-2.14, 0.8, 0],
      taillightSize: [0.09, 0.09, spec.width * 0.84],
      skeletonCenter: [0, 0.49, 0],
      skeletonSize: [3.15, 0.3, spec.width * 0.62],
    };
  }

  geoCache.set(archetype, result);
  return result;
}

interface ProceduralCar3DProps {
  archetype: CarArchetype;
  mode: CarVisualMode;
  mileageMiles: number;
  year: number;
  scanTriggerKey?: number | string;
  scanRatioOverride?: number | null;
  pointerRef: React.MutableRefObject<PointerRefState>;
  position?: [number, number, number];
  scale?: number;
  highlightFloor?: boolean;
  interactiveTilt?: boolean;
  showGrid?: boolean;
}

const SPOKE_ANGLES = [0, 1, 2, 3, 4].map((i) => (i * Math.PI * 2) / 5);

export function ProceduralCar3D({
  archetype,
  mode,
  mileageMiles,
  year,
  scanTriggerKey,
  scanRatioOverride = null,
  pointerRef,
  position = [0, 0, 0],
  scale = 1,
  highlightFloor = false,
  interactiveTilt = true,
  showGrid = true,
}: ProceduralCar3DProps) {
  const theme = useThreeTheme();
  const spec = ARCHETYPE_SPECS[archetype];
  const geos = useMemo(() => getArchetypeGeometries(archetype), [archetype]);
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);

  const rootRef = useRef<THREE.Group>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const steerLeftRef = useRef<THREE.Group>(null);
  const steerRightRef = useRef<THREE.Group>(null);
  const wheelSpinRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const scanGateRef = useRef<THREE.Group>(null);

  const prevMileageRef = useRef<number>(mileageMiles);
  const targetWheelAngleRef = useRef<number>(0);
  const currentWheelAngleRef = useRef<number>(0);
  const prevArchetypeRef = useRef<CarArchetype>(archetype);
  const morphBounceRef = useRef<number>(0);

  const prevTriggerRef = useRef<number | string | undefined>(scanTriggerKey);
  const sweepActiveRef = useRef<boolean>(false);
  const sweepProgressRef = useRef<number>(0);
  const scanXRef = useRef<number>(mode === "xray" ? -2.6 : 2.6);

  // Per-car clipping planes in world space so side-by-side cars in /compare clip independently
  const clayPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10), []);
  const xrayPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), 10), []);

  // Shoulder crease geometry
  const shoulderGeoLeft = useMemo(() => {
    const g = new THREE.BufferGeometry().setFromPoints(geos.shoulderPoints);
    return g;
  }, [geos]);
  const shoulderGeoRight = useMemo(() => {
    const mirrored = geos.shoulderPoints.map((p) => new THREE.Vector3(p.x, p.y, -p.z));
    return new THREE.BufferGeometry().setFromPoints(mirrored);
  }, [geos]);

  const scanFrameGeo = useMemo(() => {
    const hw = spec.width / 2 + 0.32;
    const h = spec.height + 0.25;
    const pts = [
      new THREE.Vector3(0, 0.02, -hw),
      new THREE.Vector3(0, h, -hw),
      new THREE.Vector3(0, h, hw),
      new THREE.Vector3(0, 0.02, hw),
    ];
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [spec.width, spec.height]);

  const bayFrameGeo = useMemo(() => {
    const hx = spec.length / 2 + 0.36;
    const hz = spec.width / 2 + 0.38;
    return new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-hx, 0.008, -hz),
      new THREE.Vector3(hx, 0.008, -hz),
      new THREE.Vector3(hx, 0.008, hz),
      new THREE.Vector3(-hx, 0.008, hz),
    ]);
  }, [spec.length, spec.width]);

  const shoulderMat = useMemo(
    () => new THREE.LineBasicMaterial({ color: theme.accent }),
    [theme.accent]
  );
  const bayLineMat = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: highlightFloor ? theme.accent : theme.gridPrimary,
        transparent: true,
        opacity: highlightFloor ? 0.95 : 0.45,
      }),
    [highlightFloor, theme.accent, theme.gridPrimary]
  );
  const scanFrameMat = useMemo(
    () => new THREE.LineBasicMaterial({ color: theme.accent }),
    [theme.accent]
  );

  useEffect(() => {
    return () => {
      shoulderGeoLeft.dispose();
      shoulderGeoRight.dispose();
      scanFrameGeo.dispose();
      bayFrameGeo.dispose();
      shoulderMat.dispose();
      bayLineMat.dispose();
      scanFrameMat.dispose();
    };
  }, [
    shoulderGeoLeft,
    shoulderGeoRight,
    scanFrameGeo,
    bayFrameGeo,
    shoulderMat,
    bayLineMat,
    scanFrameMat,
  ]);

  useEffect(() => {
    if (prevArchetypeRef.current !== archetype) {
      prevArchetypeRef.current = archetype;
      morphBounceRef.current = 1;
      sweepActiveRef.current = true;
      sweepProgressRef.current = 0;
    }
  }, [archetype]);

  useEffect(() => {
    const diff = mileageMiles - prevMileageRef.current;
    if (Number.isFinite(diff) && diff !== 0) {
      prevMileageRef.current = mileageMiles;
      // Proportional angular displacement with bounded sprint feel for huge jumps
      const clampedDelta = Math.max(-80_000, Math.min(80_000, diff));
      targetWheelAngleRef.current += (clampedDelta / 4500) * Math.PI;
    }
  }, [mileageMiles]);

  useEffect(() => {
    if (scanTriggerKey !== undefined && scanTriggerKey !== prevTriggerRef.current) {
      prevTriggerRef.current = scanTriggerKey;
      sweepActiveRef.current = true;
      sweepProgressRef.current = 0;
    }
  }, [scanTriggerKey]);

  // Age-based suspension wear hint (tiny realistic vertical settlement)
  const ageNormalized = Math.min(1, Math.max(0, (2026 - year) / 22));
  const baseBodyOffsetY = -ageNormalized * 0.032;

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    // Chassis mouse-follow yaw & spring suspension pitch
    if (rootRef.current) {
      const targetYaw = interactiveTilt ? px * 0.2 : 0;
      rootRef.current.rotation.y = THREE.MathUtils.damp(
        rootRef.current.rotation.y,
        targetYaw,
        6,
        dt
      );
    }

    if (chassisRef.current) {
      morphBounceRef.current = THREE.MathUtils.damp(morphBounceRef.current, 0, 7.5, dt);
      const bounceY = Math.sin(morphBounceRef.current * Math.PI) * 0.07;
      chassisRef.current.position.y = THREE.MathUtils.damp(
        chassisRef.current.position.y,
        baseBodyOffsetY + bounceY,
        9,
        dt
      );
      chassisRef.current.scale.y = 1 + Math.sin(morphBounceRef.current * Math.PI) * 0.04;
      if (interactiveTilt) {
        chassisRef.current.rotation.z = THREE.MathUtils.damp(
          chassisRef.current.rotation.z,
          -px * 0.018,
          7,
          dt
        );
        chassisRef.current.rotation.x = THREE.MathUtils.damp(
          chassisRef.current.rotation.x,
          py * 0.025,
          7,
          dt
        );
      }
    }

    // Front wheel steering tracks cursor X
    const targetSteer = -px * 0.32;
    if (steerLeftRef.current) {
      steerLeftRef.current.rotation.y = THREE.MathUtils.damp(
        steerLeftRef.current.rotation.y,
        targetSteer,
        10,
        dt
      );
    }
    if (steerRightRef.current) {
      steerRightRef.current.rotation.y = THREE.MathUtils.damp(
        steerRightRef.current.rotation.y,
        targetSteer,
        10,
        dt
      );
    }

    // Mileage-driven wheel spin with spring inertia
    currentWheelAngleRef.current = THREE.MathUtils.damp(
      currentWheelAngleRef.current,
      targetWheelAngleRef.current,
      6.5,
      dt
    );
    for (let i = 0; i < 4; i++) {
      const g = wheelSpinRefs.current[i];
      if (g) g.rotation.z = -currentWheelAngleRef.current;
    }

    // 4D Blueprint <-> Clay scan plane sweep
    let targetScanX = 2.8;
    if (scanRatioOverride !== null && Number.isFinite(scanRatioOverride)) {
      targetScanX = THREE.MathUtils.lerp(-2.55, 2.55, Math.min(1, Math.max(0, scanRatioOverride)));
    } else if (mode === "xray") {
      targetScanX = -2.8;
    } else if (mode === "scan") {
      targetScanX = THREE.MathUtils.lerp(1.45, -1.25, ageNormalized);
    } else {
      targetScanX = 2.8;
    }

    let desiredLocalX = targetScanX;
    if (sweepActiveRef.current) {
      sweepProgressRef.current += dt * 1.15;
      if (sweepProgressRef.current >= 1) {
        sweepActiveRef.current = false;
      } else {
        const eased = 1 - Math.pow(1 - sweepProgressRef.current, 3);
        desiredLocalX = THREE.MathUtils.lerp(-2.65, 2.65, eased);
        scanXRef.current = desiredLocalX;
      }
    }
    if (!sweepActiveRef.current) {
      scanXRef.current = THREE.MathUtils.damp(scanXRef.current, desiredLocalX, 7.5, dt);
    }

    const worldScanX = position[0] + scanXRef.current * scale;
    // Clay kept where worldX <= worldScanX; X-Ray kept where worldX >= worldScanX
    clayPlane.constant = worldScanX;
    xrayPlane.constant = -worldScanX;

    if (scanGateRef.current) {
      const localX = scanXRef.current;
      const visible = Math.abs(localX) < 2.55;
      scanGateRef.current.visible = visible;
      if (visible) {
        scanGateRef.current.position.x = localX;
      }
    }
  });

  const wheelPositions: Array<{ pos: [number, number, number]; isFront: boolean; isLeft: boolean; idx: number }> = [
    { pos: [spec.frontAxleX, spec.wheelRadius, spec.trackHalfZ], isFront: true, isLeft: true, idx: 0 },
    { pos: [spec.frontAxleX, spec.wheelRadius, -spec.trackHalfZ], isFront: true, isLeft: false, idx: 1 },
    { pos: [spec.rearAxleX, spec.wheelRadius, spec.trackHalfZ], isFront: false, isLeft: true, idx: 2 },
    { pos: [spec.rearAxleX, spec.wheelRadius, -spec.trackHalfZ], isFront: false, isLeft: false, idx: 3 },
  ];

  return (
    <group ref={rootRef} position={position} scale={scale}>
      {/* Ground Blueprint Grid & Soft Contact Shadow */}
      {showGrid && (
        <gridHelper
          args={[6.8, 16, theme.gridPrimary, theme.gridSecondary]}
          position={[0, 0.002, 0]}
        />
      )}

      {/* Bay perimeter frame (highlighted forest green for lowest price on /compare) */}
      <lineLoop geometry={bayFrameGeo} material={bayLineMat} />

      {highlightFloor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
          <planeGeometry args={[spec.length + 0.72, spec.width + 0.76]} />
          <meshBasicMaterial
            color={theme.accent}
            transparent
            opacity={0.075}
            depthWrite={false}
          />
        </mesh>
      )}

      {shadowTex && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
          <planeGeometry args={[spec.length + 0.9, spec.width + 1.0]} />
          <meshBasicMaterial
            map={shadowTex}
            color={theme.shadowColor}
            transparent
            opacity={theme.shadowOpacity}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Wheelbase blueprint dimension ticks along front side */}
      <group position={[0, 0.009, spec.width / 2 + 0.56]}>
        <mesh>
          <boxGeometry args={[spec.wheelbase, 0.004, 0.018]} />
          <meshBasicMaterial color={theme.accent} transparent opacity={0.75} />
        </mesh>
        <mesh position={[spec.frontAxleX, 0, 0]}>
          <boxGeometry args={[0.02, 0.005, 0.22]} />
          <meshBasicMaterial color={theme.accent} />
        </mesh>
        <mesh position={[spec.rearAxleX, 0, 0]}>
          <boxGeometry args={[0.02, 0.005, 0.22]} />
          <meshBasicMaterial color={theme.accent} />
        </mesh>
      </group>

      {/* Chassis Group (suspension pitch/bounce + archetype morph) */}
      <group ref={chassisRef}>
        {/* Matte Architectural White Clay Body + Blueprint Edges */}
        <mesh geometry={geos.bodyGeo} castShadow={false} receiveShadow={false}>
          <meshStandardMaterial
            color={theme.clay}
            roughness={0.78}
            metalness={0.04}
            clippingPlanes={[clayPlane]}
            side={THREE.DoubleSide}
          />
          <Edges threshold={20} color={theme.edgeInk} />
        </mesh>

        {/* Glass Greenhouse */}
        <mesh geometry={geos.glassGeo}>
          <meshStandardMaterial
            color={theme.claySecondary}
            roughness={0.35}
            metalness={0.18}
            clippingPlanes={[clayPlane]}
            side={THREE.DoubleSide}
          />
          <Edges threshold={22} color={theme.edgeMuted} />
        </mesh>

        {/* Truck recessed cargo bed liner */}
        {geos.bedGeo && geos.bedPos && (
          <mesh geometry={geos.bedGeo} position={geos.bedPos}>
            <meshStandardMaterial
              color={theme.claySecondary}
              roughness={0.85}
              clippingPlanes={[clayPlane]}
            />
            <Edges threshold={22} color={theme.edgeMuted} />
          </mesh>
        )}

        {/* SUV roof rails */}
        {geos.roofRailGeo && geos.roofRailY !== undefined && geos.roofRailX !== undefined && (
          <>
            <mesh
              geometry={geos.roofRailGeo}
              position={[geos.roofRailX, geos.roofRailY, spec.width / 2 - 0.16]}
            >
              <meshStandardMaterial color={theme.edgeInk} roughness={0.6} clippingPlanes={[clayPlane]} />
            </mesh>
            <mesh
              geometry={geos.roofRailGeo}
              position={[geos.roofRailX, geos.roofRailY, -(spec.width / 2 - 0.16)]}
            >
              <meshStandardMaterial color={theme.edgeInk} roughness={0.6} clippingPlanes={[clayPlane]} />
            </mesh>
          </>
        )}

        {/* Side mirrors */}
        {[1, -1].map((side) => (
          <mesh
            key={`mirror-${side}`}
            position={[
              geos.mirrorOffset[0],
              geos.mirrorOffset[1],
              geos.mirrorOffset[2] * side,
            ]}
          >
            <boxGeometry args={[0.18, 0.09, 0.16]} />
            <meshStandardMaterial
              color={theme.clay}
              roughness={0.75}
              clippingPlanes={[clayPlane]}
            />
            <Edges threshold={20} color={theme.edgeInk} />
          </mesh>
        ))}

        {/* Technical Forest-Green Beltline Crease */}
        <lineSegments
          geometry={shoulderGeoLeft}
          material={shoulderMat}
        />
        <lineSegments
          geometry={shoulderGeoRight}
          material={shoulderMat}
        />

        {/* Amber Headlight Blades */}
        <mesh position={geos.headlightPos}>
          <boxGeometry args={geos.headlightSize} />
          <meshStandardMaterial
            color={theme.signal}
            roughness={0.28}
            emissive={theme.signal}
            emissiveIntensity={0.22}
          />
          <Edges threshold={20} color={theme.edgeInk} />
        </mesh>

        {/* Red Full-Width Taillight Strip */}
        <mesh position={geos.taillightPos}>
          <boxGeometry args={geos.taillightSize} />
          <meshStandardMaterial
            color={theme.danger}
            roughness={0.28}
            emissive={theme.danger}
            emissiveIntensity={0.2}
          />
          <Edges threshold={20} color={theme.edgeInk} />
        </mesh>

        {/* Blueprint X-Ray Wireframe Shell + Internal CAD Skeleton (clipped opposite clay) */}
        <group>
          <mesh geometry={geos.bodyGeo} scale={1.003}>
            <meshBasicMaterial
              color={theme.accent}
              wireframe
              transparent
              opacity={0.42}
              clippingPlanes={[xrayPlane]}
            />
          </mesh>
          <mesh position={geos.skeletonCenter}>
            <boxGeometry args={geos.skeletonSize} />
            <meshBasicMaterial
              color={theme.accent}
              wireframe
              transparent
              opacity={0.55}
              clippingPlanes={[xrayPlane]}
            />
          </mesh>
          {/* Axle cross-members inside X-ray */}
          <mesh
            position={[spec.frontAxleX, spec.wheelRadius, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.045, 0.045, spec.trackHalfZ * 2, 8]} />
            <meshBasicMaterial color={theme.accent} clippingPlanes={[xrayPlane]} />
          </mesh>
          <mesh
            position={[spec.rearAxleX, spec.wheelRadius, 0]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.045, 0.045, spec.trackHalfZ * 2, 8]} />
            <meshBasicMaterial color={theme.accent} clippingPlanes={[xrayPlane]} />
          </mesh>
        </group>

        {/* 4D CAD Laser Scan Plane */}
        <group ref={scanGateRef} visible={false}>
          <mesh position={[0, (spec.height + 0.25) / 2 + 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[spec.width + 0.64, spec.height + 0.25]} />
            <meshBasicMaterial
              color={theme.accent}
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <lineLoop geometry={scanFrameGeo} material={scanFrameMat} />
        </group>
      </group>

      {/* 4 Multi-Spoke Wheels with Front Steering & Mileage Spin */}
      {wheelPositions.map(({ pos, isFront, isLeft, idx }) => {
        const wheelContent = (
          <group
            ref={(el) => {
              wheelSpinRefs.current[idx] = el;
            }}
          >
            {/* Tire cylinder */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[spec.wheelRadius, spec.wheelRadius, spec.wheelWidth, 24]} />
              <meshStandardMaterial color={theme.wheelTire} roughness={0.85} />
              <Edges threshold={28} color={theme.edgeInk} />
            </mesh>
            {/* Outer rim disc */}
            <mesh
              position={[0, 0, (spec.wheelWidth / 2 + 0.006) * (isLeft ? 1 : -1)]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry
                args={[spec.wheelRadius * 0.62, spec.wheelRadius * 0.62, 0.014, 20]}
              />
              <meshStandardMaterial color={theme.wheelRim} roughness={0.5} metalness={0.2} />
              <Edges threshold={28} color={theme.edgeInk} />
            </mesh>
            {/* 5 Architectural Spokes */}
            {SPOKE_ANGLES.map((angle, sIdx) => (
              <mesh
                key={sIdx}
                position={[0, 0, (spec.wheelWidth / 2 + 0.016) * (isLeft ? 1 : -1)]}
                rotation={[0, 0, angle]}
              >
                <boxGeometry args={[spec.wheelRadius * 1.12, 0.038, 0.014]} />
                <meshStandardMaterial color={theme.edgeInk} roughness={0.6} />
              </mesh>
            ))}
            {/* Forest-Green Center Hub */}
            <mesh
              position={[0, 0, (spec.wheelWidth / 2 + 0.024) * (isLeft ? 1 : -1)]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.06, 0.06, 0.018, 12]} />
              <meshStandardMaterial color={theme.accent} roughness={0.45} />
            </mesh>
          </group>
        );

        return (
          <group key={idx} position={pos}>
            {/* Stationary brake caliper tucked behind spokes */}
            <mesh
              position={[-spec.wheelRadius * 0.34, 0.06, (spec.wheelWidth / 2 - 0.02) * (isLeft ? 1 : -1)]}
            >
              <boxGeometry args={[0.09, 0.14, 0.04]} />
              <meshStandardMaterial color={isFront ? theme.danger : theme.signal} roughness={0.5} />
            </mesh>
            {isFront ? (
              <group ref={isLeft ? steerLeftRef : steerRightRef}>{wheelContent}</group>
            ) : (
              wheelContent
            )}
          </group>
        );
      })}
    </group>
  );
}
