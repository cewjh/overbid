import { describe, expect, it } from "vitest";
import {
  computeHorizontalChord,
  computeLayeredStackLayout,
  computeMultiZoneSceneLayout,
  computePolygonArea16x9,
  computePolygonCentroid,
  computeVerticalChord,
  computeVisualBoxCorners,
  isPointInPolygon,
  type PerspectiveSurface,
  type PlacedSceneItem,
  type QuadPoint,
} from "../src/sceneLayout.js";
import {
  computeUnionArea,
  evaluateSceneQuality,
  type SceneQualityItemInput,
  type SceneRect,
} from "../src/sceneQuality.js";

const SHORE_SURFACE: PerspectiveSurface = {
  tableQuad: {
    topLeft: { x: 0.08, y: 0.5 },
    topRight: { x: 0.47, y: 0.49 },
    bottomRight: { x: 0.72, y: 0.93 },
    bottomLeft: { x: 0.07, y: 0.93 },
  },
  farScale: 0.88,
  nearScale: 1.02,
  baseItemWidthRatio: 0.18,
  referenceSizeCm: 115,
};

const LAKE_SURFACE: PerspectiveSurface = {
  tableQuad: {
    topLeft: { x: 0.62, y: 0.47 },
    topRight: { x: 0.95, y: 0.46 },
    bottomRight: { x: 0.95, y: 0.74 },
    bottomLeft: { x: 0.75, y: 0.68 },
  },
  farScale: 0.88,
  nearScale: 1.02,
  baseItemWidthRatio: 0.155,
  referenceSizeCm: 170,
};

const LAKESIDE_ZONES: Record<string, PerspectiveSurface> = {
  shore_ground: SHORE_SURFACE,
  lake_water: LAKE_SURFACE,
};

const LAKESIDE_ITEMS: Record<string, SceneQualityItemInput> = {
  "canvas-aframe-tent": {
    id: "canvas-aframe-tent",
    slug: "canvas-aframe-tent",
    zone: "shore_ground",
    heightClass: "tall",
    physicalScale: 1.35,
    realSizeCm: 210,
    footprintW: 0.7957,
    aspectRatio: 1.2994,
    baselineY: 0.9223,
    synergyTags: ["shelter", "classic", "comfort"],
  },
  "wood-burning-camp-stove": {
    id: "wood-burning-camp-stove",
    slug: "wood-burning-camp-stove",
    zone: "shore_ground",
    heightClass: "tall",
    physicalScale: 1.02,
    realSizeCm: 115,
    footprintW: 0.483,
    aspectRatio: 0.6622,
    baselineY: 0.9398,
    synergyTags: ["fire", "heat", "cooking", "classic"],
  },
  "portable-solar-generator": {
    id: "portable-solar-generator",
    slug: "portable-solar-generator",
    zone: "shore_ground",
    heightClass: "medium",
    physicalScale: 0.85,
    realSizeCm: 85,
    footprintW: 0.8347,
    aspectRatio: 1.5946,
    baselineY: 0.9179,
    synergyTags: ["tech", "power", "comfort"],
  },
  "stone-ring-campfire": {
    id: "stone-ring-campfire",
    slug: "stone-ring-campfire",
    zone: "shore_ground",
    heightClass: "low",
    physicalScale: 0.98,
    realSizeCm: 110,
    footprintW: 0.8292,
    aspectRatio: 1.3636,
    baselineY: 0.9278,
    synergyTags: ["fire", "heat", "cooking", "classic", "guitar"],
  },
  "iron-tripod-dutch-oven": {
    id: "iron-tripod-dutch-oven",
    slug: "iron-tripod-dutch-oven",
    zone: "shore_ground",
    heightClass: "tall",
    physicalScale: 1.05,
    realSizeCm: 125,
    footprintW: 0.9565,
    aspectRatio: 0.7863,
    baselineY: 0.9422,
    synergyTags: ["cooking", "fire", "classic"],
  },
  "brass-hurricane-lantern": {
    id: "brass-hurricane-lantern",
    slug: "brass-hurricane-lantern",
    zone: "shore_ground",
    heightClass: "medium",
    physicalScale: 0.56,
    realSizeCm: 40,
    footprintW: 0.7459,
    aspectRatio: 0.5782,
    baselineY: 0.9437,
    synergyTags: ["light", "classic", "comfort", "fire"],
  },
  "campfire-acoustic-guitar": {
    id: "campfire-acoustic-guitar",
    slug: "campfire-acoustic-guitar",
    zone: "shore_ground",
    heightClass: "tall",
    physicalScale: 0.88,
    realSizeCm: 102,
    footprintW: 0.8725,
    aspectRatio: 0.4146,
    baselineY: 0.9205,
    synergyTags: ["guitar", "fire", "comfort", "classic"],
  },
  "deflated-blue-air-mattress": {
    id: "deflated-blue-air-mattress",
    slug: "deflated-blue-air-mattress",
    zone: "shore_ground",
    heightClass: "low",
    physicalScale: 1.05,
    realSizeCm: 130,
    footprintW: 0.5738,
    aspectRatio: 1.5641,
    baselineY: 0.9265,
    synergyTags: ["trap"],
  },
  "soggy-cardboard-box-shelter": {
    id: "soggy-cardboard-box-shelter",
    slug: "soggy-cardboard-box-shelter",
    zone: "shore_ground",
    heightClass: "medium",
    physicalScale: 0.85,
    realSizeCm: 95,
    footprintW: 0.8333,
    aspectRatio: 1.3333,
    baselineY: 0.9171,
    synergyTags: ["trap"],
  },
  "wooden-fish-trap-crate": {
    id: "wooden-fish-trap-crate",
    slug: "wooden-fish-trap-crate",
    zone: "lake_water",
    heightClass: "low",
    physicalScale: 0.72,
    realSizeCm: 92,
    footprintW: 0.6114,
    aspectRatio: 1.4403,
    baselineY: 0.9193,
    synergyTags: ["fishing", "lake", "cooking"],
  },
  "enamel-coffee-kettle": {
    id: "enamel-coffee-kettle",
    slug: "enamel-coffee-kettle",
    zone: "shore_ground",
    heightClass: "low",
    physicalScale: 0.52,
    realSizeCm: 36,
    footprintW: 0.911,
    aspectRatio: 0.9646,
    baselineY: 0.9285,
    synergyTags: ["cooking", "fire", "classic", "comfort"],
  },
  "cedar-wood-canoe": {
    id: "cedar-wood-canoe",
    slug: "cedar-wood-canoe",
    zone: "lake_water",
    heightClass: "low",
    physicalScale: 1.28,
    realSizeCm: 285,
    footprintW: 0.6808,
    aspectRatio: 4.8148,
    baselineY: 0.937,
    synergyTags: ["lake", "fishing", "classic", "explore"],
  },
  "pink-flamingo-pool-float": {
    id: "pink-flamingo-pool-float",
    slug: "pink-flamingo-pool-float",
    zone: "lake_water",
    heightClass: "medium",
    physicalScale: 0.96,
    realSizeCm: 115,
    footprintW: 0.8769,
    aspectRatio: 1.0263,
    baselineY: 0.9337,
    synergyTags: ["trap", "lake", "comfort"],
  },
};

function requireItem(slug: string): SceneQualityItemInput {
  const item = LAKESIDE_ITEMS[slug];
  if (!item) throw new Error(`Missing test item: ${slug}`);
  return item;
}

describe("evaluateSceneQuality — deterministic evaluator checks", () => {
  it("computes exact 2D rectangle union area without double counting overlap", () => {
    const r1: SceneRect = {
      x1: 0,
      y1: 0,
      x2: 0.2,
      y2: 0.2,
      width: 0.2,
      height: 0.2,
      area: 0.04,
    };
    const r2: SceneRect = {
      x1: 0.1,
      y1: 0.1,
      x2: 0.3,
      y2: 0.3,
      width: 0.2,
      height: 0.2,
      area: 0.04,
    };
    // 0.04 + 0.04 - 0.01 = 0.07
    expect(computeUnionArea([r1, r2])).toBeCloseTo(0.07, 6);
  });

  it("passes cleanly separated and well-proportioned synthetic placements", () => {
    const tent = requireItem("canvas-aframe-tent");
    const lantern = requireItem("brass-hurricane-lantern");
    const placed: PlacedSceneItem[] = [
      {
        id: tent.id,
        slug: tent.slug,
        zone: "shore_ground",
        x: 0.25,
        y: 0.65,
        scale: 1.25,
        zIndex: 10,
        depthV: 0.3,
        u: 0.35,
        v: 0.3,
      },
      {
        id: lantern.id,
        slug: lantern.slug,
        zone: "shore_ground",
        x: 0.45,
        y: 0.82,
        scale: 0.52,
        zIndex: 11,
        depthV: 0.72,
        u: 0.62,
        v: 0.72,
      },
    ];
    const report = evaluateSceneQuality(
      placed,
      [tent, lantern],
      LAKESIDE_ZONES,
      "shore_ground",
    );
    expect(report.pass).toBe(true);
    expect(report.violations).toEqual([]);
  });

  it("flags OCCLUDED_ITEM and SEVERE_OVERLAP when a front item blocks a rear item", () => {
    const lantern = requireItem("brass-hurricane-lantern");
    const mattress = requireItem("deflated-blue-air-mattress");
    const placed: PlacedSceneItem[] = [
      {
        id: lantern.id,
        slug: lantern.slug,
        zone: "shore_ground",
        x: 0.35,
        y: 0.75,
        scale: 0.65,
        zIndex: 10,
        depthV: 0.55,
        u: 0.5,
        v: 0.55,
      },
      {
        id: mattress.id,
        slug: mattress.slug,
        zone: "shore_ground",
        x: 0.35,
        y: 0.76,
        scale: 1.35,
        zIndex: 11,
        depthV: 0.6,
        u: 0.5,
        v: 0.6,
      },
    ];
    const report = evaluateSceneQuality(
      placed,
      [lantern, mattress],
      LAKESIDE_ZONES,
      "shore_ground",
    );
    expect(report.pass).toBe(false);
    expect(report.summary.OCCLUDED_ITEM).toBeGreaterThanOrEqual(1);
    expect(report.summary.SEVERE_OVERLAP).toBeGreaterThanOrEqual(1);
  });

  it("flags SCALE_INVERSION when smaller realSizeCm renders larger in the same zone", () => {
    const tent = requireItem("canvas-aframe-tent");
    const mattress = requireItem("deflated-blue-air-mattress");
    const placed: PlacedSceneItem[] = [
      {
        id: tent.id,
        slug: tent.slug,
        zone: "shore_ground",
        x: 0.22,
        y: 0.65,
        scale: 0.8,
        zIndex: 10,
        depthV: 0.3,
        u: 0.28,
        v: 0.3,
      },
      {
        id: mattress.id,
        slug: mattress.slug,
        zone: "shore_ground",
        x: 0.48,
        y: 0.85,
        scale: 1.3,
        zIndex: 11,
        depthV: 0.82,
        u: 0.68,
        v: 0.82,
      },
    ];
    const report = evaluateSceneQuality(
      placed,
      [tent, mattress],
      LAKESIDE_ZONES,
      "shore_ground",
    );
    expect(report.pass).toBe(false);
    expect(report.summary.SCALE_INVERSION).toBeGreaterThanOrEqual(1);
  });

  it("flags OUT_OF_ZONE and VIEWPORT_CLIP on boundary escapes", () => {
    const tent = requireItem("canvas-aframe-tent");
    const placed: PlacedSceneItem[] = [
      {
        id: tent.id,
        slug: tent.slug,
        zone: "shore_ground",
        x: 0.92,
        y: 0.32,
        scale: 1.4,
        zIndex: 10,
        depthV: 0.1,
        u: 0.95,
        v: 0.1,
      },
    ];
    const report = evaluateSceneQuality(
      placed,
      [tent],
      LAKESIDE_ZONES,
      "shore_ground",
    );
    expect(report.pass).toBe(false);
    expect(report.summary.OUT_OF_ZONE).toBe(1);
    expect(report.summary.VIEWPORT_CLIP).toBe(1);
  });
});

describe("Lakeside live screenshot regressions — quality gate", () => {
  it("TestHost 5-item set (tent + mattress + cardboard + lantern + fish crate) passes visibility and scale dominance", () => {
    const items = [
      requireItem("wooden-fish-trap-crate"),
      requireItem("canvas-aframe-tent"),
      requireItem("deflated-blue-air-mattress"),
      requireItem("soggy-cardboard-box-shelter"),
      requireItem("brass-hurricane-lantern"),
    ];
    const placed = computeMultiZoneSceneLayout(
      items,
      LAKESIDE_ZONES,
      "shore_ground",
      "V79LQD-host",
    );
    const report = evaluateSceneQuality(
      placed,
      items,
      LAKESIDE_ZONES,
      "shore_ground",
    );
    if (!report.pass) {
      console.info(
        "[Red-Phase Repro #1 TestHost]",
        report.summary,
        report.violations.map((v) => v.message),
      );
    }
    expect(report.violations).toEqual([]);
    expect(report.pass).toBe(true);
  });

  it("Bot #2 5-item dense shore set (campfire + tripod + stove + solar + guitar) passes occlusion and overlap gates", () => {
    const items = [
      requireItem("stone-ring-campfire"),
      requireItem("iron-tripod-dutch-oven"),
      requireItem("wood-burning-camp-stove"),
      requireItem("portable-solar-generator"),
      requireItem("campfire-acoustic-guitar"),
    ];
    const placed = computeMultiZoneSceneLayout(
      items,
      LAKESIDE_ZONES,
      "shore_ground",
      "V79LQD-bot2",
    );
    const report = evaluateSceneQuality(
      placed,
      items,
      LAKESIDE_ZONES,
      "shore_ground",
    );
    if (!report.pass) {
      console.info(
        "[Red-Phase Repro #2 Bot2]",
        report.summary,
        report.violations.map((v) => v.message),
      );
    }
    expect(report.violations).toEqual([]);
    expect(report.pass).toBe(true);
  });

  it("Live E2E 3-item shore set (mattress + tent + lantern) keeps lantern >= 85% visible and low pair overlap", () => {
    const items = [
      requireItem("deflated-blue-air-mattress"),
      requireItem("canvas-aframe-tent"),
      requireItem("brass-hurricane-lantern"),
    ];
    for (let i = 0; i < 30; i += 1) {
      const seed = `JBZWCE-player-${i}`;
      const placed = computeMultiZoneSceneLayout(
        items,
        LAKESIDE_ZONES,
        "shore_ground",
        seed,
      );
      const report = evaluateSceneQuality(
        placed,
        items,
        LAKESIDE_ZONES,
        "shore_ground",
        { minVisibleRatio: 0.85, maxPairOverlapRatio: 0.15 },
      );
      expect(report.violations).toEqual([]);
      expect(report.pass).toBe(true);
    }
  });

  it("flags OUT_OF_ZONE when a wide scatter item's center is inside boundaryPolygon but its base footprint spills outside", () => {
    const lakePoly: QuadPoint[] = [
      { x: 0.53, y: 0.395 },
      { x: 0.975, y: 0.39 },
      { x: 0.975, y: 0.735 },
      { x: 0.92, y: 0.72 },
      { x: 0.84, y: 0.655 },
      { x: 0.77, y: 0.59 },
      { x: 0.705, y: 0.525 },
      { x: 0.645, y: 0.47 },
      { x: 0.585, y: 0.425 },
    ];
    const lakeSurface: PerspectiveSurface = {
      tableQuad: {
        topLeft: { x: 0.53, y: 0.395 },
        topRight: { x: 0.975, y: 0.39 },
        bottomRight: { x: 0.975, y: 0.735 },
        bottomLeft: { x: 0.72, y: 0.69 },
      },
      boundaryPolygon: lakePoly,
      surfaceMaterial: "water",
      containFootprint: true,
      farScale: 0.86,
      nearScale: 1.0,
      baseItemWidthRatio: 0.125,
      referenceSizeCm: 175,
    };
    const canoe = requireItem("cedar-wood-canoe");
    // Center (0.77, 0.56) is inside lakePoly (chord minX ≈ 0.740), while left bow extends to ~0.727 < 0.740
    const spillingPlacement: PlacedSceneItem = {
      id: canoe.id,
      slug: canoe.slug,
      zone: "lake_water",
      x: 0.77,
      y: 0.56,
      scale: 1.25,
      zIndex: 10,
      depthV: 0.5,
      u: 0.27,
      v: 0.5,
    };
    const report = evaluateSceneQuality(
      [spillingPlacement],
      [canoe],
      { lake_water: lakeSurface },
      "lake_water",
    );
    expect(report.pass).toBe(false);
    expect(report.summary.OUT_OF_ZONE).toBe(1);
  });

  it("6: Tam Göl Kampı keeps canoe & flamingo inside curved shoreline with zero overlap across 30 seeds", () => {
    const shorePoly: QuadPoint[] = [
      { x: 0.06, y: 0.5 },
      { x: 0.49, y: 0.49 },
      { x: 0.59, y: 0.55 },
      { x: 0.68, y: 0.64 },
      { x: 0.78, y: 0.75 },
      { x: 0.86, y: 0.93 },
      { x: 0.06, y: 0.93 },
    ];
    const lakePoly: QuadPoint[] = [
      { x: 0.53, y: 0.395 },
      { x: 0.975, y: 0.39 },
      { x: 0.975, y: 0.735 },
      { x: 0.92, y: 0.72 },
      { x: 0.84, y: 0.655 },
      { x: 0.77, y: 0.59 },
      { x: 0.705, y: 0.525 },
      { x: 0.645, y: 0.47 },
      { x: 0.585, y: 0.425 },
    ];
    const curvedZones: Record<string, PerspectiveSurface> = {
      shore_ground: {
        tableQuad: {
          topLeft: { x: 0.06, y: 0.5 },
          topRight: { x: 0.49, y: 0.49 },
          bottomRight: { x: 0.86, y: 0.93 },
          bottomLeft: { x: 0.06, y: 0.93 },
        },
        boundaryPolygon: shorePoly,
        surfaceMaterial: "solid",
        containFootprint: true,
        farScale: 0.88,
        nearScale: 1.02,
        baseItemWidthRatio: 0.175,
        referenceSizeCm: 115,
      },
      lake_water: {
        tableQuad: {
          topLeft: { x: 0.53, y: 0.395 },
          topRight: { x: 0.975, y: 0.39 },
          bottomRight: { x: 0.975, y: 0.735 },
          bottomLeft: { x: 0.72, y: 0.69 },
        },
        boundaryPolygon: lakePoly,
        surfaceMaterial: "water",
        containFootprint: true,
        farScale: 0.86,
        nearScale: 1.0,
        baseItemWidthRatio: 0.125,
        referenceSizeCm: 175,
      },
    };
    const items = [
      requireItem("canvas-aframe-tent"),
      requireItem("wood-burning-camp-stove"),
      requireItem("stone-ring-campfire"),
      requireItem("enamel-coffee-kettle"),
      requireItem("cedar-wood-canoe"),
      requireItem("pink-flamingo-pool-float"),
    ];
    for (let i = 0; i < 30; i += 1) {
      const placed = computeMultiZoneSceneLayout(
        items,
        curvedZones,
        "shore_ground",
        `lakeside-camp-6-${i}`,
      );
      const report = evaluateSceneQuality(
        placed,
        items,
        curvedZones,
        "shore_ground",
        { minVisibleRatio: 0.78, maxPairOverlapRatio: 0.22 },
      );
      if (!report.pass) {
        console.info(
          `[Red-Phase Repro #3 Tam Gol Kampi seed=${i}]`,
          report.summary,
          report.violations.map((v) => v.message),
        );
      }
      expect(report.violations).toEqual([]);
      expect(report.pass).toBe(true);
    }
  });
});

describe("Layered-Stack Quality Gate (band order & EXACT_CENTER_STACK)", () => {
  const WRAP_SURFACE: PerspectiveSurface = {
    layoutMode: "layered_stack",
    tableQuad: {
      topLeft: { x: 0.1, y: 0.34 },
      topRight: { x: 0.64, y: 0.32 },
      bottomRight: { x: 0.66, y: 0.72 },
      bottomLeft: { x: 0.08, y: 0.74 },
    },
    farScale: 0.94,
    nearScale: 1.04,
    baseItemWidthRatio: 0.135,
    referenceSizeCm: 11,
  };

  const WRAP_ZONES = { wrap_interior: WRAP_SURFACE };

  const MARUL: SceneQualityItemInput = {
    id: "marul",
    slug: "gobek-marul-leaves",
    zone: "wrap_interior",
    heightClass: "low",
    physicalScale: 1.15,
    realSizeCm: 14,
    footprintW: 0.78,
    aspectRatio: 1.4,
    baselineY: 0.92,
    synergyTags: ["greens"],
    layerBand: "base_bed",
    scatterCount: 3,
  };

  const CIGKOFTE: SceneQualityItemInput = {
    id: "cigkofte",
    slug: "hand-kneaded-cigkofte",
    zone: "wrap_interior",
    heightClass: "low",
    physicalScale: 1.0,
    realSizeCm: 11,
    footprintW: 0.75,
    aspectRatio: 1.35,
    baselineY: 0.92,
    synergyTags: ["core"],
    layerBand: "core",
    scatterCount: 3,
  };

  const TOMATO: SceneQualityItemInput = {
    id: "tomato",
    slug: "sliced-vine-tomatoes",
    zone: "wrap_interior",
    heightClass: "low",
    physicalScale: 0.72,
    realSizeCm: 7,
    footprintW: 0.74,
    aspectRatio: 1.25,
    baselineY: 0.92,
    synergyTags: ["topping"],
    layerBand: "topping",
    scatterCount: 3,
  };

  const NAR: SceneQualityItemInput = {
    id: "nar",
    slug: "pomegranate-molasses-drizzle",
    zone: "wrap_interior",
    heightClass: "tall",
    physicalScale: 1.0,
    realSizeCm: 14,
    footprintW: 0.45,
    aspectRatio: 0.45,
    baselineY: 0.94,
    synergyTags: ["glaze"],
    layerBand: "sauce",
    scatterCount: 1,
  };

  const CHILI: SceneQualityItemInput = {
    id: "chili",
    slug: "urfa-hot-chili-sauce",
    zone: "wrap_interior",
    heightClass: "tall",
    physicalScale: 1.0,
    realSizeCm: 14,
    footprintW: 0.45,
    aspectRatio: 0.45,
    baselineY: 0.94,
    synergyTags: ["glaze"],
    layerBand: "sauce",
    scatterCount: 1,
  };

  it("passes stacked base_bed + core + topping + multiple sauces with zero violations", () => {
    const items = [MARUL, CIGKOFTE, TOMATO, NAR, CHILI];
    const placed = computeLayeredStackLayout(items, WRAP_SURFACE, "qa-stack");
    const report = evaluateSceneQuality(
      placed,
      items,
      WRAP_ZONES,
      "wrap_interior",
    );
    expect(report.violations).toEqual([]);
    expect(report.pass).toBe(true);
  });

  it("flags LAYER_ORDER_VIOLATION when base_bed renders at higher zIndex than topping", () => {
    const placed: PlacedSceneItem[] = [
      {
        id: MARUL.id,
        slug: MARUL.slug,
        zone: "wrap_interior",
        x: 0.35,
        y: 0.55,
        scale: 1.1,
        zIndex: 20,
        depthV: 0.5,
        u: 0.5,
        v: 0.5,
        layerBand: "base_bed",
      },
      {
        id: TOMATO.id,
        slug: TOMATO.slug,
        zone: "wrap_interior",
        x: 0.4,
        y: 0.55,
        scale: 0.7,
        zIndex: 10,
        depthV: 0.5,
        u: 0.58,
        v: 0.5,
        layerBand: "topping",
      },
    ];
    const report = evaluateSceneQuality(
      placed,
      [MARUL, TOMATO],
      WRAP_ZONES,
      "wrap_interior",
    );
    expect(report.pass).toBe(false);
    expect(report.summary.LAYER_ORDER_VIOLATION).toBeGreaterThanOrEqual(1);
  });

  it("flags EXACT_CENTER_STACK for same-band center burial while allowing cross-band center stacking", () => {
    const sameBandPlaced: PlacedSceneItem[] = [
      {
        id: `${TOMATO.id}#p0`,
        slug: TOMATO.slug,
        zone: "wrap_interior",
        x: 0.36,
        y: 0.54,
        scale: 0.72,
        zIndex: 10,
        depthV: 0.5,
        u: 0.5,
        v: 0.5,
        layerBand: "topping",
      },
      {
        id: `${TOMATO.id}#p1`,
        slug: TOMATO.slug,
        zone: "wrap_interior",
        x: 0.362,
        y: 0.541,
        scale: 0.72,
        zIndex: 11,
        depthV: 0.5,
        u: 0.5,
        v: 0.5,
        layerBand: "topping",
      },
    ];
    const badReport = evaluateSceneQuality(
      sameBandPlaced,
      [TOMATO],
      WRAP_ZONES,
      "wrap_interior",
    );
    expect(badReport.pass).toBe(false);
    expect(badReport.summary.EXACT_CENTER_STACK).toBe(1);

    const crossBandPlaced: PlacedSceneItem[] = [
      {
        id: MARUL.id,
        slug: MARUL.slug,
        zone: "wrap_interior",
        x: 0.36,
        y: 0.54,
        scale: 1.1,
        zIndex: 10,
        depthV: 0.5,
        u: 0.5,
        v: 0.5,
        layerBand: "base_bed",
      },
      {
        id: CIGKOFTE.id,
        slug: CIGKOFTE.slug,
        zone: "wrap_interior",
        x: 0.361,
        y: 0.541,
        scale: 1.0,
        zIndex: 11,
        depthV: 0.5,
        u: 0.5,
        v: 0.5,
        layerBand: "core",
      },
    ];
    const goodReport = evaluateSceneQuality(
      crossBandPlaced,
      [MARUL, CIGKOFTE],
      WRAP_ZONES,
      "wrap_interior",
    );
    expect(goodReport.violations).toEqual([]);
    expect(goodReport.pass).toBe(true);
  });

  it("prevents EXACT_CENTER_STACK between tall onion and flat radish across 150 seeds", () => {
    const ONION: SceneQualityItemInput = {
      id: "onion",
      slug: "whole-unpeeled-raw-onion",
      zone: "wrap_interior",
      heightClass: "medium",
      physicalScale: 0.92,
      realSizeCm: 10,
      footprintW: 0.746,
      aspectRatio: 0.8366,
      baselineY: 0.934,
      synergyTags: ["trap"],
      layerBand: "topping",
      scatterCount: 1,
    };
    const RADISH: SceneQualityItemInput = {
      id: "radish",
      slug: "crimson-radish-slices",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 0.6,
      realSizeCm: 5.5,
      footprintW: 0.384,
      aspectRatio: 1.6718,
      baselineY: 0.927,
      synergyTags: ["crunch", "fresh", "topping"],
      layerBand: "topping",
      scatterCount: 3,
    };
    for (let i = 0; i < 150; i += 1) {
      const items = [ONION, RADISH, TOMATO];
      const placed = computeLayeredStackLayout(
        items,
        WRAP_SURFACE,
        `cigkofte-durum-gate-${i}:wrap_interior`,
      );
      const report = evaluateSceneQuality(
        placed,
        items,
        WRAP_ZONES,
        "wrap_interior",
      );
      expect(report.violations).toEqual([]);
      expect(report.pass).toBe(true);
    }
  });

  it("keeps dual wide cigkofte base_bed spreads completely inside the lavash horizontal rim across 50 seeds", () => {
    const DUAL_WRAP_SURFACE: PerspectiveSurface = {
      layoutMode: "layered_stack",
      tableQuad: {
        topLeft: { x: 0.35, y: 0.46 },
        topRight: { x: 0.65, y: 0.45 },
        bottomRight: { x: 0.66, y: 0.72 },
        bottomLeft: { x: 0.34, y: 0.73 },
      },
      farScale: 0.94,
      nearScale: 1.04,
      baseItemWidthRatio: 0.175,
      referenceSizeCm: 14,
    };
    const CLASSIC_SPREAD: SceneQualityItemInput = {
      id: "classic-cigkofte",
      slug: "hand-kneaded-cigkofte",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.75,
      realSizeCm: 27,
      footprintW: 0.821,
      aspectRatio: 3.0968,
      baselineY: 0.92,
      synergyTags: ["core", "classic", "savory"],
      layerBand: "base_bed",
      scatterCount: 1,
      maxRotationDeg: 4,
      allowFlipX: true,
    };
    const ISOT_SPREAD: SceneQualityItemInput = {
      id: "isot-cigkofte",
      slug: "extra-spicy-isot-cigkofte",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.75,
      realSizeCm: 27,
      footprintW: 0.844,
      aspectRatio: 3.1373,
      baselineY: 0.915,
      synergyTags: ["core", "spicy", "savory"],
      layerBand: "base_bed",
      scatterCount: 1,
      maxRotationDeg: 4,
      allowFlipX: true,
    };
    const items = [CLASSIC_SPREAD, ISOT_SPREAD];
    for (let i = 0; i < 50; i += 1) {
      const placed = computeLayeredStackLayout(
        items,
        DUAL_WRAP_SURFACE,
        `dual-cigkofte-${i}`,
      );
      const report = evaluateSceneQuality(
        placed,
        items,
        { wrap_interior: DUAL_WRAP_SURFACE },
        "wrap_interior",
      );
      expect(report.violations).toEqual([]);
      expect(report.pass).toBe(true);
    }
  });

  it("computes freeform polygon containment, chords, Shoelace area, centroid, and rotated visual corners", () => {
    const diamond: QuadPoint[] = [
      { x: 0.5, y: 0.3 },
      { x: 0.7, y: 0.5 },
      { x: 0.5, y: 0.7 },
      { x: 0.3, y: 0.5 },
    ];
    expect(isPointInPolygon(0.5, 0.5, diamond)).toBe(true);
    expect(isPointInPolygon(0.32, 0.32, diamond)).toBe(false);

    const centroid = computePolygonCentroid(diamond);
    expect(centroid.x).toBeCloseTo(0.5, 5);
    expect(centroid.y).toBeCloseTo(0.5, 5);

    const area = computePolygonArea16x9(diamond);
    // Diagonals: 0.4 * 16 = 6.4, 0.4 * 9 = 3.6 => area = 0.5 * 6.4 * 3.6 = 11.52
    expect(area).toBeCloseTo(11.52, 3);

    const hChord = computeHorizontalChord(diamond, 0.4);
    expect(hChord?.minX).toBeCloseTo(0.4, 4);
    expect(hChord?.maxX).toBeCloseTo(0.6, 4);

    const vChord = computeVerticalChord(diamond, 0.6);
    expect(vChord?.minY).toBeCloseTo(0.4, 4);
    expect(vChord?.maxY).toBeCloseTo(0.6, 4);

    const corners = computeVisualBoxCorners(0.5, 0.5, 0.2, 0.2, 0.5, 45, 0);
    expect(corners).toHaveLength(4);
    // Corner offsets rotate outward from cardinal axes
    expect(Math.abs(corners[0].x - 0.5)).toBeGreaterThan(0);
  });

  it("flags 4-corner OUT_OF_ZONE on rotated layered_stack items outside boundaryPolygon while preserving scatter tall props", () => {
    const irregularOval: QuadPoint[] = [
      { x: 0.5, y: 0.3 },
      { x: 0.65, y: 0.38 },
      { x: 0.66, y: 0.55 },
      { x: 0.5, y: 0.7 },
      { x: 0.34, y: 0.55 },
      { x: 0.35, y: 0.38 },
    ];
    const polyBoxQuad = {
      topLeft: { x: 0.34, y: 0.3 },
      topRight: { x: 0.66, y: 0.3 },
      bottomRight: { x: 0.66, y: 0.7 },
      bottomLeft: { x: 0.34, y: 0.7 },
    };
    const layeredPolySurface: PerspectiveSurface = {
      layoutMode: "layered_stack",
      tableQuad: polyBoxQuad,
      boundaryPolygon: irregularOval,
      farScale: 1,
      nearScale: 1,
      baseItemWidthRatio: 0.2,
      referenceSizeCm: 14,
    };
    const wideItem: SceneQualityItemInput = {
      id: "wide-corner-test",
      slug: "wide-corner-test",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.4,
      realSizeCm: 20,
      footprintW: 0.8,
      aspectRatio: 2.2,
      baselineY: 0.92,
      synergyTags: ["core"],
      layerBand: "base_bed",
    };
    // Anchor (0.5, 0.66) is inside irregularOval, but horizontal span extends corners outside pinched bottom
    const badPlacement: PlacedSceneItem = {
      id: "wide-corner-test",
      slug: "wide-corner-test",
      zone: "wrap_interior",
      x: 0.5,
      y: 0.66,
      scale: 1.4,
      zIndex: 10,
      depthV: 0.9,
      u: 0.5,
      v: 0.9,
      rotationDeg: 18,
      layerBand: "base_bed",
    };
    const layeredReport = evaluateSceneQuality(
      [badPlacement],
      [wideItem],
      { wrap_interior: layeredPolySurface },
      "wrap_interior",
    );
    expect(layeredReport.violations.some((v) => v.code === "OUT_OF_ZONE")).toBe(
      true,
    );

    // Same irregular polygon under scatter mode: tall prop anchored inside does NOT trigger 4-corner spill
    const scatterPolySurface: PerspectiveSurface = {
      ...layeredPolySurface,
      layoutMode: "scatter",
    };
    const tallProp: SceneQualityItemInput = {
      id: "tall-tent-test",
      slug: "tall-tent-test",
      zone: "shore",
      heightClass: "tall",
      physicalScale: 1.0,
      realSizeCm: 45,
      footprintW: 0.7,
      aspectRatio: 0.75,
      baselineY: 0.94,
      synergyTags: ["camp"],
    };
    const scatterPlacement: PlacedSceneItem = {
      id: "tall-tent-test",
      slug: "tall-tent-test",
      zone: "shore",
      x: 0.5,
      y: 0.36,
      scale: 1.0,
      zIndex: 12,
      depthV: 0.15,
      u: 0.5,
      v: 0.15,
    };
    const scatterReport = evaluateSceneQuality(
      [scatterPlacement],
      [tallProp],
      { shore: scatterPolySurface },
      "shore",
    );
    expect(scatterReport.violations.some((v) => v.code === "OUT_OF_ZONE")).toBe(
      false,
    );
  });

  it("keeps 1, 2 spreads, and 6-item full wrap strictly inside extracted lavash boundaryPolygon across 100 seeds", () => {
    const LAVASH_POLYGON: QuadPoint[] = [
      { x: 0.3206, y: 0.4503 },
      { x: 0.3477, y: 0.3767 },
      { x: 0.385, y: 0.3297 },
      { x: 0.4233, y: 0.3047 },
      { x: 0.4601, y: 0.2977 },
      { x: 0.4943, y: 0.308 },
      { x: 0.5251, y: 0.3289 },
      { x: 0.5588, y: 0.3502 },
      { x: 0.6047, y: 0.3794 },
      { x: 0.6475, y: 0.4467 },
      { x: 0.6537, y: 0.5441 },
      { x: 0.6191, y: 0.6226 },
      { x: 0.5717, y: 0.6616 },
      { x: 0.5293, y: 0.6748 },
      { x: 0.4937, y: 0.6748 },
      { x: 0.4602, y: 0.6906 },
      { x: 0.4149, y: 0.7133 },
      { x: 0.3647, y: 0.6953 },
      { x: 0.3255, y: 0.6324 },
      { x: 0.3103, y: 0.5416 },
    ];
    const EXTRACTED_WRAP_SURFACE: PerspectiveSurface = {
      layoutMode: "layered_stack",
      tableQuad: {
        topLeft: { x: 0.3103, y: 0.2977 },
        topRight: { x: 0.6537, y: 0.2977 },
        bottomRight: { x: 0.6537, y: 0.7133 },
        bottomLeft: { x: 0.3103, y: 0.7133 },
      },
      boundaryPolygon: LAVASH_POLYGON,
      farScale: 0.94,
      nearScale: 1.04,
      baseItemWidthRatio: 0.175,
      referenceSizeCm: 14,
    };
    const CLASSIC_SPREAD: SceneQualityItemInput = {
      id: "classic-cigkofte",
      slug: "hand-kneaded-cigkofte",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.75,
      realSizeCm: 25,
      footprintW: 0.744,
      aspectRatio: 2.2,
      baselineY: 0.913,
      synergyTags: ["core", "classic", "savory"],
      layerBand: "base_bed",
      scatterCount: 1,
      maxRotationDeg: 4,
      allowFlipX: true,
    };
    const ISOT_SPREAD: SceneQualityItemInput = {
      id: "isot-cigkofte",
      slug: "extra-spicy-isot-cigkofte",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.75,
      realSizeCm: 25,
      footprintW: 0.768,
      aspectRatio: 2.2651,
      baselineY: 0.919,
      synergyTags: ["core", "spicy", "savory"],
      layerBand: "base_bed",
      scatterCount: 1,
      maxRotationDeg: 4,
      allowFlipX: true,
    };
    const LETTUCE: SceneQualityItemInput = {
      id: "lettuce",
      slug: "gobek-marul-leaves",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 0.85,
      realSizeCm: 9,
      footprintW: 0.608,
      aspectRatio: 1.07,
      baselineY: 0.925,
      synergyTags: ["fresh"],
      layerBand: "topping",
      scatterCount: 2,
      maxRotationDeg: 22,
      allowFlipX: true,
    };
    const TOMATO: SceneQualityItemInput = {
      id: "tomato",
      slug: "sliced-vine-tomatoes",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 0.75,
      realSizeCm: 7,
      footprintW: 0.559,
      aspectRatio: 1.2635,
      baselineY: 0.93,
      synergyTags: ["fresh"],
      layerBand: "topping",
      scatterCount: 3,
      maxRotationDeg: 35,
      allowFlipX: true,
    };
    const PICKLES: SceneQualityItemInput = {
      id: "pickles",
      slug: "crunchy-gherkin-pickles",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 0.65,
      realSizeCm: 6,
      footprintW: 0.823,
      aspectRatio: 1.2152,
      baselineY: 0.922,
      synergyTags: ["crunchy"],
      layerBand: "topping",
      scatterCount: 3,
      maxRotationDeg: 30,
      allowFlipX: true,
    };
    const SAUCE: SceneQualityItemInput = {
      id: "nar-eksisi",
      slug: "pomegranate-molasses-drizzle",
      zone: "wrap_interior",
      heightClass: "low",
      physicalScale: 1.0,
      realSizeCm: 14,
      footprintW: 0.387,
      aspectRatio: 0.9328,
      baselineY: 0.931,
      synergyTags: ["sauce"],
      layerBand: "sauce",
      scatterCount: 1,
    };

    const combos = [
      [CLASSIC_SPREAD],
      [CLASSIC_SPREAD, ISOT_SPREAD],
      [CLASSIC_SPREAD, ISOT_SPREAD, LETTUCE, TOMATO, PICKLES, SAUCE],
    ];
    for (const combo of combos) {
      for (let seedIdx = 0; seedIdx < 100; seedIdx += 1) {
        const placed = computeLayeredStackLayout(
          combo,
          EXTRACTED_WRAP_SURFACE,
          `poly-lavash-${combo.length}-${seedIdx}`,
        );
        const report = evaluateSceneQuality(
          placed,
          combo,
          { wrap_interior: EXTRACTED_WRAP_SURFACE },
          "wrap_interior",
        );
        expect(report.violations).toEqual([]);
        expect(report.pass).toBe(true);
      }
    }
  });
});
