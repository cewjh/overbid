# Platform Notes — Mobile (Capacitor) & Desktop (Steam / Electron)

Web MVP v1 targets browser SPA only. Consult these checklists before packaging for mobile app stores or Steam.

## 1. Frontend Isolation Boundary (`PlatformAdapter`)

Keep browser-specific APIs behind a thin `PlatformAdapter` interface in `apps/web/src/client/platform/` from day one:

- `storage` (localStorage/Preferences)
- `shareCard` (Web Share API / download fallback vs native share sheet)
- `haptics` (no-op on web vs Capacitor Haptics)
- `audioUnlock` / `lifecycle` (background/foreground handling)
- `auth` / `purchases` (guest/web vs native IAP / Steam Wallet)

## 2. iOS & Android Packaging (Capacitor)

Prefer **Capacitor** over Tauri 2 for mobile due to mature plugins for Push Notifications, In-App Purchases (IAP), AdMob, and Haptics.

### Apple App Store Guideline 1.2 (User-Generated Content / Free Chat)

Web MVP keeps free text chat unmoderated (with per-player Mute). **Before submitting to App Store or Google Play**, free text chat triggers strict Guideline 1.2 requirements:

1. **Automated Content Filtering:** Server-side moderation/profanity filter on all incoming chat messages before broadcast.
2. **Report Mechanism:** Working per-message and per-user "Report" action that logs reports to backend/D1 (dead/cosmetic buttons cause rejection).
3. **Instant Block / Mute:** Blocking/muting a user must immediately hide all past and future messages from that user across the session.
4. **Zero-Tolerance EULA:** Require users to accept community terms prohibiting abuse before accessing chat.
5. **Age Rating Trade-off:** Unrestricted/anonymous text chat pushes the app rating to **17+**. Alternative for mobile builds: disable free chat in public/matchmaking rooms (Quick Taunts + Emoji only -> **12+** rating) and keep filtered/reported chat optional in private friend rooms.

### Apple App Store Guideline 4.2 (Minimum Functionality)

Avoid rejection as a "repackaged web site" by integrating genuine native capabilities via Capacitor (`Haptics` on gavel/outbid, `Local/Push Notifications` for rematch/daily challenges, native `Share` sheet for PNG result cards).

## 3. Steam Desktop Packaging (Electron + `steamworks.js`)

Prefer **Electron + `steamworks.js`** over Tauri 2 for Steam distribution:

- **Steam Overlay Requirement:** Steam achievement popups and Steam Wallet microtransaction dialogs require the Steam Overlay, which needs consistent frame presentation. `steamworks.js` provides `electronEnableSteamOverlay()` and uniform Chromium rendering across Windows, macOS, and Linux, whereas Tauri 2 relies on OS WebViews (`WebView2` / `WKWebView` / `webkit2gtk`) without documented overlay support.
- **Security Setup:** Initialize `steamworks.js` in the Electron main process and expose minimal commands (e.g., `unlockAchievement`, `isSteamDeck`) through a preload script + IPC while keeping `contextIsolation: true` and `nodeIntegration: false`.
- **Steamworks Rules:** Ship Valve's `steam_api` library beside the executable, route any desktop in-game purchases exclusively through Steam Wallet (never link external payment stores), and **never** ship `steam_appid.txt` in release depots.
