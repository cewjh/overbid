import type { AutoClaimReason } from "@overbid/game-core";
import { ArrowRight, CheckCircle2, Gavel, Sparkles } from "lucide-react";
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

type SequenceStage = "intro" | "tease" | "reveal" | "closing";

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
  const finalVerdict = useGameStore((s) => s.finalVerdict);
  const reducedMotion = useReducedMotion();

  const [stage, setStage] = useState<SequenceStage>("intro");
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [revealedCount, setRevealedCount] = useState(() =>
    sequence.kind === "auto_claims" && reducedMotion
      ? sequence.claims.length
      : 0,
  );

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
      timers.push(window.setTimeout(onComplete, reducedMotion ? 800 : 2000));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    if (reducedMotion || sequence.claims.length === 0) {
      setStage("reveal");
      setRevealedCount(sequence.claims.length);
      timers.push(window.setTimeout(onComplete, 2600));
      return () => {
        for (const id of timers) window.clearTimeout(id);
      };
    }

    setStage("intro");
    setActiveIndex(-1);
    setRevealedCount(0);

    const introMs = 1850;
    const teaseMs = 380;
    const revealMs = 1120;
    const stepTotalMs = teaseMs + revealMs;
    const lastItemBonusMs = 350;
    const tailMs = 1500;

    sequence.claims.forEach((_, idx) => {
      const teaseAt = introMs + idx * stepTotalMs;
      const revealAt = teaseAt + teaseMs;
      const isLast = idx === sequence.claims.length - 1;

      timers.push(
        window.setTimeout(() => {
          setActiveIndex(idx);
          setStage("tease");
          soundManager.playLotTease();
        }, teaseAt),
      );

      timers.push(
        window.setTimeout(() => {
          setStage("reveal");
          setRevealedCount(idx + 1);
          soundManager.playAutoClaimTick(idx, isLast);
        }, revealAt),
      );
    });

    const closingAt =
      introMs + sequence.claims.length * stepTotalMs + lastItemBonusMs;
    timers.push(window.setTimeout(() => setStage("closing"), closingAt));
    timers.push(window.setTimeout(onComplete, closingAt + tailMs));

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [sequence, reducedMotion, onComplete]);

  const verdictReady = Boolean(finalVerdict);
  const actionButton = (
    <button
      type="button"
      onClick={onComplete}
      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[8px] border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
        verdictReady
          ? "border-accent bg-accent text-accent-fg shadow-xs hover:opacity-92"
          : "border-hairline bg-subtle text-ink hover:bg-canvas"
      }`}
    >
      {verdictReady && (
        <span
          className="h-2 w-2 rounded-full bg-current animate-pulse"
          aria-hidden="true"
        />
      )}
      <span>
        {verdictReady
          ? locale === "tr"
            ? "Sonuçlar Hazır"
            : "Verdict Ready"
          : locale === "tr"
            ? "Atla"
            : "Skip"}
      </span>
      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </button>
  );

  if (sequence.kind === "auction_complete") {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <section
          role="status"
          aria-live="polite"
          className="rounded-[16px] border border-brass/50 bg-surface p-7 sm:p-9 text-center space-y-4 shadow-sm"
        >
          <motion.div
            initial={reducedMotion ? false : { rotate: -22, scale: 0.9 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 280, damping: 18 }}
            className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/40 bg-brass/12 text-brass"
          >
            <Gavel className="h-5 w-5" aria-hidden="true" />
          </motion.div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {locale === "tr" ? "Müzayede Tamamlandı" : "Auction Complete"}
          </h2>
          <p className="text-sm text-muted">
            {locale === "tr"
              ? "Tüm lotlar kapandı. AI Jüri koleksiyonları değerlendiriyor..."
              : "All lots closed. The AI Roast Judge is reviewing collections..."}
          </p>
          <div className="pt-1">{actionButton}</div>
        </section>
      </div>
    );
  }

  const { badge, headline } = getReasonText(sequence.reason, locale);
  const claims = sequence.claims;
  const activeClaim = activeIndex >= 0 ? claims[activeIndex] : undefined;
  const revealedClaims = claims.slice(0, revealedCount);
  const spentSoFar = revealedClaims.reduce((sum, c) => sum + c.price, 0);
  const currentCash = Math.max(0, sequence.startingCash - spentSoFar);
  const currentSlots = Math.min(
    sequence.maxSlots,
    sequence.startingSlotsUsed + revealedCount,
  );
  const unitPrice = claims[0]?.price ?? 1;
  const isFinalItem = activeIndex === claims.length - 1;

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
                  koleksiyonuna açılıyor.
                </>
              ) : (
                <>
                  Unveiling the remaining{" "}
                  <strong className="font-semibold text-ink">
                    {claims.length} item{claims.length > 1 ? "s" : ""}
                  </strong>{" "}
                  at base price (${unitPrice}) for{" "}
                  <strong className="font-semibold text-ink">
                    {sequence.winnerNickname}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>

          {actionButton}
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
          <div className="min-h-[236px] rounded-[12px] border border-hairline bg-niche p-4 sm:p-6 flex items-center justify-center">
            <AnimatePresence mode="wait">
              {stage === "intro" && (
                <motion.div
                  key="stage-intro"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="text-center space-y-2.5"
                >
                  <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-brass/35 bg-brass/10 text-brass">
                    <Gavel className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="font-display text-xl font-bold text-ink">
                    {locale === "tr"
                      ? "Son Çekiç Vuruyor..."
                      : "Final Gavel Incoming..."}
                  </p>
                  <p className="font-mono text-xs text-muted tabular-nums">
                    {locale === "tr"
                      ? `${claims.length} lot sırayla açılacak`
                      : `${claims.length} lot${claims.length > 1 ? "s" : ""} queued`}
                  </p>
                </motion.div>
              )}

              {stage === "tease" && activeClaim && (
                <motion.div
                  key={`stage-tease-${activeClaim.roundIndex}`}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.03 }}
                  transition={{ duration: 0.16 }}
                  className="w-full max-w-xs rounded-[12px] border border-brass/40 bg-surface/85 px-6 py-8 text-center space-y-3 shadow-xs"
                >
                  <span className="inline-flex items-center rounded-full border border-brass/35 bg-brass/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-brass tabular-nums">
                    Lot #{activeClaim.roundIndex + 1}
                  </span>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-subtle text-brass">
                    <Sparkles
                      className="h-5 w-5 animate-pulse"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="text-xs font-medium text-muted">
                    {locale === "tr"
                      ? "Sıradaki lot açılıyor..."
                      : "Unveiling next lot..."}
                  </p>
                </motion.div>
              )}

              {stage === "reveal" && activeClaim && (
                <motion.div
                  key={`stage-reveal-${activeClaim.item.id}-${activeClaim.roundIndex}`}
                  initial={{ opacity: 0, scale: 0.88, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: -6 }}
                  transition={{ type: "spring", stiffness: 320, damping: 24 }}
                  className="flex flex-col items-center text-center gap-3"
                >
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      isFinalItem
                        ? "border-accent/50 bg-accent text-accent-fg"
                        : "border-brass/45 bg-brass/15 text-brass"
                    }`}
                  >
                    {locale === "tr" ? "ALINDI" : "CLAIMED"} · $
                    {activeClaim.price}
                  </span>
                  <img
                    src={`${ASSETS_BASE}/${activeClaim.item.r2Key}`}
                    alt={activeClaim.item.name[locale]}
                    className="h-28 sm:h-32 w-auto object-contain niche-cutout"
                  />
                  <div className="space-y-0.5">
                    <div className="font-display text-lg sm:text-xl font-bold text-ink">
                      {activeClaim.item.name[locale]}
                    </div>
                    <div className="font-mono text-xs text-muted tabular-nums">
                      Lot #{activeClaim.roundIndex + 1} · {revealedCount}/
                      {claims.length}
                    </div>
                  </div>
                </motion.div>
              )}

              {stage === "closing" && (
                <motion.div
                  key="stage-closing"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="text-center space-y-2.5"
                >
                  <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-positive/35 bg-positive/12 text-positive">
                    <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="font-display text-xl font-bold text-ink">
                    {locale === "tr"
                      ? "Koleksiyonlar Tamamlandı"
                      : "Collections Complete"}
                  </p>
                  <p className="text-xs font-medium text-muted">
                    {locale === "tr"
                      ? "Tüm eşyalar dağıtıldı — AI Jüri sahneye çıkıyor..."
                      : "All items awarded — AI Roast Judge is taking the stage..."}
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
      </section>
    </div>
  );
}
