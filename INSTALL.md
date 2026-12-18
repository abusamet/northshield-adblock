# Install NorthShield Adblock

By **Abu Samet Ibna Haque** · navy/gold shield, Bangla/English UI, no telemetry.

## Get the package

Download the zip for your browser from the
[GitHub Releases](https://github.com/abusamet/northshield-adblock/releases) page
(or build them yourself: `npm run build` → `dist/`):

| Browser | File |
|---|---|
| Chrome, Edge, Brave, Opera, Vivaldi, Arc | `chromium.zip` |
| Firefox (+ Firefox for Android) | `firefox.zip` / `firefox.xpi` |
| Safari (macOS / iOS / iPadOS) | `safari.zip` → Xcode conversion, see [docs/safari-xcode.md](docs/safari-xcode.md) |

Unzip it first — every browser below loads the **unzipped folder** (except a
signed Firefox `.xpi` from AMO).

## Chrome

1. Unzip `chromium.zip`.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top-right).
4. **Load unpacked** → select the unzipped folder (the one containing `manifest.json`).
5. Pin the navy/gold shield from the puzzle-piece menu.

## Edge

1. Unzip `chromium.zip`.
2. Open `edge://extensions`.
3. Turn on **Developer mode** (left sidebar).
4. **Load unpacked** → select the unzipped folder.

## Brave / Opera / Vivaldi / Arc

Same Chromium package (`chromium.zip`):

- **Brave:** `brave://extensions` → Developer mode → Load unpacked.
- **Opera:** `opera://extensions` → Developer mode → Load unpacked.
- **Vivaldi:** `vivaldi://extensions` → Developer mode → Load unpacked.
- **Arc:** `arc://extensions` → Developer mode → Load unpacked.

## Firefox

**Temporary install (testing):**

1. Unzip `firefox.zip`.
2. Open `about:debugging#/runtime/this-firefox`.
3. **Load Temporary Add-on…** → select `manifest.json` inside the unzipped folder.
4. It stays until Firefox restarts.

**Permanent install:** use the signed build from
[addons.mozilla.org](https://addons.mozilla.org) once published — Firefox
release builds only install signed `.xpi` files permanently. The unsigned
`firefox.xpi` in `dist/` is the exact archive submitted to AMO for signing.
Firefox for Android: install from AMO (custom collection / signed build).

## Safari (macOS)

Safari extensions ship inside a Mac/iOS app, so `safari.zip` is converted
with Xcode — full step-by-step in [docs/safari-xcode.md](docs/safari-xcode.md).
Short version:

```bash
unzip safari.zip -d northshield-safari
xcrun safari-web-extension-converter northshield-safari \
  --project-location ./NorthShieldSafari --app-name "NorthShield Adblock"
```

Then build/run the generated Xcode project and enable NorthShield in
Safari → Settings → Extensions.

## First run (all browsers)

1. Click the shield → big power toggle turns blocking on/off per site.
2. **Alt+Shift+N** toggles the current site, **Alt+Shift+P** opens the element picker.
3. Options page: custom filters, site include/exclude, subscriptions, stats, EN/বাংলা.

## Update

Download the newer zip, unzip over the old folder, then hit **Reload** on the
extensions page (Chrome/Edge/Brave/Opera/Vivaldi/Arc), re-load the temporary
add-on (Firefox), or rebuild the Xcode project (Safari). Settings survive —
they live in browser storage, not in the folder.

## Troubleshooting

- **"Manifest file is missing"** — you selected the parent folder; pick the
  folder that directly contains `manifest.json`.
- **A site breaks / video won't play** — open the shield popup and whitelist
  the site (exclude list), then reload. Streaming ads are server-side; see
  honest limits in [docs/browsers.md](docs/browsers.md).
- **Firefox removed it after restart** — temporary add-ons do that; use the
  signed AMO build for a permanent install.
