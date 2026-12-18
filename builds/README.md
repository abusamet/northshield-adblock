# builds/ — per-browser variants

One codebase, three packages. Each folder holds a `manifest.overlay.json`
that `tools/build.js` deep-merges onto the root `manifest.json`
(arrays/scalars replace, objects merge, `_comment` is documentation only):

| Variant | Browsers | Overlay highlights |
|---|---|---|
| `chromium/` | Chrome, Edge, Brave, Opera, Vivaldi, Arc | Base MV3 as-is + `minimum_chrome_version: 116` |
| `firefox/` | Firefox desktop + Android | `background.scripts` event page, `browser_specific_settings.gecko` id, no DNR-feedback permission |
| `safari/` | Safari macOS/iOS/iPadOS | Non-persistent background scripts, no notifications/DNR-feedback; converted via Xcode |

```bash
npm run build            # all three
node tools/build.js firefox   # just one
```

Output (git-ignored, attach the zips to a GitHub release):

```
dist/chromium/   dist/chromium.zip
dist/firefox/    dist/firefox.zip   dist/firefox.xpi
dist/safari/     dist/safari.zip
```

The runtime shim is `src/lib/compat.js` (loaded first in content scripts,
popup, options, and background). Feature matrix: [../docs/browsers.md](../docs/browsers.md).
Install steps: [../INSTALL.md](../INSTALL.md). Safari/Xcode: [../docs/safari-xcode.md](../docs/safari-xcode.md).

Branding stays Abu Samet's navy/gold (`#0a1f44` / `#c9a227`) in every build.
