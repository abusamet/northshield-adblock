// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldSiteLists = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normalizeHost(input) {
    let h = String(input || '').trim().toLowerCase();
    h = h.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    return h.replace(/^www\./, '');
  }

  // Patterns:
  //   example.com        -> example.com and any subdomain
  //   *.example.com      -> subdomains only (not the apex)
  //   news.*.example.com -> single-label wildcards anywhere
  //   =example.com       -> exact host only
  function matchPattern(hostname, pattern) {
    const host = normalizeHost(hostname);
    let pat = String(pattern || '').trim().toLowerCase().replace(/^www\./, '');
    if (!host || !pat) return false;
    if (pat.startsWith('=')) return host === pat.slice(1);
    if (!pat.includes('*')) return host === pat || host.endsWith('.' + pat);
    const hostLabels = host.split('.');
    const patLabels = pat.split('.');
    if (hostLabels.length !== patLabels.length) return false;
    return patLabels.every((label, i) => label === '*' || label === hostLabels[i]);
  }

  function matchesAny(hostname, patterns) {
    return (patterns || []).some((p) => matchPattern(hostname, p));
  }

  // Mode logic: exclude (whitelist) always wins. In include-only mode,
  // blocking runs only on included sites.
  function siteDecision(settings, hostname) {
    const s = settings || {};
    if (s.enabled === false) return { block: false, reason: 'disabled' };
    if (matchesAny(hostname, s.whitelist) || matchesAny(hostname, s.excludeSites)) {
      return { block: false, reason: 'excluded' };
    }
    if (s.siteMode === 'include-only') {
      return matchesAny(hostname, s.includeSites)
        ? { block: true, reason: 'included' }
        : { block: false, reason: 'not-included' };
    }
    return { block: true, reason: 'all-sites' };
  }

  // Per-site rule profiles: [{pattern, profile:{cosmetic, socialBlocker,
  // cookieReject, antiAdblock, popupBlocker, strict}}]. First match wins,
  // merged over global settings.
  function resolveProfile(settings, hostname) {
    const s = settings || {};
    const entry = (s.siteProfiles || []).find((p) => p && matchPattern(hostname, p.pattern));
    const profile = entry ? (entry.profile || {}) : {};
    return Object.assign({}, s, profile, {
      strict: !!profile.strict || matchesAny(hostname, s.strictSites),
      profilePattern: entry ? entry.pattern : null
    });
  }

  function parseListText(text) {
    const out = { include: [], exclude: [], profiles: [] };
    let section = 'exclude';
    for (const rawLine of String(text || '').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#') || line.startsWith('!')) {
        const header = line.replace(/^[#!\s]+/, '').toLowerCase();
        if (header.startsWith('include')) section = 'include';
        else if (header.startsWith('exclude') || header.startsWith('whitelist')) section = 'exclude';
        else if (header.startsWith('profile')) section = 'profiles';
        continue;
      }
      if (section === 'profiles') {
        // pattern: cosmetic=off,social=on,strict=on,popup=off,cookie=on
        const idx = line.indexOf(':');
        if (idx < 1) continue;
        const pattern = line.slice(0, idx).trim().toLowerCase();
        const profile = {};
        const keyMap = { cosmetic: 'cosmetic', social: 'socialBlocker', cookie: 'cookieReject',
          antiadblock: 'antiAdblock', popup: 'popupBlocker', strict: 'strict' };
        for (const pair of line.slice(idx + 1).split(',')) {
          const [k, v] = pair.split('=').map((x) => (x || '').trim().toLowerCase());
          if (keyMap[k]) profile[keyMap[k]] = ['on', 'true', '1', 'yes'].includes(v);
        }
        out.profiles.push({ pattern, profile });
      } else {
        out[section].push(line.toLowerCase());
      }
    }
    return out;
  }

  function exportListText(settings) {
    const s = settings || {};
    const lines = ['# NorthShield site lists', '# Include (include-only mode sites)'];
    lines.push(...(s.includeSites || []));
    lines.push('# Exclude / whitelist (never block)');
    lines.push(...(s.whitelist || []), ...(s.excludeSites || []));
    lines.push('# Profiles (pattern: cosmetic=on/off,social=on/off,strict=on/off,popup=on/off,cookie=on/off)');
    const rev = { cosmetic: 'cosmetic', socialBlocker: 'social', cookieReject: 'cookie',
      antiAdblock: 'antiadblock', popupBlocker: 'popup', strict: 'strict' };
    for (const p of s.siteProfiles || []) {
      const pairs = Object.entries(p.profile || {})
        .filter(([k]) => rev[k]).map(([k, v]) => rev[k] + '=' + (v ? 'on' : 'off'));
      lines.push(p.pattern + ': ' + pairs.join(','));
    }
    return lines.join('\n') + '\n';
  }

  function addToList(list, pattern) {
    const entry = String(pattern || '').trim().toLowerCase();
    const arr = (list || []).map((x) => String(x).toLowerCase());
    return entry && !arr.includes(entry) ? arr.concat(entry) : arr;
  }

  return { normalizeHost, matchPattern, matchesAny, siteDecision, resolveProfile,
    parseListText, exportListText, addToList };
});
