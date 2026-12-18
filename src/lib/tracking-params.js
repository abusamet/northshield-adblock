// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldTracking = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TRACKING_PARAMS = [
    'utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id',
    'fbclid','gclid','gclsrc','dclid','msclkid','twclid','ttclid','li_fat_id',
    'mc_cid','mc_eid','igshid','_ga','_gl','yclid','rb_clickid','s_cid',
    'vero_id','wickedid','oly_anon_id','oly_enc_id','__s','hsCtaTracking',
    'mkt_tok','trk','trkCampaign','sc_campaign','sc_medium','sc_source'
  ];
  const PREFIXES = ['utm_', 'pk_', 'mtm_', 'hsa_'];

  function isTrackingParam(name) {
    const n = String(name || '');
    return TRACKING_PARAMS.includes(n) || PREFIXES.some((p) => n.startsWith(p));
  }

  function stripTrackingParams(urlString) {
    let url;
    try { url = new URL(urlString); } catch (e) { return { url: urlString, removed: [] }; }
    const removed = [];
    for (const key of Array.from(url.searchParams.keys())) {
      if (isTrackingParam(key)) { removed.push(key); url.searchParams.delete(key); }
    }
    return { url: url.toString(), removed };
  }

  return { TRACKING_PARAMS, isTrackingParam, stripTrackingParams };
});
