// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldCosmetic = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const AD_SELECTORS = [
    'ins.adsbygoogle', '.adsbygoogle', '[id^="google_ads_"]', '[id^="div-gpt-ad"]',
    '.ad-banner', '.ad-container', '.ad-slot', '.advertisement', '.adsbox',
    '[class*="taboola"]', '[id*="taboola"]', '.OUTBRAIN', '[class*="outbrain"]',
    'iframe[src*="doubleclick"]', 'iframe[src*="googlesyndication"]',
    'iframe[src*="amazon-adsystem"]', '[data-ad-slot]', '[data-ad-client]',
    '.sponsored-content', '.promoted-content', 'div[aria-label="Advertisement"]'
  ];
  const SOCIAL_SELECTORS = [
    '.fb-like', '.fb-share-button', '.fb-comments', 'iframe[src*="facebook.com/plugins"]',
    '.twitter-share-button', 'iframe[src*="platform.twitter.com"]',
    '.IN-widget', 'iframe[src*="platform.linkedin.com"]',
    '.g-plusone', '[class*="sharethis"]', '[class*="addthis"]', '.pinterest-widget'
  ];
  const COOKIE_SELECTORS = [
    '#onetrust-banner-sdk', '#onetrust-consent-sdk', '.cc-window', '#cookie-banner',
    '.cookie-consent', '[id*="cookie-consent"]', '[class*="cookie-notice"]',
    '#CybotCookiebotDialog', '.qc-cmp2-container', '#didomi-host'
  ];
  const ANTI_ADBLOCK_SELECTORS = [
    '[class*="adblock-wall"]', '[id*="adblock-wall"]', '[class*="adblock-modal"]',
    '[class*="anti-adblock"]', '[id*="anti-adblock"]', '.adblock-overlay',
    '[class*="please-disable"]', '[class*="whitelist-modal"]'
  ];
  const REJECT_TEXTS = [
    'reject all', 'reject', 'decline all', 'decline', 'only necessary',
    'necessary only', 'essential only', 'refuse', 'disagree',
    'সব প্রত্যাখ্যান', 'প্রত্যাখ্যান', 'শুধু প্রয়োজনীয়'
  ];
  const DISMISS_TEXTS = ['close', 'dismiss', 'no thanks', 'continue', 'বন্ধ করুন', 'ধন্যবাদ না'];

  function selectorsFor(settings) {
    const s = settings || {};
    let out = [];
    if (s.cosmetic !== false) out = out.concat(AD_SELECTORS);
    if (s.socialBlocker) out = out.concat(SOCIAL_SELECTORS);
    if (s.cookieReject) out = out.concat(COOKIE_SELECTORS);
    if (s.antiAdblock) out = out.concat(ANTI_ADBLOCK_SELECTORS);
    return out;
  }

  function isRejectText(text) {
    const t = String(text || '').trim().toLowerCase();
    return REJECT_TEXTS.some((r) => t === r || t.startsWith(r + ' ') || t.endsWith(' ' + r));
  }
  function isDismissText(text) {
    const t = String(text || '').trim().toLowerCase();
    return DISMISS_TEXTS.includes(t);
  }

  // Build a stable-ish selector for the element picker.
  function selectorForElement(el) {
    if (!el || !el.tagName) return '';
    if (el.id && /^[A-Za-z][\w-]*$/.test(el.id)) return '#' + el.id;
    const parts = [];
    let node = el;
    while (node && node.tagName && node.tagName !== 'BODY' && parts.length < 4) {
      let part = node.tagName.toLowerCase();
      const classes = Array.from(node.classList || [])
        .filter((c) => /^[A-Za-z][\w-]*$/.test(c) && !/^(active|hover|focus|open|show)$/.test(c))
        .slice(0, 2);
      if (classes.length) part += '.' + classes.join('.');
      const parent = node.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
        if (siblings.length > 1) part += ':nth-of-type(' + (siblings.indexOf(node) + 1) + ')';
      }
      parts.unshift(part);
      node = parent;
    }
    return parts.join(' > ');
  }

  function isValidSelector(selector) {
    if (!selector || typeof selector !== 'string' || selector.length > 500) return false;
    if (/[{};]/.test(selector)) return false;
    return true;
  }

  return { AD_SELECTORS, SOCIAL_SELECTORS, COOKIE_SELECTORS, ANTI_ADBLOCK_SELECTORS,
    REJECT_TEXTS, selectorsFor, isRejectText, isDismissText, selectorForElement, isValidSelector };
});
