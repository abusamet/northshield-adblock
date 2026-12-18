# Automation workflow

1. Weekly: review new ad/tracker domains, add original curated entries to
   rules/ads.json / rules/trackers.json with unique ids.
2. Run `npm test && npm run check` before every release.
3. Bump manifest + package version together, update CHANGELOG.
4. Zip repo root, upload to Chrome Web Store, update listing screenshots
   when UI changes.
