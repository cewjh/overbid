import { describe, expect, it } from "vitest";
import {
  computeMultiZoneSceneLayout,
  type PerspectiveSurface,
  type PlacedSceneItem,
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
});
