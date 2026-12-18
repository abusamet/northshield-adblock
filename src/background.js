// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
'use strict';
// Chromium: service worker loads libs via importScripts. Firefox/Safari:
// background.scripts in the manifest already loaded them (see builds/).
if (typeof importScripts === 'function') {
  importScripts('lib/compat.js', 'lib/filter-parser.js', 'lib/storage.js',
    'lib/site-lists.js', 'lib/heuristics.js', 'lib/popup-guard.js');
}

async function getSettings() {
  const sync = await chrome.storage.sync.get('settings');
  const local = await chrome.storage.local.get('settings');
  return NorthShieldStorage.mergeSettings(sync.settings || local.settings || {});
}

async function rebuildDynamicRules() {
  const settings = await getSettings();
  const budget = NorthShieldStorage.effectiveRuleBudget(settings);
  let rules = [];
  // Whitelist / exclude: allow everything from those initiators (top priority).
  const excluded = [...(settings.whitelist || []), ...(settings.excludeSites || [])]
    .filter((p) => !p.includes('*'));
  excluded.forEach((host, i) => rules.push({
    id: 900000 + i, priority: 1000, action: { type: 'allowAllRequests' },
    condition: { urlFilter: '*', initiatorDomains: [host], resourceTypes: ['main_frame'] }
  }));
  // Include-only mode: allow all, then block rules only apply via static
  // rulesets being disabled and dynamic block rules scoped to included sites.
  const custom = NorthShieldFilter.parseFilterList(settings.customFilters || '');
  let customRules = NorthShieldFilter.filtersToDnrRules(custom.network, 100000, budget);
  if (settings.siteMode === 'include-only') {
    const included = (settings.includeSites || []).filter((p) => !p.includes('*'));
    customRules = customRules.map((r) => {
      r.condition.initiatorDomains = included;
      return r;
    });
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      disableRulesetIds: ['ads', 'trackers']
    }).catch(() => {});
    // Re-add curated protection as dynamic rules scoped to included sites is
    // beyond the dynamic cap for big lists; custom + strict + redirectors apply.
  } else {
    const enable = [], disable = [];
    (settings.rulesets.ads ? enable : disable).push('ads');
    (settings.rulesets.trackers ? enable : disable).push('trackers');
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: enable, disableRulesetIds: disable
    }).catch(() => {});
  }
  rules = rules.concat(customRules);
  // Subscriptions (cached filter text in local storage).
  const { subscriptionCache } = await chrome.storage.local.get('subscriptionCache');
  let nextId = 400000;
  for (const sub of settings.subscriptions || []) {
    if (!sub.enabled || !subscriptionCache || !subscriptionCache[sub.url]) continue;
    const parsed = NorthShieldFilter.parseFilterList(subscriptionCache[sub.url]);
    const subRules = NorthShieldFilter.filtersToDnrRules(
      parsed.network, nextId, Math.max(0, budget - rules.length));
    nextId += subRules.length + 1;
    rules = rules.concat(subRules);
  }
  // Popup redirector chain blocker.
  if (settings.popupBlocker !== false) {
    rules = rules.concat(NorthShieldPopupGuard.dnrRedirectorRules(300000));
  }
  // Strict sites: first-party tracker heuristics.
  let strictId = 200000;
  for (const host of settings.strictSites || []) {
    if (host.includes('*')) continue;
    const strict = NorthShieldHeuristics.strictRulesForSite(host, strictId);
    strictId += strict.length + 1;
    rules = rules.concat(strict);
  }
  rules = rules.slice(0, budget + excluded.length);
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existing.map((r) => r.id),
    addRules: rules
  }).catch((e) => console.warn('NorthShield dynamic rules', e));
  return rules.length;
}

async function bumpStats(hostname, kind) {
  const { stats } = await chrome.storage.local.get('stats');
  const s = stats || NorthShieldStorage.emptyStats();
  if (kind === 'popup') { s.totalPopups = (s.totalPopups || 0) + 1; }
  else NorthShieldStorage.recordBlocked(s, hostname, 1);
  await chrome.storage.local.set({ stats: s });
  return s;
}

if (chrome.declarativeNetRequest.onRuleMatchedDebug) {
  chrome.declarativeNetRequest.onRuleMatchedDebug.addListener(async (info) => {
    const tabId = info.request.tabId;
    let host = '';
    try { host = new URL(info.request.initiator || info.request.url).hostname; } catch (e) {}
    await bumpStats(host, 'block');
    const session = await chrome.storage.session.get('tabBlocked');
    const tabBlocked = session.tabBlocked || {};
    if (tabId >= 0) {
      tabBlocked[tabId] = (tabBlocked[tabId] || 0) + 1;
      await chrome.storage.session.set({ tabBlocked });
      chrome.action.setBadgeText({ tabId, text: String(tabBlocked[tabId]) }).catch(() => {});
      chrome.action.setBadgeBackgroundColor({ color: '#c9a227' }).catch(() => {});
    }
  });
}

// Redirect-chain guard: navigations to known ad redirectors.
chrome.webNavigation.onBeforeNavigate.addListener(async (details) => {
  if (details.frameId !== 0) return;
  const settings = await getSettings();
  if (settings.popupBlocker === false) return;
  if (NorthShieldPopupGuard.isAdRedirector(details.url)) {
    await bumpStats('', 'popup');
    if (settings.popupNotifications) {
      chrome.notifications.create({
        type: 'basic', iconUrl: '../assets/logo.svg',
        title: 'NorthShield', message: 'Blocked an ad redirector popup.'
      }).catch(() => {});
    }
  }
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === 'settings-changed') {
      sendResponse({ rules: await rebuildDynamicRules() });
    } else if (msg.type === 'popup-blocked') {
      const settings = await getSettings();
      await bumpStats(msg.host || '', 'popup');
      if (settings.popupNotifications) {
        chrome.notifications.create({
          type: 'basic', iconUrl: '../assets/logo.svg',
          title: 'NorthShield', message: 'Popup blocked (' + (msg.reason || 'guard') + ')'
        }).catch(() => {});
      }
      sendResponse({ ok: true });
    } else if (msg.type === 'cosmetic-hidden') {
      const { stats } = await chrome.storage.local.get('stats');
      const s = stats || NorthShieldStorage.emptyStats();
      s.totalCosmetic = (s.totalCosmetic || 0) + (msg.count || 0);
      await chrome.storage.local.set({ stats: s });
      sendResponse({ ok: true });
    } else if (msg.type === 'fetch-subscription') {
      try {
        const res = await fetch(msg.url);
        const text = await res.text();
        const { subscriptionCache } = await chrome.storage.local.get('subscriptionCache');
        const cache = subscriptionCache || {};
        cache[msg.url] = text.slice(0, 2000000);
        await chrome.storage.local.set({ subscriptionCache: cache });
        const parsed = NorthShieldFilter.parseFilterList(text);
        sendResponse({ ok: true, network: parsed.network.length, cosmetic: parsed.cosmetic.length });
        await rebuildDynamicRules();
      } catch (e) {
        sendResponse({ ok: false, error: String(e && e.message || e) });
      }
    } else if (msg.type === 'get-settings') {
      sendResponse({ settings: await getSettings() });
    }
  })();
  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url) return;
  if (command === 'pick-element') {
    chrome.tabs.sendMessage(tab.id, { type: 'start-picker' }).catch(() => {});
  } else if (command === 'toggle-site') {
    const settings = await getSettings();
    const host = NorthShieldStorage.normalizeHost(new URL(tab.url).hostname);
    settings.whitelist = NorthShieldStorage.toggleList(settings.whitelist, host);
    await chrome.storage.sync.set({ settings });
    await rebuildDynamicRules();
    chrome.tabs.reload(tab.id).catch(() => {});
  }
});

chrome.runtime.onInstalled.addListener(() => rebuildDynamicRules());
chrome.runtime.onStartup.addListener(() => rebuildDynamicRules());
