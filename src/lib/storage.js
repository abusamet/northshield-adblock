// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldStorage = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DEFAULT_SETTINGS = {
    enabled: true,
    cosmetic: true,
    socialBlocker: false,
    cookieReject: true,
    antiAdblock: true,
    stripTrackingParams: true,
    darkMode: false,
    language: 'en',
    performanceMode: false,
    ruleBudget: 5000,
    rulesets: { ads: true, trackers: true },
    whitelist: [],
    strictSites: [],
    customFilters: '',
    pickedSelectors: {},       // hostname -> [selector]
    subscriptions: [],         // [{url, name, enabled, lastUpdated, ruleCount}]
    popupBlocker: true,
    popupNotifications: false,
    allowPopupsSites: [],
    siteMode: 'all',           // 'all' | 'include-only'
    includeSites: [],
    excludeSites: [],
    siteProfiles: []           // [{pattern, profile:{...}}]
  };

  function mergeSettings(saved) {
    const s = Object.assign({}, DEFAULT_SETTINGS, saved || {});
    s.rulesets = Object.assign({}, DEFAULT_SETTINGS.rulesets, (saved || {}).rulesets || {});
    s.whitelist = Array.isArray(s.whitelist) ? s.whitelist : [];
    s.strictSites = Array.isArray(s.strictSites) ? s.strictSites : [];
    s.subscriptions = Array.isArray(s.subscriptions) ? s.subscriptions : [];
    s.pickedSelectors = (s.pickedSelectors && typeof s.pickedSelectors === 'object') ? s.pickedSelectors : {};
    return s;
  }

  function normalizeHost(input) {
    let h = String(input || '').trim().toLowerCase();
    h = h.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    return h.replace(/^www\./, '');
  }

  function isWhitelisted(settings, hostname) {
    const host = normalizeHost(hostname);
    return (settings.whitelist || []).some((w) => {
      const entry = normalizeHost(w);
      return host === entry || host.endsWith('.' + entry);
    });
  }

  function toggleList(list, host) {
    const entry = normalizeHost(host);
    const arr = (list || []).map(normalizeHost);
    return arr.includes(entry) ? arr.filter((x) => x !== entry) : arr.concat(entry);
  }

  function effectiveRuleBudget(settings) {
    // Chrome MV3: 30,000 static rules guaranteed; dynamic/session caps are
    // lower and shared. Performance mode keeps a tight budget.
    if (settings && settings.performanceMode) return Math.min(settings.ruleBudget || 5000, 2000);
    return (settings && settings.ruleBudget) || 5000;
  }

  function emptyStats() {
    return { totalBlocked: 0, totalCosmetic: 0, byDay: {}, byDomain: {} };
  }

  function recordBlocked(stats, hostname, count, dayKey) {
    const s = stats || emptyStats();
    const n = count || 1;
    s.totalBlocked += n;
    const day = dayKey || new Date().toISOString().slice(0, 10);
    s.byDay[day] = (s.byDay[day] || 0) + n;
    if (hostname) s.byDomain[hostname] = (s.byDomain[hostname] || 0) + n;
    // Keep 30 days of history.
    const days = Object.keys(s.byDay).sort();
    while (days.length > 30) delete s.byDay[days.shift()];
    return s;
  }

  function exportSettings(settings) {
    return JSON.stringify({ app: 'northshield-adblock', version: 1, settings: mergeSettings(settings) }, null, 2);
  }

  function importSettings(json) {
    const data = JSON.parse(json);
    if (!data || data.app !== 'northshield-adblock' || !data.settings) {
      throw new Error('Not a NorthShield settings export');
    }
    return mergeSettings(data.settings);
  }

  return { DEFAULT_SETTINGS, mergeSettings, normalizeHost, isWhitelisted, toggleList,
    effectiveRuleBudget, emptyStats, recordBlocked, exportSettings, importSettings };
});
