// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NorthShieldI18n = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const STRINGS = {
    en: {
      tagline: 'Ads & trackers, blocked.', protected: 'Protected', paused: 'Paused on this site',
      blockedHere: 'Blocked here', totalBlocked: 'Total blocked', popups: 'Popups',
      whitelist: 'Whitelist this site', unwhitelist: 'Remove from whitelist',
      include: 'Add to include list', exclude: 'Exclude this site',
      allowPopups: 'Allow popups here', strict: 'Strict mode',
      pick: 'Pick element to hide', options: 'All settings', dark: 'Dark mode',
      popupBlocker: 'Popup blocker', notify: 'Notify on popup block'
    },
    bn: {
      tagline: 'বিজ্ঞাপন ও ট্র্যাকার ব্লক।', protected: 'সুরক্ষিত', paused: 'এই সাইটে বন্ধ',
      blockedHere: 'এখানে ব্লক', totalBlocked: 'মোট ব্লক', popups: 'পপআপ',
      whitelist: 'এই সাইট whitelist করুন', unwhitelist: 'Whitelist থেকে সরান',
      include: 'Include list-এ যোগ করুন', exclude: 'এই সাইট exclude করুন',
      allowPopups: 'এখানে popup অনুমতি', strict: 'Strict mode',
      pick: 'Element বেছে লুকান', options: 'সব সেটিংস', dark: 'Dark mode',
      popupBlocker: 'Popup blocker', notify: 'Popup ব্লকে জানান'
    }
  };
  function t(lang, key) {
    return (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
  }
  return { STRINGS, t };
});
