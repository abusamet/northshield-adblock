<p align="center"><img src="assets/banner.svg" alt="NorthShield Adblock" width="100%"></p>

# NorthShield Adblock

**A fast, private Manifest V3 ad & tracker blocker for Chrome — with a beautiful navy/gold interface, popup/popunder guard, element picker, and Bangla/English UI.** By **Abu Samet Ibna Haque**.

![License](https://img.shields.io/badge/license-MIT-c9a227) ![Manifest](https://img.shields.io/badge/Manifest-V3-0a1f44) ![Tests](https://img.shields.io/badge/tests-30%20passing-1a9e6b) ![PRs](https://img.shields.io/badge/PRs-welcome-c9a227)

## Why this exists
MV3 changed ad blocking: no more blocking webRequest, everything runs on `declarativeNetRequest`. NorthShield is a clean, original, fully-owned implementation — curated blocklists written for this project (no copied EasyList), honest limits, and every feature tested.

## Features
- **DNR rulesets** — curated ad-network + tracker domains, toggleable
- **Cosmetic filtering** — hides leftover ad containers (MutationObserver), social-widget blocker
- **Popup/popunder blocker** — `window.open` guard with user-gesture whitelist, new-tab spam guard, ad-redirector chain blocker, per-site allow-popups, blocked counter + optional notifications
- **Element picker / zapper** — click anything to hide it forever on that site (Alt+Shift+P)
- **Anti-adblock wall helper** — cosmetic dismiss of "disable your adblocker" walls
- **Cookie-consent auto-reject** — clicks reject / only-necessary (EN + Bangla)
- **Tracking-parameter stripper** — utm_*, fbclid, gclid… cleaned from the address bar
- **Custom filters** — ABP-style subset (`||domain^`, `@@exception`, `site##.selector`, `$options`) compiled to dynamic DNR rules
- **Filter-list subscriptions** — add any ABP list URL (fetched only with your permission, cached locally)
- **Site include/exclude** — block everywhere, include-only mode, whitelist, wildcard patterns (`*.example.com`, `=exact.com`), per-site rule profiles, import/export lists, popup quick-add buttons
- **Strict mode** per site — first-party tracker-path heuristics; CNAME-cloaking suspicion flags (heuristic only, see limits)
- **Stats dashboard** — totals, 14-day chart, top sites, badge counter
- **Beautiful UI** — navy/gold glassmorphism-lite, shield logo, big power toggle, stats cards, micro-animations, dark/light, EN/বাংলা, settings sync
- **Performance mode** — dynamic-rule budget for low-end devices
- **Keyboard** — Alt+Shift+N toggle site, Alt+Shift+P picker

## Architecture
<p align="center"><img src="assets/architecture.svg" alt="Architecture" width="100%"></p>

## Install (load unpacked)
1. Download/clone this repo.
2. Open `chrome://extensions`, enable **Developer mode**.
3. **Load unpacked** → select this folder.
4. Pin NorthShield, open any site, tap the shield.

## Develop & test
```bash
npm test        # 30 node unit tests
npm run check   # syntax-check extension scripts
```

## Chrome Web Store
See [docs/publishing.md](docs/publishing.md) — packaging, listing copy, permission justifications, privacy policy.

## Honest limitations
- **MV3 DNR caps**: Chrome guarantees 30,000 static rules; dynamic/session rules are capped lower and shared. NorthShield budgets dynamic rules (performance mode tightens it) — giant filter lists get trimmed, not silently broken.
- **YouTube / streaming**: server-side ad insertion cannot be fully blocked by any MV3 extension; expect partial results and occasional breakage — whitelist the site if a player breaks.
- **CNAME cloaking**: extensions cannot resolve CNAME targets without DNS-over-HTTPS lookups, so NorthShield flags suspicious first-party subdomains heuristically instead of claiming detection.
- **Anti-adblock helper is cosmetic only** — it hides/dismisses walls; it does not spoof ad requests.
- Blocked-count uses `onRuleMatchedDebug`, which Chrome only delivers for unpacked extensions; store builds show cosmetic/popup counts and estimates.

## Privacy
No analytics, no telemetry, nothing leaves your browser except filter lists you explicitly add. See [docs/privacy.md](docs/privacy.md).

## Roadmap
- Firefox (MV3) build · per-site cosmetic rule editor UI · scheduled subscription refresh · icon badge themes

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Filter suggestions welcome — original domains only, no copied lists.

## License
MIT © 2026 Abu Samet Ibna Haque
