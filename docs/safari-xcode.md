# Safari build — Xcode conversion guide

Safari (macOS, iOS, iPadOS) does not load unpacked extension folders. A
Safari Web Extension ships **inside an app**, generated from the standard
web-extension package with Apple's converter. NorthShield's `dist/safari.zip`
is that package (MV3 manifest tuned in `builds/safari/manifest.overlay.json`).

## Requirements

- A Mac with **Xcode** (free from the Mac App Store).
- For App Store distribution: an Apple Developer account.
- For local testing: no paid account needed (sign with your personal team).

## Convert

```bash
npm run build                       # produces dist/safari.zip + dist/safari/
unzip dist/safari.zip -d northshield-safari
xcrun safari-web-extension-converter northshield-safari \
  --project-location ./NorthShieldSafari \
  --app-name "NorthShield Adblock" \
  --bundle-identifier tech.truenorthdigital.northshield
```

The converter creates an Xcode project with macOS + iOS app targets wrapping
the extension (manifest, `src/`, `rules/`, assets copied in). Re-run the
converter (or copy changed files into the project's extension folder) after
each NorthShield update.

## Build & enable (macOS)

1. Open `NorthShieldSafari/NorthShield Adblock.xcodeproj` in Xcode.
2. Select your team under **Signing & Capabilities** for both targets.
3. **Product → Run** — the container app launches; quit it.
4. Safari → **Settings → Extensions** → enable **NorthShield Adblock**.
5. Allow it on websites when Safari asks (per-site or "Always Allow on
   Every Website" — ad blocking needs all-sites access; see privacy policy).

For iOS/iPadOS, run the iOS target on a device/simulator, then enable under
Settings → Apps → Safari → Extensions.

## Publish

Archive in Xcode (**Product → Archive**) and upload to App Store Connect.
Expect review questions about the `<all_urls>` host permission — the
justification is the same as Chrome's: ads/trackers load on any site and
cosmetic filtering must run everywhere; no data is collected
(see [privacy.md](privacy.md)).

## Honest Safari limits

- **DNR subset:** Safari's `declarativeNetRequest` supports fewer rule/action
  types than Chrome. NorthShield keeps the same rulesets; unsupported entries
  no-op and cosmetic filtering + popup guard carry the visible blocking.
- **No notifications permission** in the Safari build (unsupported), so
  popup-blocked notifications are Chromium/Firefox only.
- **No blocked-request debug event** — stats count cosmetic hides + popups.
- **Background** runs as non-persistent scripts, not a service worker;
  long subscription fetches may be cut short by Safari's lifecycle.
- Keyboard shortcuts are limited; use the toolbar popup.
- Every Safari update means reconverting/rebuilding the app — there is no
  "load unpacked" shortcut for end users.
