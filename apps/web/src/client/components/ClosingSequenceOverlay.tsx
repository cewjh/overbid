import type { AutoClaimReason } from "@overbid/game-core";
import { ArrowRight, Gavel, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { soundManager } from "../audio/soundManager.js";
import {
  type ClosingSequenceState,
  useGameStore,
} from "../store/useGameStore.js";

const ASSETS_BASE = "https://pub-9233b28557604308ab9a5e08eceb3d25.r2.dev";

interface ClosingSequenceOverlayProps {
  sequence: ClosingSequenceState;
  onComplete: () => void;
}

function getReasonText(
  reason: AutoClaimReason,
  locale: "tr" | "en",
): { badge: string; headline: string } {
  if (reason === "others_slots_full") {
    return locale === "tr"
      ? {
          badge: "SON ÇEKİÇ · HIZLI DAĞITIM",
          headline: "Diğer oyuncuların slotları doldu",
        }
      : {
          badge: "FINAL GAVEL · AUTO-CLAIM",
          headline: "Other players filled all their slots",
        };
  }
  if (reason === "others_out_of_cash") {
    return locale === "tr"
      ? {
          badge: "SON ÇEKİÇ · HIZLI DAĞITIM",
          headline: "Diğer oyuncuların bütçesi tükendi",
        }
      : {
          badge: "FINAL GAVEL · AUTO-CLAIM",
          headline: "Other players ran out of budget",
        };
  }
  return locale === "tr"
    ? {
        badge: "SON ÇEKİÇ · HIZLI DAĞITIM",
        headline: "Masada tek aktif alıcı kaldı",
      }
    : {
        badge: "FINAL GAVEL · AUTO-CLAIM",
        headline: "Only one eligible bidder remains",
      };
}

export function ClosingSequenceOverlay({
  sequence,
  onComplete,
}: ClosingSequenceOverlayProps) {
  const locale = useGameStore((s) => s.locale);
  const reducedMotion = useReducedMotion();

  const [revealedCount, setRevealedCount] = useState(() =>
    sequence.kind === "auto_claims" && reducedMotion
      ? sequence.claims.length
      : 0,
  );
  const [closingBeat, setClosingBeat] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onComplete();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onComplete]);

  useEffect(() => {
    const timers: number[] = [];

    if (sequence.kind === "auction_complete") {
      timers.push(window.setTimeout(onComplete, reducedMotion ? 500 : 900));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    if (reducedMotion || sequence.claims.length === 0) {
      setRevealedCount(sequence.claims.length);
      timers.push(window.setTimeout(onComplete, 1600));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    setRevealedCount(0);
    setClosingBeat(false);

    const introMs = 650;
    const perStepMs = Math.min(
      620,
      Math.floor(2300 / Math.max(1, sequence.claims.length)),
    );
    const tailMs = 450;

    sequence.claims.forEach((_, idx) => {
      timers.push(
        window.setTimeout(
          () => {
            setRevealedCount(idx + 1);
            soundManager.playAutoClaimTick(idx);
          },
          introMs + idx * perStepMs,
        ),
      );
    });

    const itemsDoneAt = introMs + sequence.claims.length * perStepMs;
    timers.push(window.setTimeout(() => setClosingBeat(true), itemsDoneAt));
    timers.push(window.setTimeout(onComplete, itemsDoneAt + tailMs));

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [sequence, reducedMotion, onComplete]);

  if (sequence.kind === "auction_complete") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <section
          role="status"
          aria-live="polite"
          className="rounded-[16px] border border-brass/50 bg-surface p-7 sm:p-9 text-center space-y-4 shadow-sm"
        >
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/40 bg-brass/12 text-brass">
            <Gavel className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {locale === "tr" ? "Müzayede Tamamlandı" : "Auction Complete"}
          </h2>
          <p className="text-sm text-muted">
            {locale === "tr"
              ? "Tüm lotlar kapandı. AI Jüri koleksiyonları değerlendiriyor..."
              : "All lots closed. The AI Roast Judge is reviewing collections..."}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-hairline bg-subtle px-3.5 py-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors cursor-pointer"
            >
              <span>{locale === "tr" ? "Atla" : "Skip"}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    );
  }

  const { badge, headline } = getReasonText(sequence.reason, locale);
  const claims = sequence.claims;
  const activeIndex = revealedCount > 0 ? revealedCount - 1 : -1;
  const activeClaim = activeIndex >= 0 ? claims[activeIndex] : undefined;
  const revealedClaims = claims.slice(0, revealedCount);
  const spentSoFar = revealedClaims.reduce((sum, c) => sum + c.price, 0);
  const currentCash = Math.max(0, sequence.startingCash - spentSoFar);
  const currentSlots = Math.min(
    sequence.maxSlots,
    sequence.startingSlotsUsed + revealedCount,
  );
  const unitPrice = claims[0]?.price ?? 1;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
      <section
        role="status"
        aria-live="polite"
        className="rounded-[16px] border border-brass/50 bg-surface p-5 sm:p-7 space-y-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brass/35 bg-brass/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{badge}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
              {headline}
            </h2>
            <p className="text-sm text-muted">
              {locale === "tr" ? (
                <>
                  Kalan{" "}
                  <strong className="font-semibold text-ink">
                    {claims.length} eşya
                  </strong>{" "}
                  taban fiyattan (${unitPrice}){" "}
                  <strong className="font-semibold text-ink">
                    {sequence.winnerNickname}
                  </strong>{" "}
                  koleksiyonuna dağıtılıyor.
                </>
              ) : (
                <>
                  Awarding the remaining{" "}
                  <strong className="font-semibold text-ink">
                    {claims.length} item{claims.length > 1 ? "s" : ""}
                  </strong>{" "}
                  at base price (${unitPrice}) to{" "}
                  <strong className="font-semibold text-ink">
                    {sequence.winnerNickname}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onComplete}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border border-hairline bg-subtle px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-canvas transition-colors cursor-pointer shrink-0"
          >
            <span>{locale === "tr" ? "Atla" : "Skip"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-hairline bg-canvas px-4 py-3 text-xs">
          <div className="font-semibold text-ink truncate">
            {sequence.winnerNickname}
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-positive font-bold">${currentCash}</span>
            <span className="text-muted">
              {locale === "tr" ? "Slot:" : "Slots:"}{" "}
              <strong className="text-ink">
                {currentSlots}/{sequence.maxSlots}
              </strong>
            </span>
          </div>
        </div>

        {!reducedMotion ? (
          <div className="min-h-[210px] rounded-[12px] border border-hairline bg-niche p-4 sm:p-5 flex items-center justify-center">
            <AnimatePresence mode="wait">
              {activeClaim ? (
                <motion.div
                  key={`${activeClaim.item.id}-${activeClaim.roundIndex}`}
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -6 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col items-center text-center gap-2.5"
                >
                  <img
                    src={`${ASSETS_BASE}/${activeClaim.item.r2Key}`}
                    alt={activeClaim.item.name[locale]}
                    className="h-28 sm:h-32 w-auto object-contain niche-cutout"
                  />
                  <div className="space-y-0.5">
                    <div className="font-display text-lg font-bold text-ink">
                      {activeClaim.item.name[locale]}
                    </div>
                    <div className="font-mono text-xs font-bold text-positive tabular-nums">
                      +${activeClaim.price} · {locale === "tr" ? "Lot" : "Lot"}{" "}
                      #{activeClaim.roundIndex + 1}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="intro-beat"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center space-y-2"
                >
                  <Gavel
                    className="mx-auto h-8 w-8 text-brass"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-muted">
                    {locale === "tr"
                      ? "Son çekiç vuruyor..."
                      : "Final gavel incoming..."}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ) : (
          <div
            className="grid gap-2.5"
            style={{
              gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, claims.length))}, minmax(0, 1fr))`,
            }}
          >
            {claims.map((claim) => (
              <div
                key={`${claim.item.id}-${claim.roundIndex}`}
                className="rounded-[10px] border border-hairline bg-niche p-3 text-center space-y-1.5"
              >
                <img
                  src={`${ASSETS_BASE}/${claim.item.r2Key}`}
                  alt={claim.item.name[locale]}
                  className="mx-auto h-16 w-auto object-contain niche-cutout"
                />
                <div className="text-xs font-semibold text-ink line-clamp-1">
                  {claim.item.name[locale]}
                </div>
                <div className="font-mono text-[11px] font-bold text-positive tabular-nums">
                  ${claim.price}
                </div>
              </div>
            ))}
          </div>
        )}

        {!reducedMotion && revealedClaims.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {revealedClaims.map((claim) => (
              <div
                key={`chip-${claim.item.id}-${claim.roundIndex}`}
                className="inline-flex items-center gap-2 rounded-[8px] border border-hairline bg-canvas px-2.5 py-1.5 text-xs"
              >
                <img
                  src={`${ASSETS_BASE}/${claim.item.r2Key}`}
                  alt=""
                  aria-hidden="true"
                  className="h-6 w-6 object-contain niche-cutout"
                />
                <span className="font-medium text-ink max-w-[130px] truncate">
                  {claim.item.name[locale]}
                </span>
                <span className="font-mono font-bold text-positive tabular-nums">
                  ${claim.price}
                </span>
              </div>
            ))}
          </div>
        )}

        {closingBeat && (
          <div className="text-center text-xs font-semibold text-brass">
            {locale === "tr"
              ? "Tüm eşyalar dağıtıldı — AI Jüri sahneye çıkıyor..."
              : "All items awarded — AI Roast Judge is taking the stage..."}
          </div>
        )}
      </section>
    </div>
  );
}
