// SPDX-License-Identifier: MIT
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Filter = require('../src/lib/filter-parser');
const Cosmetic = require('../src/lib/cosmetic');
const Tracking = require('../src/lib/tracking-params');
const Heuristics = require('../src/lib/heuristics');
const Storage = require('../src/lib/storage');
const Popup = require('../src/lib/popup-guard');
const Sites = require('../src/lib/site-lists');
const I18n = require('../src/lib/i18n');
const root = path.join(__dirname, '..');

// --- filter parser ---
test('parses ||domain^ block rule', () => {
  const f = Filter.parseFilterLine('||ads.example.com^');
  assert.equal(f.kind, 'network'); assert.equal(f.domain, 'ads.example.com');
  assert.equal(f.exception, false);
});
test('parses exception and options', () => {
  const f = Filter.parseFilterLine('@@||good.example.com^$third-party,script');
  assert.equal(f.exception, true);
  assert.equal(f.options.thirdParty, true);
  assert.deepEqual(f.options.resourceTypes, ['script']);
});
test('parses cosmetic + exception cosmetic', () => {
  assert.deepEqual(Filter.parseFilterLine('example.com##.ad-box').selector, '.ad-box');
  assert.equal(Filter.parseFilterLine('example.com#@#.ad-box').exception, true);
  assert.deepEqual(Filter.parseFilterLine('##.banner').domains, []);
});
test('comments and headers ignored, invalid collected', () => {
  const r = Filter.parseFilterList('! comment\n[Adblock]\n||a.com^\n');
  assert.equal(r.network.length, 1); assert.equal(r.invalid.length, 0);
});
test('toDnrRule maps exception to allow with high priority', () => {
  const rule = Filter.toDnrRule(Filter.parseFilterLine('@@||good.com^'), 7);
  assert.equal(rule.action.type, 'allow'); assert.equal(rule.priority, 100); assert.equal(rule.id, 7);
});
test('filtersToDnrRules respects budget', () => {
  const filters = Filter.parseFilterList('||a.com^\n||b.com^\n||c.com^').network;
  assert.equal(Filter.filtersToDnrRules(filters, 1, 2).length, 2);
});
test('cosmeticForHost honours domains and exceptions', () => {
  const list = Filter.parseFilterList('##.ad\nexample.com#@#.ad\nother.com##.promo').cosmetic;
  assert.deepEqual(Filter.cosmeticForHost(list, 'example.com'), []);
  assert.deepEqual(Filter.cosmeticForHost(list, 'site.test'), ['.ad']);
});

// --- cosmetic ---
test('selectorsFor toggles social/cookie/anti-adblock', () => {
  assert.ok(!Cosmetic.selectorsFor({}).some((s) => s.includes('fb-like')));
  assert.ok(Cosmetic.selectorsFor({ socialBlocker: true }).some((s) => s.includes('fb-like')));
  assert.ok(Cosmetic.selectorsFor({ cookieReject: true }).some((s) => s.includes('onetrust')));
});
test('reject/dismiss text EN+BN', () => {
  assert.ok(Cosmetic.isRejectText('Reject all'));
  assert.ok(Cosmetic.isRejectText('শুধু প্রয়োজনীয়'));
  assert.ok(!Cosmetic.isRejectText('Accept all'));
  assert.ok(Cosmetic.isDismissText('Close'));
});
test('selector validation rejects injection', () => {
  assert.ok(Cosmetic.isValidSelector('.ad > div'));
  assert.ok(!Cosmetic.isValidSelector('x{display:none}'));
});

// --- tracking params ---
test('strips utm/fbclid/gclid, keeps real params', () => {
  const r = Tracking.stripTrackingParams('https://shop.example/p?id=9&utm_source=fb&fbclid=abc&gclid=xyz');
  assert.equal(r.url, 'https://shop.example/p?id=9');
  assert.deepEqual(r.removed.sort(), ['fbclid', 'gclid', 'utm_source']);
});
test('invalid URL passes through', () => {
  assert.equal(Tracking.stripTrackingParams('not a url').removed.length, 0);
});

// --- heuristics ---
test('tracker path heuristics', () => {
  assert.ok(Heuristics.isTrackerPath('https://site.example/collect?v=1'));
  assert.ok(Heuristics.isTrackerPath('https://site.example/gtag/js?id=1'));
  assert.ok(!Heuristics.isTrackerPath('https://site.example/products'));
});
test('CNAME suspect labels flagged, apex not', () => {
  assert.ok(Heuristics.cnameSuspect('metrics.example.com'));
  assert.equal(Heuristics.cnameSuspect('example.com'), null);
  assert.equal(Heuristics.cnameSuspect('www.example.com'), null);
});
test('strict rules scoped to initiator', () => {
  const rules = Heuristics.strictRulesForSite('news.example', 5);
  assert.ok(rules.length > 5);
  assert.deepEqual(rules[0].condition.initiatorDomains, ['news.example']);
});

// --- storage ---
test('settings merge defaults + whitelist toggle', () => {
  const s = Storage.mergeSettings({ darkMode: true });
  assert.equal(s.darkMode, true); assert.equal(s.cosmetic, true);
  assert.deepEqual(Storage.toggleList([], 'www.Example.com'), ['example.com']);
  assert.deepEqual(Storage.toggleList(['example.com'], 'example.com'), []);
});
test('performance mode caps budget', () => {
  assert.ok(Storage.effectiveRuleBudget({ performanceMode: true, ruleBudget: 9000 }) <= 2000);
});
test('stats recording + export/import roundtrip', () => {
  const stats = Storage.recordBlocked(Storage.emptyStats(), 'a.com', 3, '2026-12-19');
  assert.equal(stats.totalBlocked, 3); assert.equal(stats.byDomain['a.com'], 3);
  const json = Storage.exportSettings({ darkMode: true });
  assert.equal(Storage.importSettings(json).darkMode, true);
  assert.throws(() => Storage.importSettings('{"app":"other"}'));
});

// --- popup guard ---
test('blocks no-gesture cross-site popup', () => {
  assert.ok(Popup.shouldBlockPopup({ url: 'https://ads.example/x', openerHost: 'news.example', userGesture: false }).block);
});
test('allows same-site and gesture popups', () => {
  assert.ok(!Popup.shouldBlockPopup({ url: 'https://news.example/help', openerHost: 'news.example', userGesture: false }).block);
  assert.ok(!Popup.shouldBlockPopup({ url: 'https://other.example/', openerHost: 'news.example', userGesture: true, gestureAgeMs: 100 }).block);
});
test('blocks redirectors, blank popunder, burst, tiny window', () => {
  assert.equal(Popup.shouldBlockPopup({ url: 'https://popads.net/x', openerHost: 'a.com', userGesture: true, gestureAgeMs: 0 }).reason, 'ad-redirector');
  assert.equal(Popup.shouldBlockPopup({ url: '', openerHost: 'a.com', userGesture: false }).reason, 'blank-popunder');
  assert.equal(Popup.shouldBlockPopup({ url: 'https://x.example/', openerHost: 'a.com', userGesture: true, gestureAgeMs: 0, recentPopupCount: 3 }).reason, 'popup-burst');
  assert.equal(Popup.shouldBlockPopup({ url: 'https://x.example/', openerHost: 'a.com', userGesture: true, gestureAgeMs: 0, windowFeatures: 'width=100,height=100' }).reason, 'tiny-window');
});
test('per-site allow popups + whitelist win', () => {
  assert.ok(!Popup.shouldBlockPopup({ url: 'https://popads.net/', openerHost: 'bank.example', allowPopupsSites: ['bank.example'] }).block);
  assert.ok(!Popup.shouldBlockPopup({ url: 'https://popads.net/', openerHost: 'a.com', settings: { popupBlocker: false } }).block);
});
test('redirect chain analysis', () => {
  assert.ok(Popup.analyzeRedirectChain(['https://a.com', 'https://adf.ly/x', 'https://b.com']).block);
  assert.ok(!Popup.analyzeRedirectChain(['https://a.com', 'https://b.com']).block);
  assert.ok(Popup.dnrRedirectorRules(1).length === Popup.AD_REDIRECTORS.length);
});

// --- site lists ---
test('wildcard pattern matching', () => {
  assert.ok(Sites.matchPattern('news.example.com', 'example.com'));
  assert.ok(Sites.matchPattern('example.com', 'example.com'));
  assert.ok(Sites.matchPattern('news.example.com', '*.example.com'));
  assert.ok(!Sites.matchPattern('example.com', '*.example.com'));
  assert.ok(Sites.matchPattern('a.b.example.com', 'a.*.example.com'));
  assert.ok(!Sites.matchPattern('a.example.com', '=example.com'));
  assert.ok(Sites.matchPattern('example.com', '=example.com'));
});
test('include-only mode + exclude wins', () => {
  const s = { siteMode: 'include-only', includeSites: ['*.news.example'], excludeSites: ['safe.news.example'] };
  assert.ok(Sites.siteDecision(s, 'www.news.example').block === false); // www normalised, apex of *.news.example? host news.example
  assert.ok(Sites.siteDecision(s, 'daily.news.example').block);
  assert.ok(!Sites.siteDecision(s, 'safe.news.example').block);
  assert.ok(!Sites.siteDecision(s, 'other.com').block);
  assert.ok(Sites.siteDecision({ siteMode: 'all' }, 'other.com').block);
});
test('per-site profile resolution', () => {
  const s = { cosmetic: true, siteProfiles: [{ pattern: '*.news.example', profile: { cosmetic: false, strict: true } }] };
  const p = Sites.resolveProfile(s, 'daily.news.example');
  assert.equal(p.cosmetic, false); assert.equal(p.strict, true);
  assert.equal(Sites.resolveProfile(s, 'other.com').cosmetic, true);
});
test('site list import/export roundtrip', () => {
  const text = '# Include\n*.news.example\n# Exclude\nbank.example\n# Profiles\n*.news.example: strict=on,cosmetic=off\n';
  const parsed = Sites.parseListText(text);
  assert.deepEqual(parsed.include, ['*.news.example']);
  assert.deepEqual(parsed.exclude, ['bank.example']);
  assert.equal(parsed.profiles[0].profile.strict, true);
  assert.equal(parsed.profiles[0].profile.cosmetic, false);
  const exported = Sites.exportListText({ includeSites: parsed.include, excludeSites: parsed.exclude, siteProfiles: parsed.profiles });
  assert.deepEqual(Sites.parseListText(exported), parsed);
});

// --- i18n + manifest + rulesets ---
test('i18n EN/BN with fallback', () => {
  assert.equal(I18n.t('bn', 'protected'), 'সুরক্ষিত');
  assert.equal(I18n.t('xx', 'protected'), 'Protected');
});
test('manifest is valid MV3 with rulesets', () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(m.manifest_version, 3);
  assert.ok(m.permissions.includes('declarativeNetRequest'));
  for (const rs of m.declarative_net_request.rule_resources) {
    const rules = JSON.parse(fs.readFileSync(path.join(root, rs.path), 'utf8'));
    assert.ok(rules.length > 10);
    const ids = new Set(rules.map((r) => r.id));
    assert.equal(ids.size, rules.length, 'unique rule ids');
    for (const r of rules) assert.ok(r.condition.urlFilter.startsWith('||'));
  }
});
test('no network calls in content/popup code', () => {
  for (const f of ['src/content.js', 'src/popup.js', 'src/page-guard.js']) {
    assert.ok(!/fetch\(|XMLHttpRequest/.test(fs.readFileSync(path.join(root, f), 'utf8')), f);
  }
});
