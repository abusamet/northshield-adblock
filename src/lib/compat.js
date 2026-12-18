// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
// Cross-browser compatibility shim: one codebase for Chromium, Firefox, Safari.
// Chromium exposes promise-based `chrome.*`; Firefox exposes promise-based
// `browser.*` (and a `chrome.*` alias); Safari exposes `browser.*`/`chrome.*`.
// NorthShield code uses `chrome.*` with await, so we alias whichever namespace
// exists onto both names and expose capability flags for honest fallbacks.
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NorthShieldCompat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  function detect(env) {
    const g = env || root || {};
    const ua = (g.navigator && g.navigator.userAgent) || '';
    const hasBrowser = typeof g.browser !== 'undefined' && !!(g.browser && g.browser.runtime);
    const hasChrome = typeof g.chrome !== 'undefined' && !!(g.chrome && g.chrome.runtime);
    let family = 'chromium';
    if (/Firefox\//.test(ua)) family = 'firefox';
    else if (/Safari\//.test(ua) && !/Chrom(e|ium)\//.test(ua)) family = 'safari';
    else if (/Edg\//.test(ua)) family = 'edge';
    else if (/OPR\//.test(ua)) family = 'opera';
    else if (g.navigator && g.navigator.brave) family = 'brave';
    return { family, hasBrowser, hasChrome, userAgent: ua };
  }

  // Alias namespaces so `chrome.*` and `browser.*` both work everywhere.
  function install(env) {
    const g = env || root;
    if (!g) return null;
    const info = detect(g);
    const api = (info.hasBrowser && g.browser) || (info.hasChrome && g.chrome) || null;
    if (api) {
      if (!info.hasChrome) { try { g.chrome = api; } catch (e) { /* read-only global */ } }
      if (!info.hasBrowser) { try { g.browser = api; } catch (e) { /* read-only global */ } }
    }
    return api;
  }

  const info = detect(root);
  const api = install(root);

  // Capability flags — features degrade honestly instead of throwing.
  function capabilities(env) {
    const g = env || root || {};
    const a = g.browser || g.chrome || {};
    const dnr = a.declarativeNetRequest || {};
    return {
      declarativeNetRequest: typeof dnr.updateDynamicRules === 'function',
      // Chrome-only debug event; Firefox/Safari do not deliver it.
      ruleMatchedDebug: !!(dnr.onRuleMatchedDebug &&
        typeof dnr.onRuleMatchedDebug.addListener === 'function'),
      // Firefox keeps blocking webRequest for MV2-style extensions; NorthShield
      // ships MV3 DNR everywhere and only documents webRequest as a fallback.
      blockingWebRequest: !!(a.webRequest &&
        typeof a.webRequest.onBeforeRequest === 'object'),
      sessionStorage: !!(a.storage && a.storage.session),
      serviceWorkerBackground: typeof (g && g.importScripts) === 'function',
      notifications: !!(a.notifications && typeof a.notifications.create === 'function'),
    };
  }

  return { detect, install, capabilities, api, family: info.family };
});
