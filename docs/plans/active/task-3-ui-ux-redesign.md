# Task 3 — Full Anti-AI-Slop UI/UX Redesign (Selectable Light Gallery & Dark Salon Themes)

- **Status:** Draft — awaiting user approval
- **Milestone Target:** Ground-Up Editorial Auction House & Gallery UX Overhaul (Phase C)
- **Depends On:** Task 1 (`CollectionShowcase`, removal of slot replacement banners, `aiScene` Lobby toggle contract)

---

## 1. Critique of Current UI & Design Brief

Audit of the live UI (`apps/web/src/client/`):
- **Generic AI Dark-SaaS Template Look:** `#090B12` body with dual radial-gradient blobs (`gold` + `coral`), identical `rounded-2xl border-white/10 bg-surface` boxes stacked with equal visual weight everywhere.
- **Typographic & Chrome Noise:** Overuse of `text-xs font-semibold uppercase tracking-wider` eyebrow labels above nearly every heading/field; competing badge pills (`rounded-lg`, `rounded-full`); animated pulse badges competing with the countdown timer.
- **Cluttered Settings & Lobby Wall:** Theme picker, room code, invite copy, 6-seat configurator, budget, slots, turn clock, and start button compete at the exact same visual hierarchy level.
- **Accessibility Gaps:** `apps/web/index.html` locks pinch-zoom (`maximum-scale=1.0, user-scalable=no`); inconsistent `:focus-visible` states; missing `prefers-reduced-motion` handling; dense button rows on `390px` viewports.

**Design Identity & User-Chosen Direction:**
Build an authentic, calm, high-craft **Auction House & Collector's Gallery** interface inspired by Sotheby's/Christie's exhibition catalogs and tactile studio showcases, featuring **two selectable, first-class themes** persisted in storage (zero-FOUC inline pre-paint init):
1. **`gallery` (DEFAULT — Light Editorial Auction Catalog):** Warm ivory paper (`#F6F4EF`), stone display niches (`#E5E1D8` so bright/white DSLR objects never disappear), crisp ink (`#171614`), deep forest-emerald auction CTA (`#155E4B`), subtle antique brass accents (`#9A6B16`), hairlines instead of heavy drop shadows.
2. **`salon` (SELECTABLE — Dark Night Auction Salon):** Warm architectural slate (`#121417`), deep charcoal elevations (`#1A1E24`, `#232830`), warm alabaster text (`#F3F1EC`), brushed champagne brass CTA (`#D4A853`), emerald (`#2FA87A`), and crimson urgency (`#D94848`).

---

## 2. Three-Layer Design System Tokens (`design-system` + `ui-ux-pro-max`)

Implemented in `apps/web/src/client/index.css` cleanly using Tailwind CSS v4 `@theme` + `[data-ui-theme="gallery"]` (default `:root`) and `[data-ui-theme="salon"]`:

### Layer 1 & 2 — Primitive + Semantic Tokens

| Semantic Role | `gallery` (Default Light) | `salon` (Dark Night) | Usage & Contrast |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F6F4EF` | `#121417` | Page background (`0` decorative blobs) |
| `--bg-surface` | `#FFFFFF` | `#1A1E24` | Primary stage / form surface |
| `--bg-subtle` | `#ECE8DF` | `#232830` | Secondary strips, drawers, pills |
| `--bg-niche` | `#E5E1D8` | `#15181E` | Studio niche behind transparent DSLR cutouts |
| `--text-primary` | `#171614` | `#F3F1EC` | Headings, prices, lot names (`>= 12:1`) |
| `--text-secondary` | `#5C5852` | `#9E9A92` | Metadata, helper descriptions (`>= 4.8:1`) |
| `--border-hairline` | `rgba(23,22,20,0.12)` | `rgba(243,241,236,0.10)` | Structural dividers & hairline frames |
| `--accent-primary` | `#155E4B` (`fg: #FFFFFF`) | `#D4A853` (`fg: #121417`) | Primary Bid / Create / Start CTA (`>= 7:1`) |
| `--accent-brass` | `#9A6B16` | `#D4A853` | Award badge, crown, winning bid marker |
| `--accent-positive` | `#15803D` | `#2FA87A` | Remaining cash & surplus signals |
| `--accent-danger` | `#B91C1C` | `#D94848` | Last-3s countdown, pass, trap warnings |

### Layer 3 — Component Tokens
- `--btn-primary-bg`, `--btn-primary-fg`, `--btn-primary-hover`
- `--niche-surface`, `--niche-border`
- `--timer-track`, `--timer-fill`, `--timer-urgent`
- `--focus-ring: 2px solid var(--accent-primary)` with `2px` offset
- Consistent tactile radii: `--radius-stage: 16px`, `--radius-card: 12px`, `--radius-control: 10px` (not everything glued to `rounded-2xl`).

### Typography System (`frontend-design` + `ui-ux-pro-max`)
- **Fonts (`apps/web/index.html`):**
  - Display Serif: **`Playfair Display`** (`600`, `700`, `400 italic`, full `latin-ext` for Turkish `ğ ş ı ö ü ç`) → brand masthead, lot titles, hero headline, and Roast Judge verdicts.
  - Body / UI Controls: **`Plus Jakarta Sans`** (`400`, `500`, `600`, `700`) → sharp controls, bidder badges, forms.
  - Numeric Discipline: Mandatory `.tabular-nums` on every timer, cash counter, and bid increment; `JetBrains Mono` strictly reserved for room codes (`#SQCHF4`).
- **Strict Anti-AI-Slop Rules:**
  - Zero forced `ALL-CAPS` eyebrows above headings (use clear hierarchy: `font-display` size + weight vs `text-secondary` sentence case).
  - Zero decorative step numbers (`01 / 02 / 03`), zero `·` / `—` template chrome strings, zero `transition: all`.
  - Motion strictly purposeful (`MotionConfig reducedMotion="user"`, spring entry only when an item lands in `CollectionShowcase`).

---

## 3. Page-by-Page Redesign & Wireframes

### 3.1 Global Masthead (`App.tsx`)
```
+-------------------------------------------------------------------+
|  overbid                          [ Galeri / Salon ] [ TR ] [🔊]  |
+-------------------------------------------------------------------+
```
- Single-row 56px masthead separated by `--border-hairline`.
- Editorial serif wordmark `overbid` (left) without boxy neon badge.
- Right utility cluster (minimum 40–44px accessible hit targets):
  - **Theme Segmented Toggle** (`Galeri` Sun / `Salon` Moon, persisted in `overbid.ui.theme`).
  - **Language Toggle** (`TR / EN`).
  - **Sound Mute Toggle** (`aria-label`).

### 3.2 `HomePage.tsx` (Focused Editorial Entry)
```
+-------------------------------------------------------------------+
|  Hero Left (6 cols)                 Action Card Right (6 cols)    |
|  Serif Headline:                    [ Takma Adın               ]  |
|  "Saçma eşyalara en çok             [   Hızlı Maç Başlat (CTA) ]  |
|   parayı kim yakacak?"              --------------------------    |
|                                     Tema Seç (3 görsel thumbnail) |
|  Clean 1-sentence subtitle.         [ Özel Oda Kur ] [ Kod: ___ ] |
+-------------------------------------------------------------------+
```
- Removes repetitive badge strips and oversized hero feature cards.
- **One nickname input** on top, **one clear primary CTA** (`Hızlı Maç`), clean visual **3-theme strip** showing the real `bg.webp` photography thumbnails, `Özel Oda Kur`, and an inline 6-char code join field (`inputMode="text"`, uppercase monospace, `maxLength={6}`).

### 3.3 `LobbyPage.tsx` & `SeatConfigurator.tsx` (Progressive Disclosure Settings)
- **Top Bar:** Large crisp Room Code (`#XXXXXX`) + single-click `Davet Linkini Kopyala` + compact status pill (`2–6 Oyuncu • $30 • 5 Slot • 8sn`).
- **Two-Pane Clean Layout:**
  - **Left (7 cols) — Table Seats (`SeatConfigurator`):** 6 clean horizontal rows (`Koltuk 1..6`) with human nickname or simple segmented toggle (`Bot` / `Kapalı`) and unobtrusive inline bot strategy selector (`Hesapçı`, `Köpekbalığı`, `Blöfçü`) shown only when a seat is a Bot.
  - **Right (5 cols) — Match Setup & Primary Start CTA:**
    - Primary visual **Theme Picker** (`dream-room`, `pirate-ship`, `zombie-crew` compact cards with live photo thumbnail).
    - **Collapsible "Oda Ayarları" (Progressive Disclosure) Panel:** Keeps Lobby calm by default while giving Hosts instant 1-click access to:
      - Starting Budget (`$20 / $30 / $40 / $50 / $100`)
      - Showcase Slots (`3 / 4 / 5 / 6`)
      - Turn Clock (`8s / 10s`)
      - **AI Final Sahne Render** toggle (`Kapalı` default / `Açık`) + Policy dropdown (`2 kişide ikisi, 3+ kazanan` | `Sadece kazanan` | `İlk K`) with transparent helper copy explaining quota/API availability.
    - Non-hosts see a clean, read-only rule summary bar instead of disabled buttons everywhere.
    - Dominant `Maçı Başlat` primary button anchored clearly at bottom.

### 3.4 `MatchPage.tsx`, `AuctionArena.tsx`, `CollectionShowcase.tsx`, `PlayerStrip.tsx`
```
+-------------------------------------------------------------------+
| [Sen: $24 · 2/5]  [Bot 1: $18 · 3/5]  [Bot 2: $21 · 2/5 (Sıra)]   |
+-------------------------------------------------------------------+
|  Auction Stage (7 cols)        |  Collector Showcase (5 cols)     |
|  Lot #4 • Teklif Sırası        |  Senin Koleksiyonun (2/5)        |
|  ============================  |  +------------+ +------------+   |
|  |   DSLR Studio Niche      |  |  | Avize  $12 | | Tabure $4  |   |
|  |   (#E5E1D8 / #15181E)    |  |  +------------+ +------------+   |
|  ============================  |  +------------+ +------------+   |
|  Kristal Avize (Serif Title)   |  |  [Boş 3]   | |  [Boş 4]   |   |
|  Güncel Teklif: $12 (Tablo)    |  +------------+ +------------+   |
|  [+$1]  [+$2]  [+$5]  [ Pas ]  |  [ Masa Sohbeti / Sataşma ▾ ]    |
+-------------------------------------------------------------------+
```
- **8-Second Decision Clarity:**
  - Studio Niche (`--bg-niche`) frames the transparent DSLR WebP cleanly in **both** light Gallery mode and dark Salon mode with subtle floor contact shadow.
  - Crisp hairline linear timer bar smoothly shrinks (`width`/`scaleX`) and shifts from `--timer-fill` to `--timer-urgent` in final 3 seconds (`aria-live="polite"` turn announcement).
  - Unambiguous CTA hierarchy: 1–2-3 increment buttons (`$1 / $2 / $5` or `$5 / $10 / $20` at `$100` budget, plus keyboard bindings `1`, `2`, `3`, `P` with visible subtle keycaps on desktop) and clearly separated Pass / Auto Pre-Pass toggle.
  - **No confusing `willReplace` banner.**
- **Mobile (`390px`):** Single-column prioritized flow (`PlayerStrip` scrollable horizontally -> `AuctionArena` -> `CollectionShowcase` 2-col grid -> collapsible `ChatTauntPanel` drawer/accordion so Bid buttons stay above the fold!).
- **Accessible Rival Peek Modal:** Pressing `Esc` or clicking backdrop closes; focuses close button cleanly.

### 3.5 `RoastPodium.tsx`, `ResultPermalinkPage.tsx` & `resultCard.ts`
- **Editorial Verdict View:**
  - Winner banner framed in Playfair Display headline + rank badges (`#1`, `#2`, `#3`).
  - **Showcase & Optional AI Scene Hero:**
    - If `aiScene.enabled === true`: displays live `"ready"` AI photorealistic room composite prominently (or calm animated editorial progress skeleton while `"pending"`), with a clean pill tab `[ AI Oda Render'ı | Koleksiyon Vitrini ]` so players can inspect both.
    - If `aiScene.enabled === false` or `"failed"`: seamlessly showcases the winner's **Collection Showcase** grid with zero error clutter.
  - Clean two-column Roast breakdown cards (zero raw `{{pN}}` placeholders, `En İyi Alım` vs `En Büyük Kazık` scannable at a glance).
  - **Theme-Aware `<canvas>` PNG Card (`resultCard.ts`):** Honors active `gallery` (ivory catalog card) or `salon` (dark brass card) theme using `crossOrigin="anonymous"` R2 assets (AI composite or grid showcase) -> clean `toBlob()` download & share.

---

## 4. Accessibility & Web Design Guidelines Compliance

- Remove `maximum-scale=1.0, user-scalable=no` from `apps/web/index.html`.
- `:focus-visible` high-contrast ring on every interactive control across both `gallery` and `salon`.
- Proper `<label htmlFor>`, `<button type="button|submit">`, `aria-label` on icon buttons, `aria-hidden="true"` on decorative icons, `aria-pressed` on toggles (`Galeri/Salon`, `Pre-Pass`, `Mute`), `aria-expanded` on progressive disclosure settings & chat accordion.
- `<MotionConfig reducedMotion="user">` + CSS `@media (prefers-reduced-motion: reduce)` disables non-essential motion.
- All mobile tap targets `>= 44px` height; zero horizontal scroll at `390px`, `768px`, `1280px`.

---

## 5. Exact File Scope & Atomic Commits

- **File Scope:** `apps/web/index.html`, `apps/web/src/client/index.css`, `apps/web/src/client/App.tsx`, `apps/web/src/client/store/useGameStore.ts`, `apps/web/src/client/i18n/{tr,en}.ts`, `apps/web/src/client/pages/{HomePage,LobbyPage,MatchPage,ResultPermalinkPage}.tsx`, `apps/web/src/client/components/{AuctionArena,CollectionShowcase,PlayerStrip,ChatTauntPanel,SeatConfigurator,RoastPodium}.tsx`, `apps/web/src/client/canvas/resultCard.ts`.

1. **Commit C1:** `feat(web): add Gallery/Salon design tokens, Playfair Display typography and theme switcher`
   - Update `index.html` (zoom-accessible viewport + Playfair Display font + anti-FOUC theme bootstrap), 3-layer CSS token system in `index.css`, `uiTheme: "gallery" | "salon"` state in `useGameStore.ts`, global masthead in `App.tsx`, and bilingual i18n keys (`tr.ts` / `en.ts`).
   - Proof: `pnpm biome check .; pnpm --filter @overbid/web exec tsc --noEmit; pnpm --filter @overbid/web build`
2. **Commit C2:** `feat(web): redesign HomePage and LobbyPage with progressive disclosure settings`
   - Rebuild `HomePage.tsx`, `LobbyPage.tsx`, and `SeatConfigurator.tsx` with uncluttered hierarchy, `Oda Ayarları` progressive disclosure drawer, and `aiScene` policy toggle.
   - Proof: `pnpm biome check .; pnpm --filter @overbid/web build`
3. **Commit C3:** `feat(web): redesign MatchPage, AuctionArena, CollectionShowcase, PlayerStrip and ChatTauntPanel`
   - Rebuild active match UX with studio niches (`--bg-niche`), tabular pricing, keyboard shortcuts (`1/2/3/P`), crisp linear timer, mobile chat accordion, and accessible rival peek modal.
   - Proof: `pnpm biome check .; pnpm --filter @overbid/web build`
4. **Commit C4:** `feat(web): redesign RoastPodium, ResultPermalinkPage and theme-aware Canvas result card`
   - Editorial podium layout, `[ AI Render | Koleksiyon Vitrini ]` view switcher, permalink parity, and dual-theme `resultCard.ts` PNG export.
   - Proof: `pnpm biome check .; pnpm test; pnpm --filter @overbid/web build`
5. **Commit C5:** `test(web): verify Gallery/Salon themes, TR/EN parity, accessibility and 390px mobile responsiveness`
   - Run Playwright/browser or DOM layout + contrast + keyboard + reduced-motion audit across `390px`, `768px`, and `1280px` in both `gallery` and `salon` themes and both `TR` and `EN`, fix any edge overflows, and deploy verified build to production.
   - Proof: `pnpm biome check .; pnpm typecheck; pnpm test; pnpm --filter @overbid/web build`
