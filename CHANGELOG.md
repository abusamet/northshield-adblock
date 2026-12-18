# Changelog

## 0.2.0 — 2026-12-19
- All-browser support: Chromium (Chrome/Edge/Brave/Opera/Vivaldi/Arc), Firefox
  (MV3 event page, gecko id, AMO-ready .xpi) and Safari (Xcode conversion) builds
  from one codebase via `npm run build` → `dist/chromium.zip`, `dist/firefox.zip`,
  `dist/firefox.xpi`, `dist/safari.zip` (zip-ready for GitHub releases).
- `src/lib/compat.js` chrome/browser namespace shim + capability detection.
- `builds/` per-browser manifest overlays, `tools/build.js` zero-dependency
  builder (stored-zip writer), INSTALL.md, docs/browsers.md feature matrix,
  docs/safari-xcode.md. Navy/gold branding unchanged. 40 tests.

## 0.1.0 — 2026-12-19
- Initial release: DNR rulesets, cosmetic filtering, popup guard, element picker,
  site include/exclude + profiles, subscriptions, stats dashboard, EN/BN navy/gold UI.
