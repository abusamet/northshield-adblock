// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldPopupGuard = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // Known ad redirector / popunder network domains (curated, original list).
  const AD_REDIRECTORS = [
    'popads.net', 'popcash.net', 'propellerads.com', 'adsterra.com',
    'exoclick.com', 'hilltopads.net', 'adcash.com', 'clickadu.com',
    'popmyads.com', 'ad-maven.com', 'richads.com', 'push.house',
    'onclickads.net', 'popunder.net', 'adreactor.com', 'trafficjunky.net',
    'juicyads.com', 'ero-advertising.com', 'plugrush.com', 'crakrevenue.com',
    'shorte.st', 'adf.ly', 'linkvertise.com', 'ouo.io', 'bc.vc'
  ];

  function hostOf(url) {
    const s = String(url || '');
    try {
      const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : 'https://' + s;
      return new URL(withScheme).hostname.toLowerCase();
    } catch (e) { return ''; }
  }
  function domainMatches(host, domain) {
    return host === domain || host.endsWith('.' + domain);
  }
  function isAdRedirector(url) {
    const host = hostOf(url);
    return !!host && AD_REDIRECTORS.some((d) => domainMatches(host, d));
  }
  function sameSite(a, b) {
    const ha = hostOf(a) || String(a || '').toLowerCase();
    const hb = hostOf(b) || String(b || '').toLowerCase();
    if (!ha || !hb) return false;
    const root = (h) => h.split('.').slice(-2).join('.');
    return root(ha) === root(hb);
  }

  // Decide whether a window.open / target=_blank navigation is a popup to block.
  // ctx: {url, openerHost, userGesture, gestureAgeMs, settings, whitelist,
  //       allowPopupsSites, recentPopupCount, windowFeatures}
  function shouldBlockPopup(ctx) {
    const c = ctx || {};
    const settings = c.settings || {};
    if (settings.popupBlocker === false) return { block: false, reason: 'disabled' };
    const opener = String(c.openerHost || '').toLowerCase().replace(/^www\./, '');
    const inList = (list) => (list || []).some((w) => domainMatches(opener, String(w).toLowerCase().replace(/^www\./, '')));
    if (inList(c.whitelist)) return { block: false, reason: 'whitelisted-site' };
    if (inList(c.allowPopupsSites)) return { block: false, reason: 'popups-allowed-site' };
    const url = String(c.url || '');
    if (!url || url === 'about:blank') {
      // Blank popups are the classic popunder shell; block unless real gesture.
      return c.userGesture && (c.gestureAgeMs == null || c.gestureAgeMs < 1000)
        ? { block: false, reason: 'gesture-blank' }
        : { block: true, reason: 'blank-popunder' };
    }
    if (isAdRedirector(url)) return { block: true, reason: 'ad-redirector' };
    if (sameSite(url, opener)) return { block: false, reason: 'same-site' };
    // New-tab spam: several cross-site opens in a burst.
    if ((c.recentPopupCount || 0) >= 2) return { block: true, reason: 'popup-burst' };
    if (!c.userGesture) return { block: true, reason: 'no-user-gesture' };
    if (c.gestureAgeMs != null && c.gestureAgeMs > 1500) return { block: true, reason: 'stale-gesture' };
    // Tiny/off-screen windows are popunders even with a gesture.
    const f = String(c.windowFeatures || '');
    const w = /width=(\d+)/.exec(f), h = /height=(\d+)/.exec(f);
    if ((w && +w[1] < 200) || (h && +h[1] < 200)) return { block: true, reason: 'tiny-window' };
    if (/left=-?\d{4,}|top=-?\d{4,}/.test(f)) return { block: true, reason: 'offscreen-window' };
    return { block: false, reason: 'user-gesture' };
  }

  // Redirect chain: a navigation that hops through known redirectors.
  function analyzeRedirectChain(urls) {
    const chain = (urls || []).filter(Boolean);
    const hops = chain.filter(isAdRedirector);
    return {
      length: chain.length,
      redirectorHops: hops,
      block: hops.length > 0,
      reason: hops.length ? 'ad-redirector-chain' : 'clean'
    };
  }

  function dnrRedirectorRules(startId) {
    return AD_REDIRECTORS.map((domain, i) => ({
      id: (startId || 300000) + i,
      priority: 20,
      action: { type: 'block' },
      condition: {
        urlFilter: '||' + domain + '^',
        resourceTypes: ['main_frame', 'sub_frame', 'script', 'xmlhttprequest', 'image']
      }
    }));
  }

  return { AD_REDIRECTORS, hostOf, isAdRedirector, sameSite, shouldBlockPopup,
    analyzeRedirectChain, dnrRedirectorRules };
});
