import { describe, expect, it } from "vitest";
import {
  computeAutoFitZoom,
  computeDynamicSceneLayout,
  computeItemBoxNorm,
  computeMultiZoneSceneLayout,
  computeRelativeItemScale,
  computeRenderedRadii,
  mapQuadUV,
  type PerspectiveSurface,
  type SpatialItemInput,
} from "../src/sceneLayout.js";

const SAMPLE_SURFACE: PerspectiveSurface = {
  tableQuad: {
    topLeft: { x: 0.21, y: 0.34 },
    topRight: { x: 0.85, y: 0.28 },
    bottomRight: { x: 0.94, y: 0.89 },
    bottomLeft: { x: 0.11, y: 0.74 },
  },
  farScale: 0.78,
  nearScale: 1.08,
  baseItemWidthRatio: 0.235,
  referenceSizeCm: 22,
};

const QUAD_SPAN_X = 0.735;
const QUAD_SPAN_Y = 0.505;

const KETTLE: SpatialItemInput = {
  id: "1",
  slug: "copper-tea-kettle",
  heightClass: "tall",
  physicalScale: 0.92,
  realSizeCm: 30,
  footprintW: 0.54,
  aspectRatio: 0.99,
  synergyTags: ["tea", "classic", "hot"],
};
const CARAFE: SpatialItemInput = {
  id: "2",
  slug: "fresh-orange-juice-carafe",
  heightClass: "tall",
  physicalScale: 0.72,
  realSizeCm: 25,
  footprintW: 0.74,
  aspectRatio: 0.52,
  synergyTags: ["drink", "fresh", "sweet"],
};
const COLA: SpatialItemInput = {
  id: "3",
  slug: "glass-cola-bottle",
  heightClass: "tall",
  physicalScale: 0.62,
  realSizeCm: 23,
  footprintW: 0.84,
  aspectRatio: 0.34,
  synergyTags: ["drink", "cold", "street"],
};
const SIMIT: SpatialItemInput = {
  id: "4",
  slug: "sesame-simit-plate",
  heightClass: "low",
  physicalScale: 0.95,
  realSizeCm: 21,
  footprintW: 0.72,
  aspectRatio: 1.4,
  synergyTags: ["pastry", "tea", "street", "classic"],
};
const MENEMEN: SpatialItemInput = {
  id: "5",
  slug: "copper-pan-menemen",
  heightClass: "low",
  physicalScale: 1.05,
  realSizeCm: 24,
  footprintW: 0.74,
  aspectRatio: 1.45,
  synergyTags: ["hot_pan", "classic", "savory"],
};
const HONEY: SpatialItemInput = {
  id: "6",
  slug: "honey-kaymak-plate",
  heightClass: "low",
  physicalScale: 0.88,
  realSizeCm: 17,
  footprintW: 0.73,
  aspectRatio: 1.4,
  synergyTags: ["sweet", "dairy", "pastry", "classic"],
};
const PISI: SpatialItemInput = {
  id: "7",
  slug: "golden-pisi-basket",
  heightClass: "medium",
  physicalScale: 0.92,
  realSizeCm: 22,
  footprintW: 0.62,
  aspectRatio: 1.11,
  synergyTags: ["pastry", "hot", "sweet", "dairy"],
};
const TOAST: SpatialItemInput = {
  id: "8",
  slug: "burnt-single-toast",
  heightClass: "low",
  physicalScale: 0.76,
  realSizeCm: 18,
  footprintW: 0.69,
  aspectRatio: 1.41,
  synergyTags: ["trap"],
};
const JAM: SpatialItemInput = {
  id: "9",
  slug: "single-plastic-jam-packet",
  heightClass: "low",
  physicalScale: 0.55,
  realSizeCm: 8,
  footprintW: 0.41,
  aspectRatio: 1.31,
  synergyTags: ["trap"],
};
const PAPER_CUP: SpatialItemInput = {
  id: "10",
  slug: "lukewarm-paper-cup-tea",
  heightClass: "medium",
  physicalScale: 0.62,
  realSizeCm: 12,
  footprintW: 0.81,
  aspectRatio: 0.83,
  synergyTags: ["trap", "street"],
};
const CHEESE: SpatialItemInput = {
  id: "11",
  slug: "artisan-cheese-platter",
  heightClass: "low",
  physicalScale: 1.08,
  realSizeCm: 26,
  footprintW: 0.59,
  aspectRatio: 1.4,
  synergyTags: ["dairy", "classic", "savory", "pastry"],
};
const OLIVE_PIT: SpatialItemInput = {
  id: "12",
  slug: "empty-olive-pit-dish",
  heightClass: "low",
  physicalScale: 0.72,
  realSizeCm: 15,
  footprintW: 0.72,
  aspectRatio: 1.4,
  synergyTags: ["trap"],
};

function getPlacedRadii(
  item: SpatialItemInput,
  placedScale: number,
  surface: PerspectiveSurface,
): { rx: number; ry: number } {
  const box = computeItemBoxNorm(
    placedScale,
    item.aspectRatio ?? 1.0,
    surface.baseItemWidthRatio,
  );
  const yFactor =
    item.heightClass === "tall"
      ? 0.42
      : item.heightClass === "medium"
        ? 0.56
        : 0.62;
  return {
    rx: 0.5 * box.widthNorm * 0.88,
    ry: 0.5 * box.heightNorm * yFactor,
  };
}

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

describe("computeDynamicSceneLayout & computeMultiZoneSceneLayout", () => {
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

  it("grows horizontal composition envelope organically from 2 to 6 items", () => {
    const two = computeDynamicSceneLayout(
      [KETTLE, CARAFE],
      SAMPLE_SURFACE,
      "env",
    );
    const six = computeDynamicSceneLayout(
      [KETTLE, CARAFE, SIMIT, MENEMEN, HONEY, PISI],
      SAMPLE_SURFACE,
      "env",
    );
    const span = (arr: typeof two) => {
      const xs = arr.map((p) => p.u);
      return Math.max(...xs) - Math.min(...xs);
    };
    expect(span(two)).toBeLessThan(span(six));
    expect(span(two)).toBeLessThan(0.46);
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

  it("keeps synergy pairs comfortably near without collapsing into overlap", () => {
    const pair = [KETTLE, SIMIT];
    const synPlaced = computeDynamicSceneLayout(pair, SAMPLE_SURFACE, "syn");
    const zoom = computeAutoFitZoom(
      pair,
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    const s0 = synPlaced.find((p) => p.slug === KETTLE.slug);
    const s1 = synPlaced.find((p) => p.slug === SIMIT.slug);
    if (!s0 || !s1) {
      throw new Error("Expected 2 placed items");
    }
    const r0 = computeRenderedRadii(KETTLE, SAMPLE_SURFACE, s0.v, zoom);
    const r1 = computeRenderedRadii(SIMIT, SAMPLE_SURFACE, s1.v, zoom);
    const normDist = Math.hypot(
      (s1.x - s0.x) / (r0.rx + r1.rx + 0.018),
      (s1.y - s0.y) / (r0.ry + r1.ry + 0.016),
    );
    expect(normDist).toBeGreaterThanOrEqual(0.92);
    expect(normDist).toBeLessThanOrEqual(2.3);
  });

  it("scales items proportionally to realSizeCm (kettle > simit > jam)", () => {
    const kettleRel = computeRelativeItemScale(KETTLE, 22);
    const simitRel = computeRelativeItemScale(SIMIT, 22);
    const jamRel = computeRelativeItemScale(JAM, 22);
    expect(kettleRel).toBeGreaterThan(simitRel);
    expect(simitRel).toBeGreaterThan(jamRel);

    const placed = computeDynamicSceneLayout(
      [KETTLE, SIMIT, JAM],
      SAMPLE_SURFACE,
      "size-contrast",
    );
    const k = placed.find((p) => p.slug === KETTLE.slug);
    const s = placed.find((p) => p.slug === SIMIT.slug);
    const j = placed.find((p) => p.slug === JAM.slug);
    expect(k).toBeDefined();
    expect(s).toBeDefined();
    expect(j).toBeDefined();
    if (!k || !s || !j) return;

    expect(k.scale).toBeGreaterThan(s.scale);
    expect(s.scale).toBeGreaterThan(j.scale * 1.4);
  });

  it("applies area-aware auto-fit zoom for sparse vs crowded and tiny vs large items", () => {
    const zoomSingle = computeAutoFitZoom(
      [SIMIT],
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    const zoomTwo = computeAutoFitZoom(
      [KETTLE, SIMIT],
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    const zoomSixLarge = computeAutoFitZoom(
      [KETTLE, CARAFE, SIMIT, MENEMEN, HONEY, PISI],
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    expect(zoomSingle).toBeGreaterThan(zoomSixLarge);
    expect(zoomTwo).toBeGreaterThan(zoomSixLarge);

    const fourTiny = [
      JAM,
      { ...JAM, id: "9b" },
      PAPER_CUP,
      { ...PAPER_CUP, id: "10b" },
    ];
    const fourLarge = [KETTLE, CARAFE, MENEMEN, SIMIT];
    const zoomFourTiny = computeAutoFitZoom(
      fourTiny,
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    const zoomFourLarge = computeAutoFitZoom(
      fourLarge,
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    expect(zoomFourTiny).toBeGreaterThan(zoomFourLarge);
  });

  it("expands low/medium items into the upper tabletop when no tall items exist", () => {
    const lowMediumSix: SpatialItemInput[] = [
      SIMIT,
      MENEMEN,
      HONEY,
      PISI,
      CHEESE,
      TOAST,
    ];
    const placed = computeDynamicSceneLayout(
      lowMediumSix,
      SAMPLE_SURFACE,
      "no-tall-6",
    );
    expect(placed).toHaveLength(6);
    const minV = Math.min(...placed.map((p) => p.v));
    expect(minV).toBeLessThan(0.42);

    const byId = new Map(lowMediumSix.map((it) => [it.id, it]));
    for (let i = 0; i < placed.length; i += 1) {
      const pi = placed[i];
      if (!pi) continue;
      const itemI = byId.get(pi.id);
      if (!itemI) continue;
      const rI = getPlacedRadii(itemI, pi.scale, SAMPLE_SURFACE);
      for (let j = i + 1; j < placed.length; j += 1) {
        const pj = placed[j];
        if (!pj) continue;
        const itemJ = byId.get(pj.id);
        if (!itemJ) continue;
        const rJ = getPlacedRadii(itemJ, pj.scale, SAMPLE_SURFACE);
        const normDist = Math.hypot(
          (pj.x - pi.x) / (rI.rx + rJ.rx + 0.018),
          (pj.y - pi.y) / (rI.ry + rJ.ry + 0.016),
        );
        expect(normDist).toBeGreaterThanOrEqual(0.92);
      }
    }
  });

  it("keeps the 6-item breakfast showcase generous (autoZoom >= 0.92) without clipping or overlap", () => {
    const showcaseSix: SpatialItemInput[] = [
      KETTLE,
      CARAFE,
      OLIVE_PIT,
      HONEY,
      MENEMEN,
      CHEESE,
    ];
    const autoZoom = computeAutoFitZoom(
      showcaseSix,
      SAMPLE_SURFACE,
      QUAD_SPAN_X,
      QUAD_SPAN_Y,
    );
    expect(autoZoom).toBeGreaterThanOrEqual(0.92);

    const placed = computeDynamicSceneLayout(
      showcaseSix,
      SAMPLE_SURFACE,
      "showcase-6",
    );
    expect(placed).toHaveLength(6);

    const byId = new Map(showcaseSix.map((it) => [it.id, it]));
    for (let i = 0; i < placed.length; i += 1) {
      const pi = placed[i];
      if (!pi) continue;
      const itemI = byId.get(pi.id);
      if (!itemI) continue;
      const box = computeItemBoxNorm(
        pi.scale,
        itemI.aspectRatio ?? 1.0,
        SAMPLE_SURFACE.baseItemWidthRatio,
      );
      expect(pi.y - box.heightNorm * 0.94).toBeGreaterThanOrEqual(0.035);
      const rI = getPlacedRadii(itemI, pi.scale, SAMPLE_SURFACE);
      for (let j = i + 1; j < placed.length; j += 1) {
        const pj = placed[j];
        if (!pj) continue;
        const itemJ = byId.get(pj.id);
        if (!itemJ) continue;
        const rJ = getPlacedRadii(itemJ, pj.scale, SAMPLE_SURFACE);
        const normDist = Math.hypot(
          (pj.x - pi.x) / (rI.rx + rJ.rx + 0.018),
          (pj.y - pi.y) / (rI.ry + rJ.ry + 0.016),
        );
        expect(normDist).toBeGreaterThanOrEqual(0.92);
      }
    }
  });

  it("isolates multi-zone placements (e.g. beach_sand vs shallow_water) and sorts global zIndex", () => {
    const beachZone: PerspectiveSurface = {
      tableQuad: {
        topLeft: { x: 0.12, y: 0.52 },
        topRight: { x: 0.62, y: 0.52 },
        bottomRight: { x: 0.68, y: 0.92 },
        bottomLeft: { x: 0.08, y: 0.92 },
      },
      farScale: 0.78,
      nearScale: 1.06,
      baseItemWidthRatio: 0.16,
    };
    const waterZone: PerspectiveSurface = {
      tableQuad: {
        topLeft: { x: 0.66, y: 0.34 },
        topRight: { x: 0.94, y: 0.34 },
        bottomRight: { x: 0.96, y: 0.7 },
        bottomLeft: { x: 0.68, y: 0.7 },
      },
      farScale: 0.72,
      nearScale: 0.96,
      baseItemWidthRatio: 0.15,
    };

    const items: SpatialItemInput[] = [
      { ...KETTLE, id: "tent", slug: "tent", zone: "beach_sand" },
      { ...SIMIT, id: "fire", slug: "campfire", zone: "beach_sand" },
      { ...CARAFE, id: "raft", slug: "bamboo-raft", zone: "shallow_water" },
    ];

    const placed = computeMultiZoneSceneLayout(
      items,
      { beach_sand: beachZone, shallow_water: waterZone },
      "beach_sand",
      "island-1",
    );

    expect(placed).toHaveLength(3);
    const raft = placed.find((p) => p.id === "raft");
    const tent = placed.find((p) => p.id === "tent");
    const fire = placed.find((p) => p.id === "fire");
    expect(raft).toBeDefined();
    expect(tent).toBeDefined();
    expect(fire).toBeDefined();
    if (!raft || !tent || !fire) return;

    expect(isInsideQuad(raft.x, raft.y, waterZone)).toBe(true);
    expect(isInsideQuad(tent.x, tent.y, beachZone)).toBe(true);
    expect(isInsideQuad(fire.x, fire.y, beachZone)).toBe(true);
    expect(placed.map((p) => p.zIndex)).toEqual([10, 11, 12]);
  });

  it("keeps 120 randomized 1..6 combinations inside tableQuad with Goldilocks spacing and top headroom", () => {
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

      const byId = new Map(subset.map((it) => [it.id, it]));

      for (let i = 0; i < placed.length; i += 1) {
        const pi = placed[i];
        if (!pi) continue;
        const itemI = byId.get(pi.id);
        expect(itemI).toBeDefined();
        if (!itemI) continue;

        expect(isInsideQuad(pi.x, pi.y, SAMPLE_SURFACE)).toBe(true);
        expect(pi.u).toBeGreaterThanOrEqual(0.069);
        expect(pi.u).toBeLessThanOrEqual(0.931);

        const box = computeItemBoxNorm(
          pi.scale,
          itemI.aspectRatio ?? 1.0,
          SAMPLE_SURFACE.baseItemWidthRatio,
        );
        expect(pi.y - box.heightNorm * 0.94).toBeGreaterThanOrEqual(0.035);

        const prev = i > 0 ? placed[i - 1] : undefined;
        if (prev) {
          expect(pi.y).toBeGreaterThanOrEqual(prev.y);
          expect(pi.zIndex).toBeGreaterThan(prev.zIndex);
        }

        const rI = getPlacedRadii(itemI, pi.scale, SAMPLE_SURFACE);
        let nearestNormDist = Number.POSITIVE_INFINITY;

        for (let j = 0; j < placed.length; j += 1) {
          if (i === j) continue;
          const pj = placed[j];
          if (!pj) continue;
          const itemJ = byId.get(pj.id);
          if (!itemJ) continue;
          const rJ = getPlacedRadii(itemJ, pj.scale, SAMPLE_SURFACE);
          const minRx = rI.rx + rJ.rx + 0.018;
          const minRy = rI.ry + rJ.ry + 0.016;
          const normDist = Math.hypot(
            (pj.x - pi.x) / minRx,
            (pj.y - pi.y) / minRy,
          );
          if (j > i) {
            expect(normDist).toBeGreaterThanOrEqual(0.92);
          }
          if (normDist < nearestNormDist) {
            nearestNormDist = normDist;
          }
        }

        if (count >= 2) {
          expect(nearestNormDist).toBeLessThanOrEqual(2.3);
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
