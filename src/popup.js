// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
'use strict';
const $ = (id) => document.getElementById(id);
let settings = NorthShieldStorage.mergeSettings({});
let host = '';
let tabId = null;

async function load() {
  const sync = await chrome.storage.sync.get('settings');
  const local = await chrome.storage.local.get(['settings', 'stats']);
  settings = NorthShieldStorage.mergeSettings(sync.settings || local.settings || {});
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab && tab.id;
  try { host = NorthShieldStorage.normalizeHost(new URL(tab.url).hostname); } catch (e) { host = ''; }
  const stats = local.stats || NorthShieldStorage.emptyStats();
  const session = await chrome.storage.session.get(['tabBlocked', 'tabPopups']);
  $('statHere').textContent = (session.tabBlocked && session.tabBlocked[tabId]) || 0;
  $('statTotal').textContent = stats.totalBlocked || 0;
  $('statPopups').textContent = stats.totalPopups || 0;
  render();
}

function render() {
  const lang = settings.language;
  const t = (k) => NorthShieldI18n.t(lang, k);
  document.body.classList.toggle('dark', !!settings.darkMode);
  const decision = NorthShieldSiteLists.siteDecision(settings, host);
  $('tagline').textContent = t('tagline');
  $('site').textContent = host || '—';
  $('power').classList.toggle('off', !decision.block);
  $('powerStatus').textContent = decision.block ? t('protected') : t('paused');
  $('lblHere').textContent = t('blockedHere');
  $('lblTotal').textContent = t('totalBlocked');
  $('lblPopups').textContent = t('popups');
  const whitelisted = NorthShieldSiteLists.matchesAny(host, settings.whitelist);
  $('btnWhitelist').textContent = whitelisted ? t('unwhitelist') : t('whitelist');
  $('btnInclude').textContent = t('include');
  $('btnExclude').textContent = t('exclude');
  $('btnPick').textContent = t('pick');
  $('btnOptions').textContent = t('options');
  $('lblAllowPopups').textContent = t('allowPopups');
  $('lblStrict').textContent = t('strict');
  $('lblPopupBlocker').textContent = t('popupBlocker');
  $('lblDark').textContent = t('dark');
  $('allowPopups').checked = NorthShieldSiteLists.matchesAny(host, settings.allowPopupsSites);
  $('strict').checked = NorthShieldSiteLists.matchesAny(host, settings.strictSites);
  $('popupBlocker').checked = settings.popupBlocker !== false;
  $('dark').checked = !!settings.darkMode;
  $('langBn').checked = lang === 'bn';
}

async function save() {
  await chrome.storage.sync.set({ settings });
  await chrome.runtime.sendMessage({ type: 'settings-changed' }).catch(() => {});
  render();
}

$('power').addEventListener('click', async () => {
  if (!host) return;
  settings.whitelist = NorthShieldStorage.toggleList(settings.whitelist, host);
  await save();
});
$('btnWhitelist').addEventListener('click', async () => {
  settings.whitelist = NorthShieldStorage.toggleList(settings.whitelist, host);
  await save();
});
$('btnInclude').addEventListener('click', async () => {
  settings.includeSites = NorthShieldSiteLists.addToList(settings.includeSites, host);
  await save();
});
$('btnExclude').addEventListener('click', async () => {
  settings.excludeSites = NorthShieldSiteLists.addToList(settings.excludeSites, host);
  await save();
});
$('allowPopups').addEventListener('change', async (e) => {
  settings.allowPopupsSites = e.target.checked
    ? NorthShieldSiteLists.addToList(settings.allowPopupsSites, host)
    : settings.allowPopupsSites.filter((h) => h !== host);
  await save();
});
$('strict').addEventListener('change', async (e) => {
  settings.strictSites = e.target.checked
    ? NorthShieldSiteLists.addToList(settings.strictSites, host)
    : settings.strictSites.filter((h) => h !== host);
  await save();
});
$('popupBlocker').addEventListener('change', async (e) => { settings.popupBlocker = e.target.checked; await save(); });
$('dark').addEventListener('change', async (e) => { settings.darkMode = e.target.checked; await save(); });
$('langBn').addEventListener('change', async (e) => { settings.language = e.target.checked ? 'bn' : 'en'; await save(); });
$('btnPick').addEventListener('click', async () => {
  if (tabId != null) await chrome.tabs.sendMessage(tabId, { type: 'start-picker' }).catch(() => {});
  window.close();
});
$('btnOptions').addEventListener('click', () => chrome.runtime.openOptionsPage());

load();
