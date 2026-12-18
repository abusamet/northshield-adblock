# Chrome Web Store publishing guide

1. **Package**: zip the repo root (manifest.json at zip root). Exclude tests/docs if you want a smaller package — they are harmless if included.
2. **Developer account**: register at the Chrome Web Store Developer Dashboard (one-time fee), verify identity.
3. **Listing**: name "NorthShield Adblock", summary from manifest description, screenshots of popup + options (1280x800), category: Productivity.
4. **Permission justifications**:
   - `declarativeNetRequest` — block ad/tracker requests via rulesets.
   - `declarativeNetRequestFeedback` — count blocked requests for stats (unpacked/debug).
   - `storage` — settings (sync) and statistics (local).
   - `activeTab`/`tabs` — show current site in popup, badge counts.
   - `scripting` — element picker on the active tab.
   - `notifications` — optional popup-blocked notifications (off by default).
   - `webNavigation` — detect ad-redirector navigations.
   - Host permissions `<all_urls>` — ads/trackers can load on any site; cosmetic filtering must run everywhere. Optional host permissions are requested per subscription origin.
5. **Privacy**: link docs/privacy.md content as the privacy policy; declare "no data collected".
6. **Review notes**: explain popup guard + cosmetic helpers; expect extra review time for `<all_urls>`.
