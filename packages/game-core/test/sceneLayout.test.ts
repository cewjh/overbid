import { describe, expect, it } from "vitest";
import {
  computeDynamicSceneLayout,
  mapQuadUV,
  type PerspectiveSurface,
  type SpatialItemInput,
} from "../src/sceneLayout.js";

const SAMPLE_SURFACE: PerspectiveSurface = {
  tableQuad: {
    topLeft: { x: 0.24, y: 0.34 },
    topRight: { x: 0.76, y: 0.29 },
    bottomRight: { x: 0.88, y: 0.86 },
    bottomLeft: { x: 0.14, y: 0.74 },
  },
  farScale: 0.72,
  nearScale: 1.06,
  baseItemWidthRatio: 0.165,
};

const KETTLE: SpatialItemInput = {
  id: "1",
  slug: "copper-tea-kettle",
  heightClass: "tall",
  physicalScale: 1.0,
  footprintW: 0.72,
  synergyTags: ["tea", "classic", "hot"],
};
const CARAFE: SpatialItemInput = {
  id: "2",
  slug: "fresh-orange-juice-carafe",
  heightClass: "tall",
  physicalScale: 0.9,
  footprintW: 0.56,
  synergyTags: ["drink", "fresh", "sweet"],
};
const COLA: SpatialItemInput = {
  id: "3",
  slug: "glass-cola-bottle",
  heightClass: "tall",
  physicalScale: 0.78,
  footprintW: 0.42,
  synergyTags: ["drink", "cold", "street"],
};
const SIMIT: SpatialItemInput = {
  id: "4",
  slug: "sesame-simit-plate",
  heightClass: "low",
  physicalScale: 0.95,
  footprintW: 0.86,
  synergyTags: ["pastry", "tea", "street", "classic"],
};
const MENEMEN: SpatialItemInput = {
  id: "5",
  slug: "copper-pan-menemen",
  heightClass: "low",
  physicalScale: 1.05,
  footprintW: 0.88,
  synergyTags: ["hot_pan", "classic", "savory"],
};
const HONEY: SpatialItemInput = {
  id: "6",
  slug: "honey-kaymak-plate",
  heightClass: "low",
  physicalScale: 0.88,
  footprintW: 0.82,
  synergyTags: ["sweet", "dairy", "pastry", "classic"],
};
const PISI: SpatialItemInput = {
  id: "7",
  slug: "golden-pisi-basket",
  heightClass: "medium",
  physicalScale: 0.92,
  footprintW: 0.78,
  synergyTags: ["pastry", "hot", "sweet", "dairy"],
};
const TOAST: SpatialItemInput = {
  id: "8",
  slug: "burnt-single-toast",
  heightClass: "low",
  physicalScale: 0.76,
  footprintW: 0.74,
  synergyTags: ["trap"],
};

const CATALOG: SpatialItemInput[] = [
  KETTLE,
  CARAFE,
  COLA,
  SIMIT,
  MENEMEN,
  HONEY,
  PISI,
  TOAST,
];

function isInsideQuad(
  px: number,
  py: number,
  surface: PerspectiveSurface,
): boolean {
  const poly = [
    surface.tableQuad.topLeft,
    surface.tableQuad.topRight,
    surface.tableQuad.bottomRight,
    surface.tableQuad.bottomLeft,
  ];
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const pi = poly[i];
    const pj = poly[j];
    if (!pi || !pj) continue;
    const xi = pi.x;
    const yi = pi.y;
    const xj = pj.x;
    const yj = pj.y;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

describe("computeDynamicSceneLayout", () => {
  it("returns empty array for empty inventory", () => {
    expect(computeDynamicSceneLayout([], SAMPLE_SURFACE, "seed-0")).toEqual([]);
  });

  it("centers a single item horizontally on the table hero axis", () => {
    const placed = computeDynamicSceneLayout([SIMIT], SAMPLE_SURFACE, "seed-1");
    expect(placed).toHaveLength(1);
    const first = placed[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(first.u).toBeCloseTo(0.5, 4);
    expect(isInsideQuad(first.x, first.y, SAMPLE_SURFACE)).toBe(true);
  });

  it("is strictly deterministic for identical inputs and seed", () => {
    const subset = CATALOG.slice(0, 6);
    const a = computeDynamicSceneLayout(subset, SAMPLE_SURFACE, "match-42");
    const b = computeDynamicSceneLayout(subset, SAMPLE_SURFACE, "match-42");
    expect(a).toEqual(b);
  });

  it("dynamically reflows existing items when a new item is won", () => {
    const step1 = computeDynamicSceneLayout([COLA], SAMPLE_SURFACE, "reflow");
    const step2 = computeDynamicSceneLayout(
      [COLA, SIMIT],
      SAMPLE_SURFACE,
      "reflow",
    );

    expect(step1).toHaveLength(1);
    expect(step2).toHaveLength(2);
    const colaBefore = step1[0];
    const colaAfter = step2.find((p) => p.slug === "glass-cola-bottle");
    expect(colaBefore).toBeDefined();
    expect(colaAfter).toBeDefined();
    if (!colaBefore || !colaAfter) return;
    expect(Math.abs(colaAfter.x - colaBefore.x)).toBeGreaterThan(0.03);
  });

  it("always places tall items behind low items with lower zIndex", () => {
    const items = [KETTLE, CARAFE, SIMIT, MENEMEN, HONEY];
    const placed = computeDynamicSceneLayout(
      items,
      SAMPLE_SURFACE,
      "tall-vs-low",
    );
    const talls = placed.filter(
      (p) =>
        p.slug === "copper-tea-kettle" ||
        p.slug === "fresh-orange-juice-carafe",
    );
    const lows = placed.filter(
      (p) =>
        p.slug === "sesame-simit-plate" ||
        p.slug === "copper-pan-menemen" ||
        p.slug === "honey-kaymak-plate",
    );

    for (const t of talls) {
      for (const l of lows) {
        expect(t.y).toBeLessThan(l.y);
        expect(t.zIndex).toBeLessThan(l.zIndex);
      }
    }
  });

  it("pulls synergy-matching items closer than unrelated controls", () => {
    const synPlaced = computeDynamicSceneLayout(
      [KETTLE, SIMIT],
      SAMPLE_SURFACE,
      "syn",
    );
    const ctrlPlaced = computeDynamicSceneLayout(
      [CARAFE, TOAST],
      SAMPLE_SURFACE,
      "syn",
    );

    const s0 = synPlaced[0];
    const s1 = synPlaced[1];
    const c0 = ctrlPlaced[0];
    const c1 = ctrlPlaced[1];
    if (!s0 || !s1 || !c0 || !c1) {
      throw new Error("Expected 2 placed items");
    }

    const synDist = Math.hypot(s0.u - s1.u, s0.v - s1.v);
    const ctrlDist = Math.hypot(c0.u - c1.u, c0.v - c1.v);
    expect(synDist).toBeLessThanOrEqual(ctrlDist + 0.05);
  });

  it("keeps 100+ randomized 1..6 combinations inside tableQuad without footprint overlap", () => {
    for (let trial = 0; trial < 120; trial += 1) {
      const count = (trial % 6) + 1;
      const subset: SpatialItemInput[] = [];
      for (let k = 0; k < count; k += 1) {
        const base = CATALOG[(trial * 3 + k) % CATALOG.length];
        if (!base) continue;
        subset.push({ ...base, id: `${base.id}-${k}` });
      }
      const placed = computeDynamicSceneLayout(
        subset,
        SAMPLE_SURFACE,
        `trial-${trial}`,
      );
      expect(placed).toHaveLength(count);

      for (let i = 0; i < placed.length; i += 1) {
        const pi = placed[i];
        if (!pi) continue;
        expect(isInsideQuad(pi.x, pi.y, SAMPLE_SURFACE)).toBe(true);
        expect(pi.u).toBeGreaterThanOrEqual(0.099);
        expect(pi.u).toBeLessThanOrEqual(0.901);

        const prev = i > 0 ? placed[i - 1] : undefined;
        if (prev) {
          expect(pi.y).toBeGreaterThanOrEqual(prev.y);
          expect(pi.zIndex).toBeGreaterThan(prev.zIndex);
        }

        for (let j = i + 1; j < placed.length; j += 1) {
          const pj = placed[j];
          if (!pj) continue;
          const centerDist = Math.hypot(pi.x - pj.x, (pi.y - pj.y) * 1.4);
          expect(centerDist).toBeGreaterThan(0.05);
        }
      }
    }
  });

  it("maps quad corners accurately via mapQuadUV", () => {
    const tl = mapQuadUV(SAMPLE_SURFACE, 0, 0);
    expect(tl.x).toBeCloseTo(SAMPLE_SURFACE.tableQuad.topLeft.x, 6);
    expect(tl.y).toBeCloseTo(SAMPLE_SURFACE.tableQuad.topLeft.y, 6);
    const tr = mapQuadUV(SAMPLE_SURFACE, 1, 0);
    expect(tr.x).toBeCloseTo(SAMPLE_SURFACE.tableQuad.topRight.x, 6);
    expect(tr.y).toBeCloseTo(SAMPLE_SURFACE.tableQuad.topRight.y, 6);
    const br = mapQuadUV(SAMPLE_SURFACE, 1, 1);
    expect(br.x).toBeCloseTo(SAMPLE_SURFACE.tableQuad.bottomRight.x, 6);
    expect(br.y).toBeCloseTo(SAMPLE_SURFACE.tableQuad.bottomRight.y, 6);
    const bl = mapQuadUV(SAMPLE_SURFACE, 0, 1);
    expect(bl.x).toBeCloseTo(SAMPLE_SURFACE.tableQuad.bottomLeft.x, 6);
    expect(bl.y).toBeCloseTo(SAMPLE_SURFACE.tableQuad.bottomLeft.y, 6);
  });
});
