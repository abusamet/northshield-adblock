// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldFilter = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RESOURCE_TYPES = ['script','image','stylesheet','xmlhttprequest','sub_frame','media','font','object','ping','websocket','other'];

  function parseOptions(raw) {
    const options = { thirdParty: null, resourceTypes: [], domain: null, important: false };
    if (!raw) return options;
    for (const part of raw.split(',')) {
      const opt = part.trim().toLowerCase();
      if (opt === 'third-party' || opt === '3p') options.thirdParty = true;
      else if (opt === '~third-party' || opt === 'first-party' || opt === '1p') options.thirdParty = false;
      else if (opt === 'important') options.important = true;
      else if (opt.startsWith('domain=')) options.domain = opt.slice(7).split('|').filter(Boolean);
      else if (RESOURCE_TYPES.includes(opt)) options.resourceTypes.push(opt);
      else if (opt === 'xhr') options.resourceTypes.push('xmlhttprequest');
      else if (opt === 'subdocument') options.resourceTypes.push('sub_frame');
    }
    return options;
  }

  // ABP-style subset: ||domain^, @@||domain^, |https://..., *wild*, ##.selector,
  // domain##.selector, domain#@#.selector (exception), trailing $options.
  function parseFilterLine(line) {
    const raw = String(line || '').trim();
    if (!raw || raw.startsWith('!') || raw.startsWith('[')) return null;
    const cosmetic = raw.match(/^([^#]*)#(#+|@#)(.+)$/);
    if (cosmetic && !raw.startsWith('||')) {
      const domains = cosmetic[1] ? cosmetic[1].split(',').map((d) => d.trim().toLowerCase()).filter(Boolean) : [];
      return { kind: 'cosmetic', exception: cosmetic[2] === '@#', domains, selector: cosmetic[3].trim(), raw };
    }
    let body = raw;
    let exception = false;
    if (body.startsWith('@@')) { exception = true; body = body.slice(2); }
    let optionsRaw = '';
    const dollar = body.lastIndexOf('$');
    if (dollar > 0) { optionsRaw = body.slice(dollar + 1); body = body.slice(0, dollar); }
    const options = parseOptions(optionsRaw);
    let domain = null;
    if (body.startsWith('||')) {
      const m = body.slice(2).match(/^([a-z0-9.-]+)/i);
      if (m) domain = m[1].toLowerCase().replace(/^\.+|\.+$/g, '');
    }
    return { kind: 'network', exception, pattern: body, domain, options, raw };
  }

  function parseFilterList(text) {
    const out = { network: [], cosmetic: [], invalid: [] };
    for (const line of String(text || '').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('!') || trimmed.startsWith('[')) continue;
      const parsed = parseFilterLine(trimmed);
      if (!parsed || (parsed.kind === 'network' && !parsed.pattern) || (parsed.kind === 'cosmetic' && !parsed.selector)) {
        out.invalid.push(trimmed);
      } else out[parsed.kind].push(parsed);
    }
    return out;
  }

  function patternToUrlFilter(pattern) {
    // DNR urlFilter already uses ||, |, *, ^ anchors close to ABP syntax.
    return pattern;
  }

  function toDnrRule(filter, id) {
    if (!filter || filter.kind !== 'network') return null;
    const condition = { urlFilter: patternToUrlFilter(filter.pattern) };
    const types = filter.options.resourceTypes.length
      ? filter.options.resourceTypes
      : RESOURCE_TYPES.filter((t) => t !== 'other');
    condition.resourceTypes = types;
    if (filter.options.thirdParty === true) condition.domainType = 'thirdParty';
    if (filter.options.thirdParty === false) condition.domainType = 'firstParty';
    if (filter.options.domain) {
      const include = filter.options.domain.filter((d) => !d.startsWith('~'));
      const exclude = filter.options.domain.filter((d) => d.startsWith('~')).map((d) => d.slice(1));
      if (include.length) condition.initiatorDomains = include;
      if (exclude.length) condition.excludedInitiatorDomains = exclude;
    }
    return {
      id,
      priority: filter.exception ? 100 : (filter.options.important ? 50 : 1),
      action: { type: filter.exception ? 'allow' : 'block' },
      condition
    };
  }

  function filtersToDnrRules(filters, startId, budget) {
    const rules = [];
    let id = startId || 100000;
    for (const filter of filters) {
      if (budget && rules.length >= budget) break;
      const rule = toDnrRule(filter, id++);
      if (rule) rules.push(rule);
    }
    return rules;
  }

  function domainMatches(hostname, domain) {
    const host = String(hostname || '').toLowerCase();
    const dom = String(domain || '').toLowerCase();
    return host === dom || host.endsWith('.' + dom);
  }

  function cosmeticForHost(cosmeticFilters, hostname) {
    const hide = [];
    const unhide = new Set();
    for (const f of cosmeticFilters || []) {
      const applies = !f.domains.length || f.domains.some((d) =>
        d.startsWith('~') ? !domainMatches(hostname, d.slice(1)) : domainMatches(hostname, d));
      if (!applies) continue;
      if (f.exception) unhide.add(f.selector); else hide.push(f.selector);
    }
    return hide.filter((s) => !unhide.has(s));
  }

  return { RESOURCE_TYPES, parseOptions, parseFilterLine, parseFilterList, toDnrRule, filtersToDnrRules, domainMatches, cosmeticForHost };
});
