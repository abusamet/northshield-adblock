// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
// Runs in the page context: guards window.open against popups/popunders.
// Decision logic mirrors src/lib/popup-guard.js (page context cannot import
// extension libs). Config arrives via a DOM dataset set by content.js.
(function () {
  'use strict';
  if (window.__northshieldGuard) return;
  window.__northshieldGuard = true;
  const REDIRECTORS = ['popads.net','popcash.net','propellerads.com','adsterra.com',
    'exoclick.com','hilltopads.net','adcash.com','clickadu.com','popmyads.com',
    'ad-maven.com','richads.com','onclickads.net','popunder.net','trafficjunky.net',
    'juicyads.com','plugrush.com','shorte.st','adf.ly','linkvertise.com','ouo.io'];
  let lastGesture = 0;
  let recentOpens = [];
  ['click', 'keydown', 'touchend'].forEach((ev) =>
    window.addEventListener(ev, () => { lastGesture = Date.now(); }, true));

  function config() {
    try { return JSON.parse(document.documentElement.dataset.northshield || '{}'); }
    catch (e) { return {}; }
  }
  function report(reason, url) {
    window.postMessage({ source: 'northshield', type: 'popup-blocked', reason, url: String(url || '') }, '*');
  }
  const nativeOpen = window.open;
  window.open = function (url, target, features) {
    const cfg = config();
    if (cfg.popupBlocker === false || cfg.allowed) return nativeOpen.apply(window, arguments);
    const now = Date.now();
    recentOpens = recentOpens.filter((t) => now - t < 3000);
    const gestureAge = lastGesture ? now - lastGesture : null;
    const urlStr = String(url || '');
    let host = '';
    try { host = new URL(urlStr, location.href).hostname.toLowerCase(); } catch (e) {}
    const isRedirector = REDIRECTORS.some((d) => host === d || host.endsWith('.' + d));
    const sameSite = host && host.split('.').slice(-2).join('.') ===
      location.hostname.split('.').slice(-2).join('.');
    let block = null;
    if (isRedirector) block = 'ad-redirector';
    else if (!urlStr || urlStr === 'about:blank') {
      if (!(gestureAge !== null && gestureAge < 1000)) block = 'blank-popunder';
    } else if (!sameSite && recentOpens.length >= 2) block = 'popup-burst';
    else if (!sameSite && gestureAge === null) block = 'no-user-gesture';
    else if (!sameSite && gestureAge > 1500) block = 'stale-gesture';
    else {
      const f = String(features || '');
      const w = /width=(\d+)/.exec(f), h = /height=(\d+)/.exec(f);
      if ((w && +w[1] < 200) || (h && +h[1] < 200)) block = 'tiny-window';
      if (/left=-?\d{4,}|top=-?\d{4,}/.test(f)) block = 'offscreen-window';
    }
    if (block) { report(block, urlStr); return null; }
    recentOpens.push(now);
    return nativeOpen.apply(window, arguments);
  };
})();
