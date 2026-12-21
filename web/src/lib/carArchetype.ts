export type CarArchetype =
  | "sedan"
  | "hatchback"
  | "crossover"
  | "suv"
  | "truck"
  | "coupe"
  | "minivan"
  | "wagon";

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
    label: "BODY: SEDAN · 3D MONRONEY SPEC",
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
  hatchback: {
    id: "hatchback",
    label: "BODY: HATCHBACK · 3D MONRONEY SPEC",
    shortLabel: "HATCHBACK",
    wheelbase: 2.46,
    length: 4.02,
    height: 1.42,
    width: 1.72,
    clearance: 0.22,
    frontAxleX: 1.23,
    rearAxleX: -1.23,
    wheelRadius: 0.33,
    wheelWidth: 0.23,
    trackHalfZ: 0.78,
  },
  crossover: {
    id: "crossover",
    label: "BODY: CROSSOVER · 3D MONRONEY SPEC",
    shortLabel: "CROSSOVER",
    wheelbase: 2.62,
    length: 4.44,
    height: 1.56,
    width: 1.8,
    clearance: 0.3,
    frontAxleX: 1.31,
    rearAxleX: -1.31,
    wheelRadius: 0.37,
    wheelWidth: 0.25,
    trackHalfZ: 0.82,
  },
  suv: {
    id: "suv",
    label: "BODY: FULL-SIZE SUV · 3D MONRONEY SPEC",
    shortLabel: "SUV",
    wheelbase: 2.76,
    length: 4.72,
    height: 1.76,
    width: 1.88,
    clearance: 0.38,
    frontAxleX: 1.38,
    rearAxleX: -1.38,
    wheelRadius: 0.41,
    wheelWidth: 0.28,
    trackHalfZ: 0.86,
  },
  truck: {
    id: "truck",
    label: "BODY: PICKUP TRUCK · 3D MONRONEY SPEC",
    shortLabel: "PICKUP TRUCK",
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
    label: "BODY: SPORT COUPE · 3D MONRONEY SPEC",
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
  minivan: {
    id: "minivan",
    label: "BODY: MINIVAN · 3D MONRONEY SPEC",
    shortLabel: "MINIVAN",
    wheelbase: 2.86,
    length: 4.82,
    height: 1.7,
    width: 1.88,
    clearance: 0.24,
    frontAxleX: 1.43,
    rearAxleX: -1.43,
    wheelRadius: 0.35,
    wheelWidth: 0.25,
    trackHalfZ: 0.85,
  },
  wagon: {
    id: "wagon",
    label: "BODY: WAGON · 3D MONRONEY SPEC",
    shortLabel: "WAGON",
    wheelbase: 2.66,
    length: 4.56,
    height: 1.4,
    width: 1.74,
    clearance: 0.24,
    frontAxleX: 1.33,
    rearAxleX: -1.33,
    wheelRadius: 0.34,
    wheelWidth: 0.24,
    trackHalfZ: 0.79,
  },
};

const TRUCK_RE =
  /\b(f-?150|f-?250|f-?350|f-?450|silverado|sierra|tacoma|tundra|ranger|colorado|canyon|1500|2500|3500|maverick|ridgeline|frontier|titan|gladiator|cybertruck|r1t|santa\s*cruz|pickup|dakota|hummer\s+ev\s+pickup|ram\s+1500|ram\s+2500|ram\s+3500)\b/i;

const MINIVAN_RE =
  /\b(odyssey|sienna|pacifica|carnival|grand\s+caravan|caravan|sedona|town\s*&?\s*country|voyager|quest|id\.?\s*buzz|metris)\b/i;

const WAGON_RE =
  /\b(v60|v90|v70|xc70|a4\s+allroad|a6\s+allroad|allroad|sportwagen|alltrack|tourx|avant|clubman|cross\s+turismo|sport\s+turismo|e-?class\s+wagon|wagon|estate)\b/i;

const COUPE_RE =
  /\b(mustang(?!\s+mach-?e)|camaro|challenger|corvette|viper|911|718|cayman|boxster|supra|brz|gr86|fr-?s|86|miata|mx-?5|z4|m2|m4|m8|rc\s*\d*|lc\s*\d*|gt-?r|370z|350z|400z|fairlady|nissan\s+z|tt|r8|f-?type|vantage|db11|huracan|aventador|488|f8|roma|continental\s+gt|solara|prelude|genesis\s+coupe|q60|g37\s+coupe|clk|slk|sl-?class|amg\s+gt)\b/i;

const SUV_FULLSIZE_RE =
  /\b(tahoe|suburban|expedition|yukon|4runner|wrangler|bronco(?!\s+sport)|defender|g-?class|g\s*550|g\s*63|telluride|palisade|sequoia|armada|land\s+cruiser|wagoneer|grand\s+wagoneer|escalade|navigator|excursion|durango|gx|lx|discovery|range\s+rover(?!\s+(?:evoque|velar))|r1s|ev9|hummer\s+ev\s+suv|atlas|pilot|highlander|grand\s+highlander|traverse|pathfinder|ascent|explorer|grand\s+cherokee)\b/i;

const CROSSOVER_RE =
  /\b(rav4|cr-?v|hr-?v|passport|venza|corolla\s+cross|bz4x|equinox|trax|trailblazer|blazer|escape|bronco\s+sport|edge|mach-?e|ecosport|rogue|murano|kicks|ariya|outback|forester|crosstrek|solterra|cx-?5|cx-?30|cx-?50|cx-?70|cx-?9|cx-?90|tucson|santa\s+fe|kona|venue|ioniq\s*5|sportage|sorento|seltos|soul|niro|ev6|cherokee|compass|renegade|model\s*y|model\s*x|x1|x2|x3|x4|x5|x6|x7|ix|q3|q4|q5|q7|q8|e-?tron|gla|glb|glc|gle|gls|eqb|eqe\s+suv|eqs\s+suv|rx|nx|ux|rz|tx|mdx|rdx|zdx|xc40|xc60|xc90|c40|macan|cayenne|tiguan|taos|id\.?4|xt4|xt5|xt6|lyriq|enclave|encore|envision|envista|terrain|acadia|hornet|journey|evoque|velar|f-?pace|e-?pace|i-?pace|gv60|gv70|gv80|outlander|eclipse\s+cross|urus|bentayga|cullinan|levante|grecale|stelvio|tonale)\b/i;

const HATCHBACK_RE =
  /\b(golf|gti|golf\s+r|fit|prius|leaf|mazda3\s+hatchback|impreza|mini\s+cooper|cooper|hardtop|bolt|bolt\s+ev|veloster|civic\s+hatchback|civic\s+type\s*r|corolla\s+hatchback|gr\s+corolla|yaris|fiesta|focus\s+hatchback|spark|sonic|rio|forte5|mirage|ioniq(?!\s*5)|versa\s+note|fiat\s+500|smart\s+fortwo|i3|ct\s*200h|hatchback)\b/i;

function mapBodyType(bodyType: string, combined: string): CarArchetype | null {
  const b = bodyType.trim().toLowerCase();
  if (!b) return null;
  if (b.includes("truck") || b.includes("pickup") || b.includes("пикап") || b.includes("грузовик") || b.includes("шасси")) {
    return "truck";
  }
  if (b.includes("minivan") || b.includes("van") || b.includes("минивэн") || b.includes("фургон") || b.includes("автобус")) {
    return "minivan";
  }
  if (b.includes("wagon") || b.includes("estate") || b.includes("универсал")) {
    return "wagon";
  }
  if (b.includes("hatchback") || b.includes("хэтчбек")) {
    return "hatchback";
  }
  if (
    b.includes("coupe") ||
    b.includes("convertible") ||
    b.includes("roadster") ||
    b.includes("купе") ||
    b.includes("открытый")
  ) {
    return "coupe";
  }
  if (b.includes("crossover")) return "crossover";
  if (b.includes("suv") || b.includes("джип")) {
    if (combined && (CROSSOVER_RE.test(combined) || /(jolion|coolray|tiggo|geely\s+atlas|qashqai|creta|duster|kaptur|arkana|x-trail)/i.test(combined))) {
      return "crossover";
    }
    return "suv";
  }
  if (b.includes("sedan") || b.includes("седан") || b.includes("лифтбек")) {
    return "sedan";
  }
  return null;
}

export interface VehicleArchetypeInput {
  make?: string | null;
  model?: string | null;
  body_type?: string | null;
}

export function resolveCarArchetype(
  make: string,
  model: string,
  bodyType?: string | null,
  preferExplicitBodyType?: boolean
): CarArchetype;
export function resolveCarArchetype(
  vehicle: VehicleArchetypeInput,
  preferExplicitBodyType?: boolean
): CarArchetype;
export function resolveCarArchetype(
  makeOrVehicle: string | VehicleArchetypeInput,
  modelOrPrefer?: string | boolean,
  bodyTypeArg?: string | null,
  preferExplicitArg?: boolean
): CarArchetype {
  const isObject = typeof makeOrVehicle === "object" && makeOrVehicle !== null;
  const make = (isObject ? makeOrVehicle.make ?? "" : makeOrVehicle ?? "").trim();
  const model = (
    isObject ? makeOrVehicle.model ?? "" : typeof modelOrPrefer === "string" ? modelOrPrefer : ""
  ).trim();
  const bodyType = (isObject ? makeOrVehicle.body_type ?? "" : bodyTypeArg ?? "").trim();
  const preferExplicitBodyType = isObject
    ? Boolean(modelOrPrefer)
    : Boolean(preferExplicitArg);

  const combined = `${make} ${model}`.trim().toLowerCase();
  const bodyLower = bodyType.toLowerCase();

  if (preferExplicitBodyType && bodyType) {
    const mapped = mapBodyType(bodyType, combined);
    if (mapped) return mapped;
  }

  if (combined) {
    if (
      TRUCK_RE.test(combined) ||
      (make.toLowerCase() === "ram" && !bodyLower.includes("van"))
    ) {
      return "truck";
    }
    if (MINIVAN_RE.test(combined)) {
      return "minivan";
    }
    if (WAGON_RE.test(combined)) {
      return "wagon";
    }
    if (
      COUPE_RE.test(combined) ||
      (make.toLowerCase() === "nissan" && /\bz\b/i.test(model))
    ) {
      return "coupe";
    }
    if (SUV_FULLSIZE_RE.test(combined)) {
      return "suv";
    }
    if (CROSSOVER_RE.test(combined)) {
      return "crossover";
    }
    if (HATCHBACK_RE.test(combined)) {
      if (/\bimpreza\b/i.test(combined) && bodyLower.includes("sedan")) {
        return "sedan";
      }
      return "hatchback";
    }
  }

  if (bodyType) {
    const mapped = mapBodyType(bodyType, combined);
    if (mapped) return mapped;
  }

  return "sedan";
}
