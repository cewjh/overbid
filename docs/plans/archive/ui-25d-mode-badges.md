# Work Package 0 — Minimal 2.5D Experimental Mode Badges & Unified Theme Selector

- **Status:** Active — Ready for Execution
- **Milestone Target:** Extract a shared `ThemeSelectorGrid` + `FALLBACK_THEMES` module for `HomePage` and `LobbyPage`, and add a minimal icon-only `2.5D` + `FlaskConical` corner pill badge with hover/focus tooltip for Live 2.5D themes.
- **Depends On:** None (reads existing `hasLiveScene25D` from [`apps/web/src/client/scene25d/registry.ts`](../../../apps/web/src/client/scene25d/registry.ts)).

> **Fresh-Session Required Reading Order:**
> 1. [`AGENTS.md`](../../../AGENTS.md)
> 2. [`docs/NOW.md`](../../NOW.md)
> 3. [`docs/INVARIANTS.md`](../../INVARIANTS.md)
> 4. [`docs/plans/active/48-item-expansion-master.md`](./48-item-expansion-master.md)
> 5. This sub-plan (`docs/plans/active/ui-25d-mode-badges.md`)

---

## 1. Locked UX & Visual Specification

### 1.1 Minimal Corner Pill Badge (Icon-Only + `2.5D`)
- **Detection:** Automatically derived on the client from `hasLiveScene25D(theme.slug)` (`apps/web/src/client/scene25d/registry.ts`). Zero D1 schema or `/api/themes` protocol changes required.
- **Position:** Top-left corner inside the card's `aspect-video` thumbnail container (`absolute top-1.5 left-1.5 z-10`).
- **Styling (Gallery Light & Salon Dark compatible):**
  - Single compact frosted dark pill so it reads crisply on bright breakfast, green lakeside, and warm cigkofte thumbnails in both `gallery` and `salon` UI themes:
    - `inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/72 px-1.5 py-0.5 text-[10px] font-mono font-semibold leading-none tracking-tight text-white backdrop-blur-sm`
- **Content (NO extra words such as "Beta" or "Deneysel" on the card):**
  - `<Layers className="h-3 w-3 text-white/90" aria-hidden="true" />`
  - `<span>2.5D</span>`
  - `<FlaskConical className="h-3 w-3 text-[#f5c469]" aria-hidden="true" />`
- **Same compact treatment on both `HomePage` (`grid-cols-2 sm:grid-cols-3`) and `LobbyPage` (`grid-cols-2 sm:grid-cols-3` narrow sidebar) cards.**

### 1.2 Hover & Keyboard Focus Tooltip
- **Localized Tooltip Copy:**
  - `tr`: `"Canlı 2.5D Sahne · Deneysel"`
  - `en`: `"Live 2.5D Scene · Experimental"`
- **Implementation:**
  - Provide native `title={tooltipText}` AND `aria-label` / accessible hover+focus popover (`group-hover/badge:opacity-100 group-focus-visible/badge:opacity-100`).
  - **Clipping Prevention:** Both `HomePage.tsx` and `LobbyPage.tsx` currently put `overflow-hidden` on the outer `<button>` card, which would clip a popover tooltip. Move `overflow-hidden` onto the inner image/aspect-video clip wrapper (`rounded-t-[11px]` / `rounded-t-[9px]`) OR anchor the tooltip inside the card below the badge (`top-full left-0 mt-1 max-w-[164px]`) so tooltips are never clipped by `overflow-hidden` or sibling cards.
  - Note: Keep the badge wrapper non-nested `<button>` inside `<button>` (HTML forbids interactive `<button>` nested inside `<button>`). Use `<span tabIndex={0} role="img" aria-label={tooltipText} title={tooltipText} className="group/badge relative ...">` inside the theme card `<button>`, or place the badge as a sibling overlay inside a `relative` card container where the card `<button>` remains valid HTML.

### 1.3 Optional Single-Line Selected 2.5D Info Hint
- Directly below the theme selector grid, when `hasLiveScene25D(selectedThemeSlug)` is `true`, render a subtle single-line caption (`flex items-center gap-1.5 text-xs text-muted`):
  - `<FlaskConical className="h-3.5 w-3.5 shrink-0 text-brass" aria-hidden="true" />`
  - `tr`: `"Canlı 2.5D Sahne (Deneysel): Kazandığın eşyalar sahneye canlı yerleşir; maç sonunda vitrine de geçebilirsin."`
  - `en`: `"Live 2.5D Scene (Experimental): Won items arrange live in the scene; switch to Showcase anytime post-match."`

---

## 2. File Scope

1. **Create `apps/web/src/client/lib/fallbackThemes.ts`:**
   - Consolidate the duplicated 9-theme `FALLBACK_THEMES` constant currently copied across `HomePage.tsx` and `LobbyPage.tsx`.
   - Export `FallbackThemeItem` interface (`slug`, `title: { tr: string; en: string }`, `bgR2Key: string`) and `FALLBACK_THEMES`.
   - Note: As WP-4 (`breakfast-table`), WP-5 (`lakeside-camp`), and WP-6 (`cigkofte-durum`) migrate to R2, update their `bgR2Key` entries here in one single place.
2. **Create `apps/web/src/client/components/ThemeSelectorGrid.tsx`:**
   - Props:
     - `themes: ReadonlyArray<{ slug: string; title: { tr: string; en: string }; bgR2Key: string }>`
     - `selectedSlug: string`
     - `locale: "tr" | "en"`
     - `onSelect: (slug: string) => void`
     - `disabled?: boolean`
     - `variant: "home" | "lobby"` (controls card radius `rounded-[12px]` vs `rounded-[10px]`, grid gap `gap-3` vs `gap-2`, title size `text-xs` vs `text-[11px]`, and padding `px-3 py-2.5` vs `px-2 py-1.5`)
   - Uses `hasLiveScene25D(theme.slug)` to render the top-left `Layers` + `2.5D` + `FlaskConical` pill + tooltip, plus the 1-line hint below the grid when selected.
3. **Edit `apps/web/src/client/pages/HomePage.tsx`:**
   - Remove local `FALLBACK_THEMES` and inline theme card markup; render `<ThemeSelectorGrid variant="home" ... />`.
4. **Edit `apps/web/src/client/pages/LobbyPage.tsx`:**
   - Remove local `FALLBACK_THEMES` and inline theme card markup; render `<ThemeSelectorGrid variant="lobby" disabled={!isHost} ... />`.
   - Note: Keep Lobby non-host disabled opacity cleanly readable so the 2.5D badge stays legible even when `!isHost`.
5. *(Optional)* Add i18n keys to `packages/game-core/src/i18n.ts` and `apps/web/src/client/i18n/{tr,en}.ts` ONLY if shared keys are desired; keeping selector copy localized directly inside `ThemeSelectorGrid.tsx` (matching `HomePage`/`LobbyPage` inline `locale === "tr"` convention) avoids unnecessary `@overbid/game-core` churn.

---

## 3. Execution & Verification Plan

1. Implement `fallbackThemes.ts` and `ThemeSelectorGrid.tsx`, then wire into `HomePage.tsx` and `LobbyPage.tsx`.
2. **Tier 1 & Tier 2 Verification:**
   ```powershell
   pnpm biome check .
   pnpm typecheck
   pnpm --filter @overbid/game-core test
   pnpm --filter @overbid/web test
   pnpm --filter @overbid/web build
   ```
3. **Tier 3 Browser Visual Verification (`http://localhost:5173`):**
   - Inspect `HomePage` and `LobbyPage` in **both** `gallery` (light) and `salon` (dark) UI themes at desktop (`1280×800`) and mobile (`390×844`) viewports.
   - Verify:
     - Only the 3 Live 2.5D themes (`breakfast-table`, `lakeside-camp`, `cigkofte-durum`) display the `[Layers] 2.5D [FlaskConical]` corner pill; the 6 showcase themes remain completely clean.
     - Hovering/focusing the pill reveals `"Canlı 2.5D Sahne · Deneysel"` / `"Live 2.5D Scene · Experimental"` unclipped.
     - Selecting a 2.5D theme displays the 1-line hint beneath the grid; selecting a showcase theme hides it.
     - Zero console errors, zero nested interactive element HTML warnings, zero card text clipping.
4. **Approval Gate:** Stop and share screenshots + test outputs before committing (`feat(web): add minimal 2.5d experimental corner badges to theme cards`).

---

## 4. Pitfalls & Re-plan Triggers

- **Nested interactive elements:** Never place a `<button>` inside `<button>`. Either keep the tooltip trigger as `<span role="img" tabIndex={0}>` inside the card `<button>`, or wrap each card in a `relative` `<div>` where the `<button>` handles theme selection and a sibling badge overlay handles tooltip focus.
- **Tooltip clipping by `overflow-hidden`:** If `overflow-hidden` sits on the outer card, `top-full` tooltips clip on short Lobby cards. Keep `overflow-hidden` solely on the `<img>` container or position the tooltip inside the thumbnail's upper band.
- **Re-plan if:** Any existing Vitest / Playwright selector looks up theme cards by strict DOM depth inside `HomePage` or `LobbyPage` and breaks after extracting `ThemeSelectorGrid`.
