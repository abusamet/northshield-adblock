# Browser support — feature matrix

One codebase, three builds (`npm run build` → `dist/chromium.zip`,
`dist/firefox.zip` + `firefox.xpi`, `dist/safari.zip`). The compatibility
shim in `src/lib/compat.js` aliases `chrome.*`/`browser.*` and feature-detects
capabilities, so unsupported APIs degrade honestly instead of throwing.
Branding is identical everywhere: navy `#0a1f44` / gold `#c9a227` shield UI,
Bangla/English.

| Feature | Chromium (Chrome/Edge/Brave/Opera/Vivaldi/Arc) | Firefox | Safari |
|---|---|---|---|
| Manifest | MV3, service-worker background | MV3, event-page `background.scripts` | MV3 via Xcode app, non-persistent background scripts |
| Network blocking | `declarativeNetRequest` static + dynamic rules, full | DNR static + dynamic (FF 113+; build targets 115+) | DNR subset — fewer rule/action types; cosmetic filtering carries more load |
| Blocked-request counting | `onRuleMatchedDebug` (unpacked builds) + cosmetic/popup counts | No debug event → cosmetic/popup counts only | No debug event → cosmetic/popup counts only |
| Cosmetic filtering / element picker | ✅ | ✅ | ✅ |
| Popup/popunder guard | ✅ | ✅ | ✅ (page-context guard; new-tab behaviour varies) |
| Cookie auto-reject, anti-adblock helper, tracking-param stripper | ✅ | ✅ | ✅ |
| Custom filters → dynamic rules | ✅ | ✅ (dynamic-rule budget differs) | ⚠️ subset compiles; unsupported rules skipped |
| Filter-list subscriptions | ✅ permission-gated fetch | ✅ permission-gated fetch | ⚠️ host-permission prompts differ per site |
| Site include/exclude + profiles | ✅ | ✅ | ✅ |
| Notifications (popup blocked) | ✅ | ✅ | ❌ permission dropped in Safari build |
| Keyboard shortcuts | Alt+Shift+N / Alt+Shift+P | ✅ (rebind in `about:addons`) | ⚠️ limited; use popup |
| Settings sync | `storage.sync` | Firefox Sync via `storage.sync` | iCloud-backed where available, else local |
| Install | Load unpacked / Chrome Web Store / Edge Add-ons | Temporary add-on / signed AMO `.xpi` | Xcode-converted app, App Store |
| Minimum version | Chromium 116 | Firefox 115 (desktop + Android) | Safari 15.4+ (macOS 12.3+ / iOS 15.4+) |

## Firefox notes

- `browser_specific_settings.gecko.id` is set (`northshield-adblock@abusamet.github.io`)
  — required for AMO signing; `data_collection_permissions: none` matches the
  no-telemetry privacy policy.
- `declarativeNetRequestFeedback` is dropped: Firefox does not deliver
  `onRuleMatchedDebug`, so stats count cosmetic hides + blocked popups.
- Firefox still offers blocking `webRequest` to some extensions, but
  NorthShield deliberately stays on DNR everywhere — one rules engine, one
  codebase, no per-browser blocking fork. If a future Firefox build needs
  webRequest for parity, it would be an additive fallback behind
  `NorthShieldCompat.capabilities().blockingWebRequest`.

## Safari notes

- Safari only runs extensions bundled in an app — see
  [safari-xcode.md](safari-xcode.md) for the converter flow.
- DNR in Safari supports a subset of Chrome's rules/actions; the build keeps
  the same rulesets and lets unsupported entries no-op, with cosmetic
  filtering + popup guard doing the visible work.
- `notifications` permission is dropped (unsupported); `webNavigation` is
  kept but redirect detection is best-effort.

## Honest limits (all browsers)

- MV3 DNR rule caps apply everywhere (dynamic budgets differ per browser);
  giant subscription lists are trimmed to budget, not silently broken.
- YouTube/streaming server-side ads cannot be fully blocked by any extension.
- CNAME cloaking is flagged heuristically, never claimed as detected.
- Anti-adblock helper is cosmetic only.
