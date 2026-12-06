import {
  computeFootprintHalfWidth,
  computeItemBoxNorm,
  computeVisualBoxCorners,
  getSurfaceBoundaryPolygon,
  isPointInPolygon,
  LAYER_BAND_PRIORITY,
  type LayerBand,
  type PerspectiveSurface,
  type PlacedSceneItem,
  type SpatialItemInput,
  shouldContainFootprint,
} from "./sceneLayout.js";

export interface SceneQualityItemInput extends SpatialItemInput {
  baselineY?: number;
}

export interface SceneRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  height: number;
  area: number;
}

export type SceneQualityViolationCode =
  | "OCCLUDED_ITEM"
  | "SEVERE_OVERLAP"
  | "SCALE_INVERSION"
  | "OUT_OF_ZONE"
  | "VIEWPORT_CLIP"
  | "SPARSE_SCATTER"
  | "LAYER_ORDER_VIOLATION"
  | "EXACT_CENTER_STACK";

export interface SceneQualityViolation {
  code: SceneQualityViolationCode;
  itemSlug: string;
  otherSlug?: string;
  zone: string;
  measured: number;
  threshold: number;
  message: string;
}

export interface SceneQualityThresholds {
  minVisibleRatio: number;
  maxPairOverlapRatio: number;
  scaleGapTrigger: number;
  minScaleDominanceRatio: number;
  maxNearestNormDist: number;
  minSameBandCenterDistRatio: number;
}

export const DEFAULT_SCENE_QUALITY_THRESHOLDS: SceneQualityThresholds = {
  minVisibleRatio: 0.72,
  maxPairOverlapRatio: 0.25,
  scaleGapTrigger: 1.12,
  minScaleDominanceRatio: 0.96,
  maxNearestNormDist: 2.35,
  minSameBandCenterDistRatio: 0.25,
};

export interface SceneQualityReport {
  pass: boolean;
  violations: SceneQualityViolation[];
  summary: Record<SceneQualityViolationCode, number>;
}

/**
 * Mirrors drawLiveScene25DFrame horizontal centering and baseline anchoring
 * in normalized [0..1] canvas coordinates.
 */
export function computeSceneRect(
  placed: PlacedSceneItem,
  item: SceneQualityItemInput,
  surface: PerspectiveSurface,
): SceneRect {
  const aspect = Math.max(0.28, item.aspectRatio ?? 1.0);
  const box = computeItemBoxNorm(
    placed.scale,
    aspect,
    surface.baseItemWidthRatio,
  );
  const baselineY = item.baselineY ?? 0.93;
  const x1 = placed.x - box.widthNorm * 0.5;
  const x2 = x1 + box.widthNorm;
  const y1 = placed.y - baselineY * box.heightNorm;
  const y2 = y1 + box.heightNorm;
  return {
    x1,
    y1,
    x2,
    y2,
    width: box.widthNorm,
    height: box.heightNorm,
    area: Math.max(0, box.widthNorm * box.heightNorm),
  };
}

function insetRect(rect: SceneRect, padX = 0.08, padY = 0.08): SceneRect {
  const dx = rect.width * padX;
  const dy = rect.height * padY;
  const x1 = rect.x1 + dx;
  const x2 = Math.max(x1, rect.x2 - dx);
  const y1 = rect.y1 + dy;
  const y2 = Math.max(y1, rect.y2 - dy);
  const width = x2 - x1;
  const height = y2 - y1;
  return { x1, y1, x2, y2, width, height, area: width * height };
}

function intersectRect(a: SceneRect, b: SceneRect): SceneRect | null {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  if (x2 <= x1 || y2 <= y1) return null;
  const width = x2 - x1;
  const height = y2 - y1;
  return { x1, y1, x2, y2, width, height, area: width * height };
}

/**
 * Exact 2D axis-aligned rectangle union via sweep-line over sorted X slabs.
 */
export function computeUnionArea(rects: readonly SceneRect[]): number {
  if (rects.length === 0) return 0;
  const xs: number[] = [];
  for (const r of rects) {
    if (r.x2 > r.x1 && r.y2 > r.y1) {
      xs.push(r.x1, r.x2);
    }
  }
  if (xs.length < 2) return 0;
  xs.sort((a, b) => a - b);

  let totalArea = 0;
  for (let i = 0; i < xs.length - 1; i += 1) {
    const xStart = xs[i];
    const xEnd = xs[i + 1];
    if (xStart === undefined || xEnd === undefined) continue;
    const dx = xEnd - xStart;
    if (dx <= 1e-9) continue;

    const yIntervals: Array<[number, number]> = [];
    for (const r of rects) {
      if (r.x1 <= xStart && r.x2 >= xEnd && r.y2 > r.y1) {
        yIntervals.push([r.y1, r.y2]);
      }
    }
    if (yIntervals.length === 0) continue;

    yIntervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let coveredY = 0;
    let curStart = yIntervals[0]?.[0] ?? 0;
    let curEnd = yIntervals[0]?.[1] ?? 0;
    for (let k = 1; k < yIntervals.length; k += 1) {
      const iv = yIntervals[k];
      if (!iv) continue;
      if (iv[0] <= curEnd) {
        if (iv[1] > curEnd) curEnd = iv[1];
      } else {
        coveredY += curEnd - curStart;
        curStart = iv[0];
        curEnd = iv[1];
      }
    }
    coveredY += curEnd - curStart;
    totalArea += dx * coveredY;
  }
  return totalArea;
}

function isPointInsideSurface(
  x: number,
  y: number,
  surface: PerspectiveSurface,
): boolean {
  return isPointInPolygon(x, y, getSurfaceBoundaryPolygon(surface));
}

function computeFootprintRadiiFromRect(
  rect: SceneRect,
  heightClass: SpatialItemInput["heightClass"],
): { rx: number; ry: number } {
  const yFactor =
    heightClass === "tall" ? 0.42 : heightClass === "medium" ? 0.56 : 0.62;
  return {
    rx: 0.5 * rect.width * 0.88,
    ry: 0.5 * rect.height * yFactor,
  };
}

function visualMaxDimension16x9(rect: SceneRect): number {
  return Math.max(rect.width * 16, rect.height * 9);
}

/**
 * Deterministic multi-dimensional QA gate for 2.5D live scenes.
 */
export function evaluateSceneQuality(
  placed: readonly PlacedSceneItem[],
  items: readonly SceneQualityItemInput[],
  zones: Readonly<Record<string, PerspectiveSurface>>,
  defaultZone: string,
  thresholds: Partial<SceneQualityThresholds> = {},
): SceneQualityReport {
  const cfg: SceneQualityThresholds = {
    ...DEFAULT_SCENE_QUALITY_THRESHOLDS,
    ...thresholds,
  };
  const violations: SceneQualityViolation[] = [];
  const itemById = new Map<string, SceneQualityItemInput>();
  const itemBySlug = new Map<string, SceneQualityItemInput>();
  for (const it of items) {
    itemById.set(it.id, it);
    itemBySlug.set(it.slug, it);
  }

  const fallbackSurface = zones[defaultZone] ?? Object.values(zones)[0];
  if (!fallbackSurface) {
    return {
      pass: placed.length === 0,
      violations: [],
      summary: {
        OCCLUDED_ITEM: 0,
        SEVERE_OVERLAP: 0,
        SCALE_INVERSION: 0,
        OUT_OF_ZONE: 0,
        VIEWPORT_CLIP: 0,
        SPARSE_SCATTER: 0,
        LAYER_ORDER_VIOLATION: 0,
        EXACT_CENTER_STACK: 0,
      },
    };
  }

  interface EvaluatedEntry {
    placed: PlacedSceneItem;
    item: SceneQualityItemInput;
    zone: string;
    surface: PerspectiveSurface;
    rect: SceneRect;
    core: SceneRect;
  }

  const evaluated: EvaluatedEntry[] = [];
  for (const p of placed) {
    const baseId = p.id.includes("#p")
      ? p.id.slice(0, p.id.lastIndexOf("#p"))
      : p.id;
    const item =
      itemById.get(p.id) ?? itemById.get(baseId) ?? itemBySlug.get(p.slug);
    if (!item) continue;
    const zoneCandidate = p.zone ?? item.zone ?? defaultZone;
    const zone = zones[zoneCandidate] ? zoneCandidate : defaultZone;
    const surface = zones[zone] ?? fallbackSurface;
    const rect = computeSceneRect(p, item, surface);
    evaluated.push({
      placed: p,
      item,
      zone,
      surface,
      rect,
      core: insetRect(rect),
    });
  }

  for (const entry of evaluated) {
    if (!isPointInsideSurface(entry.placed.x, entry.placed.y, entry.surface)) {
      violations.push({
        code: "OUT_OF_ZONE",
        itemSlug: entry.item.slug,
        zone: entry.zone,
        measured: 0,
        threshold: 1,
        message: `${entry.item.slug} anchored at (${entry.placed.x.toFixed(3)}, ${entry.placed.y.toFixed(3)}) outside ${entry.zone}`,
      });
    }

    const r = entry.rect;
    const band = entry.placed.layerBand ?? entry.item.layerBand;
    if (entry.surface.layoutMode === "layered_stack" && band !== "sauce") {
      const poly = getSurfaceBoundaryPolygon(entry.surface);
      const corners = computeVisualBoxCorners(
        entry.placed.x,
        entry.placed.y,
        r.width,
        r.height,
        entry.item.baselineY ?? 0.93,
        entry.placed.rotationDeg ?? 0,
        0.08,
      );
      const spilled = corners.find((c) => !isPointInPolygon(c.x, c.y, poly));
      if (spilled) {
        violations.push({
          code: "OUT_OF_ZONE",
          itemSlug: entry.item.slug,
          zone: entry.zone,
          measured: Number(spilled.x.toFixed(4)),
          threshold: Number(spilled.y.toFixed(4)),
          message: `${entry.item.slug} visual corner (${spilled.x.toFixed(3)}, ${spilled.y.toFixed(3)}) spills outside ${entry.zone} boundaryPolygon`,
        });
      }
    }
    if (
      entry.surface.layoutMode !== "layered_stack" &&
      shouldContainFootprint(entry.surface)
    ) {
      const poly = getSurfaceBoundaryPolygon(entry.surface);
      const halfBaseW = computeFootprintHalfWidth(
        r.width,
        entry.item.footprintW,
      );
      const leftInside = isPointInPolygon(
        entry.placed.x - halfBaseW,
        entry.placed.y,
        poly,
      );
      const rightInside = isPointInPolygon(
        entry.placed.x + halfBaseW,
        entry.placed.y,
        poly,
      );
      if (!leftInside || !rightInside) {
        const spilledX = !leftInside
          ? entry.placed.x - halfBaseW
          : entry.placed.x + halfBaseW;
        violations.push({
          code: "OUT_OF_ZONE",
          itemSlug: entry.item.slug,
          zone: entry.zone,
          measured: Number(spilledX.toFixed(4)),
          threshold: Number(entry.placed.y.toFixed(4)),
          message: `${entry.item.slug} base footprint (${spilledX.toFixed(3)}, ${entry.placed.y.toFixed(3)}) spills outside ${entry.zone} boundaryPolygon`,
        });
      }
    }
    if (r.x1 < 0.01 || r.x2 > 0.99 || r.y1 < 0.025 || r.y2 > 0.985) {
      const worstMargin = Math.min(
        r.x1 - 0.01,
        0.99 - r.x2,
        r.y1 - 0.025,
        0.985 - r.y2,
      );
      violations.push({
        code: "VIEWPORT_CLIP",
        itemSlug: entry.item.slug,
        zone: entry.zone,
        measured: Number(worstMargin.toFixed(4)),
        threshold: 0,
        message: `${entry.item.slug} rect [${r.x1.toFixed(3)}..${r.x2.toFixed(3)}, ${r.y1.toFixed(3)}..${r.y2.toFixed(3)}] clips safe viewport`,
      });
    }
  }

  const scatterEntries = evaluated.filter(
    (entry) => entry.surface.layoutMode !== "layered_stack",
  );

  // Occlusion (all front-z items combined per target item in scatter zones)
  for (let i = 0; i < scatterEntries.length; i += 1) {
    const a = scatterEntries[i];
    if (!a || a.core.area <= 1e-8) continue;

    const occluders: SceneRect[] = [];
    for (let j = 0; j < scatterEntries.length; j += 1) {
      if (i === j) continue;
      const b = scatterEntries[j];
      if (!b) continue;
      const bIsInFront =
        b.placed.zIndex > a.placed.zIndex ||
        (b.placed.zIndex === a.placed.zIndex && b.placed.y > a.placed.y);
      if (!bIsInFront) continue;
      const inter = intersectRect(a.core, b.core);
      if (inter) occluders.push(inter);
    }

    const occludedArea = computeUnionArea(occluders);
    const visibleRatio = Math.max(0, 1 - occludedArea / a.core.area);
    if (visibleRatio < cfg.minVisibleRatio) {
      violations.push({
        code: "OCCLUDED_ITEM",
        itemSlug: a.item.slug,
        zone: a.zone,
        measured: Number(visibleRatio.toFixed(3)),
        threshold: cfg.minVisibleRatio,
        message: `${a.item.slug} visibleRatio=${visibleRatio.toFixed(3)} < ${cfg.minVisibleRatio}`,
      });
    }
  }

  // Pairwise overlap & same-zone real-world scale consistency (scatter zones)
  for (let i = 0; i < scatterEntries.length; i += 1) {
    const a = scatterEntries[i];
    if (!a) continue;
    for (let j = i + 1; j < scatterEntries.length; j += 1) {
      const b = scatterEntries[j];
      if (!b) continue;

      const minArea = Math.min(a.core.area, b.core.area);
      if (minArea > 1e-8) {
        const inter = intersectRect(a.core, b.core);
        if (inter) {
          const overlapRatio = inter.area / minArea;
          if (overlapRatio > cfg.maxPairOverlapRatio) {
            violations.push({
              code: "SEVERE_OVERLAP",
              itemSlug: a.item.slug,
              otherSlug: b.item.slug,
              zone: a.zone,
              measured: Number(overlapRatio.toFixed(3)),
              threshold: cfg.maxPairOverlapRatio,
              message: `${a.item.slug} vs ${b.item.slug} overlapRatio=${overlapRatio.toFixed(3)} > ${cfg.maxPairOverlapRatio}`,
            });
          }
        }
      }

      if (
        a.zone === b.zone &&
        a.item.realSizeCm !== undefined &&
        b.item.realSizeCm !== undefined &&
        a.item.realSizeCm > 0 &&
        b.item.realSizeCm > 0
      ) {
        const [larger, smaller] =
          a.item.realSizeCm >= b.item.realSizeCm ? [a, b] : [b, a];
        const lCm = larger.item.realSizeCm ?? 0;
        const sCm = smaller.item.realSizeCm ?? 1;
        if (lCm >= sCm * cfg.scaleGapTrigger) {
          const lDim = visualMaxDimension16x9(larger.rect);
          const sDim = Math.max(1e-6, visualMaxDimension16x9(smaller.rect));
          const dominanceRatio = lDim / sDim;
          if (dominanceRatio < cfg.minScaleDominanceRatio) {
            violations.push({
              code: "SCALE_INVERSION",
              itemSlug: larger.item.slug,
              otherSlug: smaller.item.slug,
              zone: larger.zone,
              measured: Number(dominanceRatio.toFixed(3)),
              threshold: cfg.minScaleDominanceRatio,
              message: `${larger.item.slug} (${lCm}cm) rendered smaller than ${smaller.item.slug} (${sCm}cm), visualRatio=${dominanceRatio.toFixed(3)} < ${cfg.minScaleDominanceRatio}`,
            });
          }
        }
      }
    }
  }

  // Per-zone cohesion check (scatter zones) & band/center checks (layered_stack zones)
  const byZone = new Map<string, EvaluatedEntry[]>();
  for (const e of evaluated) {
    const arr = byZone.get(e.zone);
    if (arr) {
      arr.push(e);
    } else {
      byZone.set(e.zone, [e]);
    }
  }
  for (const [zone, zoneEntries] of byZone.entries()) {
    if (zoneEntries.length < 2) continue;
    const isLayered = zoneEntries[0]?.surface.layoutMode === "layered_stack";
    if (isLayered) {
      for (let i = 0; i < zoneEntries.length; i += 1) {
        const a = zoneEntries[i];
        if (!a) continue;
        const bandA: LayerBand =
          a.placed.layerBand ?? a.item.layerBand ?? "topping";
        const prioA = LAYER_BAND_PRIORITY[bandA];

        for (let j = i + 1; j < zoneEntries.length; j += 1) {
          const b = zoneEntries[j];
          if (!b) continue;
          const bandB: LayerBand =
            b.placed.layerBand ?? b.item.layerBand ?? "topping";
          const prioB = LAYER_BAND_PRIORITY[bandB];

          if (prioA < prioB && a.placed.zIndex >= b.placed.zIndex) {
            violations.push({
              code: "LAYER_ORDER_VIOLATION",
              itemSlug: a.item.slug,
              otherSlug: b.item.slug,
              zone,
              measured: a.placed.zIndex,
              threshold: b.placed.zIndex,
              message: `${a.item.slug} (${bandA}, z=${a.placed.zIndex}) must render below ${b.item.slug} (${bandB}, z=${b.placed.zIndex}) in ${zone}`,
            });
          } else if (prioB < prioA && b.placed.zIndex >= a.placed.zIndex) {
            violations.push({
              code: "LAYER_ORDER_VIOLATION",
              itemSlug: b.item.slug,
              otherSlug: a.item.slug,
              zone,
              measured: b.placed.zIndex,
              threshold: a.placed.zIndex,
              message: `${b.item.slug} (${bandB}, z=${b.placed.zIndex}) must render below ${a.item.slug} (${bandA}, z=${a.placed.zIndex}) in ${zone}`,
            });
          }

          if (bandA === bandB && bandA !== "sauce") {
            const cxA = (a.rect.x1 + a.rect.x2) * 0.5;
            const cyA = (a.rect.y1 + a.rect.y2) * 0.5;
            const cxB = (b.rect.x1 + b.rect.x2) * 0.5;
            const cyB = (b.rect.y1 + b.rect.y2) * 0.5;
            const dist16x9 = Math.hypot((cxB - cxA) * 16, (cyB - cyA) * 9);
            const refDim = Math.max(
              1e-4,
              Math.min(
                visualMaxDimension16x9(a.rect),
                visualMaxDimension16x9(b.rect),
              ),
            );
            const ratio = dist16x9 / refDim;
            if (ratio < cfg.minSameBandCenterDistRatio) {
              violations.push({
                code: "EXACT_CENTER_STACK",
                itemSlug: a.item.slug,
                otherSlug: b.item.slug,
                zone,
                measured: Number(ratio.toFixed(3)),
                threshold: cfg.minSameBandCenterDistRatio,
                message: `${a.item.slug} and ${b.item.slug} centerDistRatio=${ratio.toFixed(3)} < ${cfg.minSameBandCenterDistRatio} in band ${bandA}`,
              });
            }
          }
        }
      }
      continue;
    }

    for (let i = 0; i < zoneEntries.length; i += 1) {
      const a = zoneEntries[i];
      if (!a) continue;
      const rA = computeFootprintRadiiFromRect(a.rect, a.item.heightClass);
      let nearest = Number.POSITIVE_INFINITY;
      for (let j = 0; j < zoneEntries.length; j += 1) {
        if (i === j) continue;
        const b = zoneEntries[j];
        if (!b) continue;
        const rB = computeFootprintRadiiFromRect(b.rect, b.item.heightClass);
        const minRx = rA.rx + rB.rx + 0.018;
        const minRy = rA.ry + rB.ry + 0.016;
        const dist = Math.hypot(
          (b.placed.x - a.placed.x) / minRx,
          (b.placed.y - a.placed.y) / minRy,
        );
        if (dist < nearest) nearest = dist;
      }
      if (nearest > cfg.maxNearestNormDist) {
        violations.push({
          code: "SPARSE_SCATTER",
          itemSlug: a.item.slug,
          zone,
          measured: Number(nearest.toFixed(3)),
          threshold: cfg.maxNearestNormDist,
          message: `${a.item.slug} nearestNormDist=${nearest.toFixed(3)} > ${cfg.maxNearestNormDist} in ${zone}`,
        });
      }
    }
  }

  const summary: Record<SceneQualityViolationCode, number> = {
    OCCLUDED_ITEM: 0,
    SEVERE_OVERLAP: 0,
    SCALE_INVERSION: 0,
    OUT_OF_ZONE: 0,
    VIEWPORT_CLIP: 0,
    SPARSE_SCATTER: 0,
    LAYER_ORDER_VIOLATION: 0,
    EXACT_CENTER_STACK: 0,
  };
  for (const v of violations) {
    summary[v.code] += 1;
  }

  return {
    pass: violations.length === 0,
    violations,
    summary,
  };
}
