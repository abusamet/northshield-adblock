// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
'use strict';
const $ = (id) => document.getElementById(id);
let settings = NorthShieldStorage.mergeSettings({});

async function load() {
  const sync = await chrome.storage.sync.get('settings');
  const local = await chrome.storage.local.get(['settings', 'stats']);
  settings = NorthShieldStorage.mergeSettings(sync.settings || local.settings || {});
  render(local.stats || NorthShieldStorage.emptyStats());
}
async function save() {
  await chrome.storage.sync.set({ settings });
  await chrome.runtime.sendMessage({ type: 'settings-changed' }).catch(() => {});
  document.body.classList.toggle('dark', !!settings.darkMode);
}
function bindToggle(id, get, set) {
  const el = $(id);
  el.checked = get();
  el.addEventListener('change', async () => { set(el.checked); await save(); });
}
function render(stats) {
  document.body.classList.toggle('dark', !!settings.darkMode);
  $('statTotal').textContent = stats.totalBlocked || 0;
  $('statCosmetic').textContent = stats.totalCosmetic || 0;
  $('statPopups').textContent = stats.totalPopups || 0;
  const days = Object.keys(stats.byDay || {}).sort().slice(-14);
  const max = Math.max(1, ...days.map((d) => stats.byDay[d]));
  $('chart').innerHTML = days.map((d) =>
    '<div class="bar" title="' + d + ': ' + stats.byDay[d] + '" style="height:' +
    Math.max(4, Math.round(stats.byDay[d] / max * 100)) + '%"></div>').join('') ||
    '<p class="muted">No data yet — browse a little.</p>';
  const top = Object.entries(stats.byDomain || {}).sort((a, b) => b[1] - a[1]).slice(0, 5);
  $('topDomains').textContent = top.length
    ? 'Top sites: ' + top.map(([d, n]) => d + ' (' + n + ')').join(' · ') : '';

  bindToggle('rulesetAds', () => settings.rulesets.ads, (v) => settings.rulesets.ads = v);
  bindToggle('rulesetTrackers', () => settings.rulesets.trackers, (v) => settings.rulesets.trackers = v);
  bindToggle('cosmetic', () => settings.cosmetic, (v) => settings.cosmetic = v);
  bindToggle('social', () => settings.socialBlocker, (v) => settings.socialBlocker = v);
  bindToggle('cookie', () => settings.cookieReject, (v) => settings.cookieReject = v);
  bindToggle('antiAdblock', () => settings.antiAdblock, (v) => settings.antiAdblock = v);
  bindToggle('stripParams', () => settings.stripTrackingParams, (v) => settings.stripTrackingParams = v);
  bindToggle('popupBlocker', () => settings.popupBlocker !== false, (v) => settings.popupBlocker = v);
  bindToggle('popupNotify', () => !!settings.popupNotifications, (v) => settings.popupNotifications = v);
  bindToggle('perf', () => !!settings.performanceMode, (v) => settings.performanceMode = v);
  bindToggle('dark', () => !!settings.darkMode, (v) => settings.darkMode = v);
  $('language').value = settings.language;
  $('language').addEventListener('change', async (e) => { settings.language = e.target.value; await save(); });

  $('siteMode').value = settings.siteMode;
  $('includeSites').value = (settings.includeSites || []).join('\n');
  $('excludeSites').value = [...(settings.whitelist || []), ...(settings.excludeSites || [])].join('\n');
  $('siteProfiles').value = NorthShieldSiteLists.exportListText(settings)
    .split('# Profiles')[1]?.split('\n').slice(1).join('\n').trim() || '';
  $('customFilters').value = settings.customFilters || '';
  renderSubs();
}
function renderSubs() {
  $('subList').innerHTML = (settings.subscriptions || []).map((s, i) =>
    '<div class="list-item"><span>' + s.url + ' <span class="pill' + (s.enabled ? '' : ' off') + '">' +
    (s.enabled ? 'on' : 'off') + '</span></span>' +
    '<span><button class="btn btn-ghost" data-sub-toggle="' + i + '">Toggle</button> ' +
    '<button class="btn btn-ghost" data-sub-remove="' + i + '">Remove</button></span></div>').join('') ||
    '<p class="muted">No subscriptions yet.</p>';
  document.querySelectorAll('[data-sub-toggle]').forEach((b) => b.addEventListener('click', async () => {
    const s = settings.subscriptions[+b.dataset.subToggle];
    s.enabled = !s.enabled; await save(); renderSubs();
  }));
  document.querySelectorAll('[data-sub-remove]').forEach((b) => b.addEventListener('click', async () => {
    settings.subscriptions.splice(+b.dataset.subRemove, 1); await save(); renderSubs();
  }));
}
function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

$('btnSaveSites').addEventListener('click', async () => {
  settings.siteMode = $('siteMode').value;
  settings.includeSites = $('includeSites').value.split(/\n/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  settings.excludeSites = $('excludeSites').value.split(/\n/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  settings.whitelist = [];
  settings.siteProfiles = NorthShieldSiteLists.parseListText(
    '# Profiles\n' + $('siteProfiles').value).profiles;
  await save();
});
$('btnExportSites').addEventListener('click', () =>
  download('northshield-site-lists.txt', NorthShieldSiteLists.exportListText(settings)));
$('btnImportSites').addEventListener('click', () => $('fileSites').click());
$('fileSites').addEventListener('change', async (e) => {
  const text = await e.target.files[0].text();
  const parsed = NorthShieldSiteLists.parseListText(text);
  settings.includeSites = parsed.include;
  settings.excludeSites = parsed.exclude;
  settings.siteProfiles = parsed.profiles;
  await save(); load();
});
$('btnSaveCustom').addEventListener('click', async () => {
  settings.customFilters = $('customFilters').value;
  const parsed = NorthShieldFilter.parseFilterList(settings.customFilters);
  $('customStatus').textContent = parsed.network.length + ' network + ' +
    parsed.cosmetic.length + ' cosmetic filters' +
    (parsed.invalid.length ? ' · ' + parsed.invalid.length + ' invalid lines ignored' : '');
  await save();
});
$('btnAddSub').addEventListener('click', async () => {
  const url = $('subUrl').value.trim();
  if (!/^https:\/\//.test(url)) { alert('Subscription URL must start with https://'); return; }
  const origin = new URL(url).origin + '/*';
  const granted = await chrome.permissions.request({ origins: [origin] }).catch(() => false);
  if (!granted) { alert('Permission denied — subscription not added.'); return; }
  const res = await chrome.runtime.sendMessage({ type: 'fetch-subscription', url });
  if (!res || !res.ok) { alert('Fetch failed: ' + (res && res.error)); return; }
  settings.subscriptions = [...(settings.subscriptions || []),
    { url, enabled: true, lastUpdated: Date.now(), ruleCount: res.network }];
  await save(); renderSubs();
});
$('btnExport').addEventListener('click', () =>
  download('northshield-settings.json', NorthShieldStorage.exportSettings(settings)));
$('btnImport').addEventListener('click', () => $('fileImport').click());
$('fileImport').addEventListener('change', async (e) => {
  try {
    settings = NorthShieldStorage.importSettings(await e.target.files[0].text());
    await save(); load();
    $('backupStatus').textContent = 'Settings imported.';
  } catch (err) { $('backupStatus').textContent = 'Import failed: ' + err.message; }
});
$('btnClearStats').addEventListener('click', async () => {
  await chrome.storage.local.set({ stats: NorthShieldStorage.emptyStats() });
  load();
});
load();
