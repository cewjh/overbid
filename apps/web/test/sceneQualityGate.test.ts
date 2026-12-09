import {
  evaluateSceneQuality,
  type SceneQualityViolation,
} from "@overbid/game-core";
import { describe, expect, it } from "vitest";
import { listLiveScene25DConfigs } from "../src/client/scene25d/registry.js";
import { computeConfigPlacements } from "../src/client/scene25d/renderer.js";

function buildEntries(slugs: readonly string[]) {
  return slugs.map((slug, idx) => ({
    id: `${slug}-${idx}`,
    slug,
  }));
}

describe("Registered 2.5D Live Scenes — Multi-Theme Quality Gate", () => {
  const configs = listLiveScene25DConfigs();

  it("has valid realSizeCm, aspectRatio, baselineY, and zone metadata across all themes", () => {
    expect(configs.length).toBeGreaterThanOrEqual(2);
    for (const config of configs) {
      const validZones = config.zones
        ? Object.keys(config.zones)
        : [config.defaultZone ?? "default"];
      const fallbackZone = config.defaultZone ?? validZones[0] ?? "default";

      for (const meta of Object.values(config.items)) {
        expect(meta.realSizeCm).toBeDefined();
        expect(meta.realSizeCm ?? 0).toBeGreaterThan(0);
        expect(meta.aspectRatio).toBeGreaterThan(0.25);
        expect(meta.baselineY).toBeGreaterThanOrEqual(0.8);
        expect(meta.baselineY).toBeLessThanOrEqual(0.99);
        const zone = meta.zone ?? fallbackZone;
        expect(validZones).toContain(zone);
      }
    }
  });

  it("keeps 250 randomized 1..6 combinations per theme free of occlusion, scale inversion, and boundary escapes", () => {
    const TRIALS_PER_THEME = 250;
    const perThemeFailures: Array<{ slug: string; failedTrials: number }> = [];

    for (const config of configs) {
      const itemList = Object.values(config.items);
      const zones = config.zones ?? { default: config.surface };
      const defaultZone = config.defaultZone ?? "default";

      const counts: Record<string, number> = {
        OCCLUDED_ITEM: 0,
        SEVERE_OVERLAP: 0,
        SCALE_INVERSION: 0,
        OUT_OF_ZONE: 0,
        VIEWPORT_CLIP: 0,
        SPARSE_SCATTER: 0,
        LAYER_ORDER_VIOLATION: 0,
        EXACT_CENTER_STACK: 0,
      };
      const samples: SceneQualityViolation[] = [];
      let failedTrials = 0;

      for (let trial = 0; trial < TRIALS_PER_THEME; trial += 1) {
        const count = (trial % 6) + 1;
        const chosen: string[] = [];
        for (let k = 0; k < count; k += 1) {
          const idx = (trial * 5 + k * 3) % itemList.length;
          const picked = itemList[idx];
          if (picked) chosen.push(picked.slug);
        }

        const entries = buildEntries(chosen);
        const placed = computeConfigPlacements(
          entries,
          config,
          `${config.themeSlug}-gate-${trial}`,
        );
        const qualityInputs = entries.flatMap((entry) => {
          const meta = config.items[entry.slug];
          if (!meta) return [];
          return [
            {
              id: entry.id,
              slug: meta.slug,
              zone: meta.zone,
              heightClass: meta.heightClass,
              physicalScale: meta.physicalScale,
              realSizeCm: meta.realSizeCm,
              footprintW: meta.footprintWidthRatio,
              aspectRatio: meta.aspectRatio,
              baselineY: meta.baselineY,
              synergyTags: meta.synergyTags,
              layerBand: meta.layerBand,
              scatterCount: meta.scatterCount,
              maxRotationDeg: meta.maxRotationDeg,
              allowFlipX: meta.allowFlipX,
            },
          ];
        });

        const report = evaluateSceneQuality(
          placed,
          qualityInputs,
          zones,
          defaultZone,
        );

        if (!report.pass) {
          failedTrials += 1;
          for (const v of report.violations) {
            counts[v.code] = (counts[v.code] ?? 0) + 1;
            if (samples.length < 6) {
              samples.push(v);
            }
          }
        }
      }

      if (failedTrials > 0) {
        console.info(
          `[QualityGate:${config.themeSlug}] failedTrials=${failedTrials}/${TRIALS_PER_THEME}`,
          counts,
          samples.map((s) => s.message),
        );
      }

      perThemeFailures.push({ slug: config.themeSlug, failedTrials });
    }

    const totalFailedTrials = perThemeFailures.reduce(
      (sum, entry) => sum + entry.failedTrials,
      0,
    );
    expect(perThemeFailures).toEqual(
      perThemeFailures.map((entry) => ({ ...entry, failedTrials: 0 })),
    );
    expect(totalFailedTrials).toBe(0);
  });
});
