// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
'use strict';
(async function () {
  const host = NorthShieldStorage.normalizeHost(location.hostname);
  const { settings: syncSettings } = await chrome.storage.sync.get('settings');
  const { settings: localSettings } = await chrome.storage.local.get('settings');
  const base = NorthShieldStorage.mergeSettings(syncSettings || localSettings || {});
  const settings = NorthShieldSiteLists.resolveProfile(base, host);
  const decision = NorthShieldSiteLists.siteDecision(base, host);
  if (!decision.block) return;

  // Tracking-parameter stripper (cosmetic URL clean, no reload).
  if (settings.stripTrackingParams) {
    const cleaned = NorthShieldTracking.stripTrackingParams(location.href);
    if (cleaned.removed.length) history.replaceState(null, '', cleaned.url);
  }

  // Popup guard in page context.
  const allowPopups = NorthShieldSiteLists.matchesAny(host, base.allowPopupsSites);
  document.documentElement.dataset.northshield = JSON.stringify({
    popupBlocker: settings.popupBlocker !== false, allowed: allowPopups
  });
  const guard = document.createElement('script');
  guard.src = chrome.runtime.getURL('src/page-guard.js');
  (document.head || document.documentElement).appendChild(guard);
  guard.remove();
  window.addEventListener('message', (e) => {
    if (e.source === window && e.data && e.data.source === 'northshield' &&
        e.data.type === 'popup-blocked') {
      chrome.runtime.sendMessage({ type: 'popup-blocked', reason: e.data.reason, host }).catch(() => {});
    }
  });

  // New-tab spam guard: cross-site target=_blank without a real click path.
  let blankOpens = [];
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[target="_blank"]');
    if (!a || settings.popupBlocker === false || allowPopups) return;
    const verdict = NorthShieldPopupGuard.shouldBlockPopup({
      url: a.href, openerHost: host, userGesture: true, gestureAgeMs: 0,
      settings, whitelist: base.whitelist, allowPopupsSites: base.allowPopupsSites,
      recentPopupCount: blankOpens.filter((t) => Date.now() - t < 3000).length
    });
    if (verdict.block) {
      e.preventDefault();
      chrome.runtime.sendMessage({ type: 'popup-blocked', reason: verdict.reason, host }).catch(() => {});
    } else blankOpens.push(Date.now());
  }, true);

  // Cosmetic filtering.
  const custom = NorthShieldFilter.parseFilterList(base.customFilters || '');
  const customSelectors = NorthShieldFilter.cosmeticForHost(custom.cosmetic, host);
  const picked = (base.pickedSelectors && base.pickedSelectors[host]) || [];
  const selectors = [...NorthShieldCosmetic.selectorsFor(settings), ...customSelectors, ...picked]
    .filter(NorthShieldCosmetic.isValidSelector);
  let hiddenCount = 0;
  const style = document.createElement('style');
  style.id = 'northshield-cosmetic';
  style.textContent = selectors.map((s) => s + '{display:none!important}').join('\n');
  (document.head || document.documentElement).appendChild(style);

  function countHidden() {
    let n = 0;
    for (const sel of NorthShieldCosmetic.AD_SELECTORS) {
      try { n += document.querySelectorAll(sel).length; } catch (e) {}
    }
    if (n > hiddenCount) {
      chrome.runtime.sendMessage({ type: 'cosmetic-hidden', count: n - hiddenCount }).catch(() => {});
      hiddenCount = n;
    }
  }

  // Cookie-consent auto-reject (cosmetic click on reject-style buttons only).
  function rejectCookies() {
    if (!settings.cookieReject) return;
    const buttons = document.querySelectorAll('button, a[role="button"], input[type="button"]');
    for (const btn of buttons) {
      const text = (btn.innerText || btn.value || '').trim();
      if (NorthShieldCosmetic.isRejectText(text)) { btn.click(); return; }
    }
  }
  // Anti-adblock wall dismiss helper (cosmetic only: hide + click dismiss).
  function dismissAntiAdblock() {
    if (!settings.antiAdblock) return;
    for (const sel of NorthShieldCosmetic.ANTI_ADBLOCK_SELECTORS) {
      document.querySelectorAll(sel).forEach((el) => {
        el.querySelectorAll('button, a').forEach((btn) => {
          if (NorthShieldCosmetic.isDismissText(btn.innerText || '')) btn.click();
        });
        el.style.setProperty('display', 'none', 'important');
      });
    }
    if (document.body) document.body.style.removeProperty('overflow');
    document.documentElement.style.removeProperty('overflow');
  }

  const run = () => { countHidden(); rejectCookies(); dismissAntiAdblock(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => { scheduled = false; run(); }, 800);
  }).observe(document.documentElement, { childList: true, subtree: true });

  // Element picker / zapper mode.
  let picking = false;
  let highlight = null;
  function startPicker() {
    if (picking) return;
    picking = true;
    highlight = document.createElement('div');
    highlight.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;' +
      'border:2px solid #c9a227;background:rgba(201,162,39,.18);border-radius:6px;transition:all .08s';
    document.body.appendChild(highlight);
    const banner = document.createElement('div');
    banner.id = 'northshield-picker-banner';
    banner.textContent = 'NorthShield: click an element to hide it · Esc to cancel';
    banner.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
      'background:#0a1f44;color:#fff;padding:10px 18px;border-radius:99px;font:600 13px system-ui;' +
      'box-shadow:0 10px 30px rgba(0,0,0,.35);border:1px solid #c9a227';
    document.body.appendChild(banner);
    const move = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || el === highlight || el === banner) return;
      const r = el.getBoundingClientRect();
      Object.assign(highlight.style, { left: r.left + 'px', top: r.top + 'px',
        width: r.width + 'px', height: r.height + 'px' });
      highlight._target = el;
    };
    const stop = () => {
      picking = false;
      highlight.remove(); banner.remove();
      document.removeEventListener('mousemove', move, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
    };
    const click = async (e) => {
      e.preventDefault(); e.stopPropagation();
      const el = highlight._target;
      stop();
      if (!el) return;
      const selector = NorthShieldCosmetic.selectorForElement(el);
      if (!selector) return;
      el.style.setProperty('display', 'none', 'important');
      const fresh = NorthShieldStorage.mergeSettings(
        (await chrome.storage.sync.get('settings')).settings || base);
      fresh.pickedSelectors = fresh.pickedSelectors || {};
      fresh.pickedSelectors[host] = [...(fresh.pickedSelectors[host] || []), selector];
      await chrome.storage.sync.set({ settings: fresh });
    };
    const key = (e) => { if (e.key === 'Escape') stop(); };
    document.addEventListener('mousemove', move, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key, true);
  }
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'start-picker') startPicker();
  });
})();
