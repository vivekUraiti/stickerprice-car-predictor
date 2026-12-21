export type CarArchetype = "sedan" | "suv" | "truck" | "coupe";

export interface ArchetypeSpec {
  id: CarArchetype;
  label: string;
  shortLabel: string;
  wheelbase: number;
  length: number;
  height: number;
  width: number;
  clearance: number;
  frontAxleX: number;
  rearAxleX: number;
  wheelRadius: number;
  wheelWidth: number;
  trackHalfZ: number;
}

export const ARCHETYPE_SPECS: Record<CarArchetype, ArchetypeSpec> = {
  sedan: {
    id: "sedan",
    label: "SEDAN · 3-BOX",
    shortLabel: "SEDAN",
    wheelbase: 2.58,
    length: 4.38,
    height: 1.38,
    width: 1.72,
    clearance: 0.24,
    frontAxleX: 1.29,
    rearAxleX: -1.29,
    wheelRadius: 0.34,
    wheelWidth: 0.24,
    trackHalfZ: 0.78,
  },
  suv: {
    id: "suv",
    label: "SUV · UTILITY",
    shortLabel: "SUV",
    wheelbase: 2.66,
    length: 4.52,
    height: 1.66,
    width: 1.84,
    clearance: 0.34,
    frontAxleX: 1.33,
    rearAxleX: -1.33,
    wheelRadius: 0.39,
    wheelWidth: 0.27,
    trackHalfZ: 0.84,
  },
  truck: {
    id: "truck",
    label: "TRUCK · CREW CAB",
    shortLabel: "TRUCK",
    wheelbase: 2.94,
    length: 4.92,
    height: 1.8,
    width: 1.9,
    clearance: 0.42,
    frontAxleX: 1.47,
    rearAxleX: -1.47,
    wheelRadius: 0.43,
    wheelWidth: 0.3,
    trackHalfZ: 0.87,
  },
  coupe: {
    id: "coupe",
    label: "COUPE · FASTBACK",
    shortLabel: "COUPE",
    wheelbase: 2.5,
    length: 4.24,
    height: 1.24,
    width: 1.8,
    clearance: 0.19,
    frontAxleX: 1.25,
    rearAxleX: -1.25,
    wheelRadius: 0.33,
    wheelWidth: 0.26,
    trackHalfZ: 0.82,
  },
};

const TRUCK_RE =
  /\b(f-?150|f-?250|f-?350|f-?450|silverado|sierra|tacoma|tundra|ranger|colorado|canyon|1500|2500|3500|maverick|ridgeline|frontier|titan|gladiator|cybertruck|r1t|santa\s*cruz|pickup|dakota|baja|hummer\s+ev\s+pickup|ram\s+1500|ram\s+2500|ram\s+3500)\b/i;

const COUPE_RE =
  /\b(mustang(?!\s+mach-?e)|camaro|corvette|challenger|viper|911|718|cayman|boxster|supra|gr86|brz|fr-?s|86|miata|mx-?5|z4|m2|m4|m8|rc\s*\d*|lc\s*\d*|gt-?r|370z|350z|400z|fairlady|tt|r8|f-?type|vantage|db11|huracan|aventador|488|f8|roma|continental\s+gt|solara|prelude|integra\s+type|veloster|genesis\s+coupe|q60|g37\s+coupe|clk|slk|sl-?class|amg\s+gt|brz)\b/i;

const SUV_RE =
  /\b(rav4|cr-?v|hr-?v|pilot|passport|highlander|grand\s+highlander|4runner|sequoia|venza|land\s+cruiser|corolla\s+cross|bz4x|tahoe|suburban|equinox|traverse|blazer|trailblazer|trax|explorer|expedition|escape|bronco|edge|mach-?e|ecosport|rogue|murano|pathfinder|armada|kicks|ariya|outback|forester|crosstrek|ascent|solterra|cx-?5|cx-?30|cx-?50|cx-?70|cx-?9|cx-?90|tucson|santa\s+fe|palisade|kona|venue|ioniq\s*5|sportage|sorento|telluride|seltos|soul|niro|ev6|ev9|wrangler|cherokee|compass|renegade|wagoneer|model\s*y|model\s*x|r1s|x1|x2|x3|x4|x5|x6|x7|ix|q3|q4|q5|q7|q8|e-?tron|glc|gle|gls|gla|glb|eqb|eqe\s+suv|eqs\s+suv|g-?class|g\s*550|g\s*63|rx|nx|gx|lx|ux|rz|tx|mdx|rdx|zdx|xc40|xc60|xc90|c40|macan|cayenne|tiguan|atlas|taos|id\.?4|escalade|xt4|xt5|xt6|lyriq|enclave|encore|envision|envista|yukon|terrain|acadia|durango|hornet|journey|pacifica|odyssey|sienna|carnival|transit|sprinter|promaster|defender|discovery|range\s+rover|velar|evoque|f-?pace|e-?pace|i-?pace|gv70|gv80|gv60|outlander|eclipse\s+cross|urus|bentayga|cullinan|levante|grecale|stelvio|tonale)\b/i;

function mapBodyType(bodyType: string): CarArchetype | null {
  const b = bodyType.trim().toLowerCase();
  if (!b) return null;
  if (b.includes("truck") || b.includes("pickup")) return "truck";
  if (b.includes("coupe") || b.includes("convertible") || b.includes("roadster")) return "coupe";
  if (
    b.includes("suv") ||
    b.includes("crossover") ||
    b.includes("van") ||
    b.includes("minivan") ||
    b.includes("wagon") ||
    b.includes("hatchback")
  ) {
    return "suv";
  }
  if (b.includes("sedan")) return "sedan";
  return null;
}

export function resolveCarArchetype(
  vehicle: {
    make?: string | null;
    model?: string | null;
    body_type?: string | null;
  },
  preferExplicitBodyType = false
): CarArchetype {
  const make = (vehicle.make ?? "").trim();
  const model = (vehicle.model ?? "").trim();
  const bodyType = (vehicle.body_type ?? "").trim();
  const combined = `${make} ${model}`.trim().toLowerCase();

  if (preferExplicitBodyType && bodyType) {
    const mapped = mapBodyType(bodyType);
    if (mapped) return mapped;
  }

  if (combined) {
    if (TRUCK_RE.test(combined) || (make.toLowerCase() === "ram" && !bodyType.toLowerCase().includes("van"))) {
      return "truck";
    }
    if (COUPE_RE.test(combined)) {
      return "coupe";
    }
    if (SUV_RE.test(combined)) {
      return "suv";
    }
  }

  if (bodyType) {
    const mapped = mapBodyType(bodyType);
    if (mapped) return mapped;
  }

  return "sedan";
}
