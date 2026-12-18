// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldHeuristics = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // First-party tracker path heuristics: paths that strongly suggest
  // analytics/ads endpoints even on the site's own domain.
  const TRACKER_PATH_PATTERNS = [
    /\/collect(\?|$|\/)/, /\/gtag\//, /\/gtm\.js/, /\/analytics\.js/,
    /\/fbevents\.js/, /\/pixel(\.js)?(\?|$)/, /\/beacon(\?|$|\/)/,
    /\/track(ing)?(\?|$|\/)/, /\/telemetry(\?|$|\/)/, /\/pageview(\?|$)/,
    /\/ads?\/(serve|show|click|impression)/, /\/adserver\//, /\/bannerads?\//
  ];
  // Subdomain labels often used for CNAME-cloaked trackers. A browser
  // extension cannot resolve CNAMEs without DNS-over-HTTPS lookups, so
  // NorthShield flags suspicious labels instead of claiming detection.
  const CNAME_SUSPECT_LABELS = [
    'metrics', 'metric', 'analytics', 'tracking', 'tracker', 'telemetry',
    'insights', 'collect', 'collector', 'events', 'stats', 'pixel', 'ads',
    'adservice', 'marketing', 'campaign', 'measure', 'audience', 'visitor'
  ];

  function isTrackerPath(urlString) {
    let path;
    try { path = new URL(urlString).pathname + new URL(urlString).search; }
    catch (e) { path = String(urlString || ''); }
    return TRACKER_PATH_PATTERNS.some((re) => re.test(path));
  }

  function cnameSuspect(hostname) {
    const labels = String(hostname || '').toLowerCase().split('.');
    if (labels.length < 3) return null;
    const sub = labels.slice(0, -2).join('.');
    const hit = CNAME_SUSPECT_LABELS.find((l) => sub === l || sub.startsWith(l + '.') || sub.endsWith('.' + l));
    return hit ? { hostname, label: hit, note: 'Possible CNAME-cloaked tracker (heuristic only; CNAME target not resolved).' } : null;
  }

  function entropyScore(label) {
    const s = String(label || '');
    if (!s.length) return 0;
    const freq = {};
    for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
    let entropy = 0;
    for (const ch in freq) { const p = freq[ch] / s.length; entropy -= p * Math.log2(p); }
    return Math.round(entropy * 100) / 100;
  }

  function looksRandomSubdomain(hostname) {
    const labels = String(hostname || '').toLowerCase().split('.');
    if (labels.length < 3) return false;
    const first = labels[0];
    return first.length >= 12 && entropyScore(first) >= 3.2 && /\d/.test(first) && /[a-z]/.test(first);
  }

  // Strict-mode dynamic rules: block tracker-path heuristics on a site.
  function strictRulesForSite(hostname, startId) {
    const patterns = ['*/collect*', '*/gtag/*', '*/analytics.js*', '*/fbevents.js*',
      '*/pixel*', '*/beacon*', '*/tracking*', '*/telemetry*', '*/adserver/*'];
    return patterns.map((p, i) => ({
      id: (startId || 200000) + i,
      priority: 10,
      action: { type: 'block' },
      condition: {
        urlFilter: p,
        initiatorDomains: [hostname],
        resourceTypes: ['script', 'xmlhttprequest', 'image', 'ping', 'sub_frame']
      }
    }));
  }

  return { TRACKER_PATH_PATTERNS, CNAME_SUSPECT_LABELS, isTrackerPath, cnameSuspect,
    entropyScore, looksRandomSubdomain, strictRulesForSite };
});
