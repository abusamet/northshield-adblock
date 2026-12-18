// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Build = require('../tools/build');
const Compat = require('../src/lib/compat');
const root = path.join(__dirname, '..');

// --- compat shim ---
test('compat detects firefox/safari/chromium families', () => {
  const ua = (s) => ({ navigator: { userAgent: s } });
  assert.equal(Compat.detect(ua('Mozilla/5.0 Firefox/128.0')).family, 'firefox');
  assert.equal(Compat.detect(ua('Mozilla/5.0 (Macintosh) Version/17.0 Safari/605.1')).family, 'safari');
  assert.equal(Compat.detect(ua('Mozilla/5.0 Chrome/126.0 Safari/537.36 Edg/126.0')).family, 'edge');
  assert.equal(Compat.detect(ua('Mozilla/5.0 Chrome/126.0 Safari/537.36')).family, 'chromium');
});
test('compat aliases browser<->chrome namespaces', () => {
  const fake = { runtime: {} };
  const envFf = { browser: fake, navigator: { userAgent: 'Firefox/128.0' } };
  assert.equal(Compat.install(envFf), fake);
  assert.equal(envFf.chrome, fake);
  const envCr = { chrome: fake, navigator: { userAgent: 'Chrome/126.0' } };
  Compat.install(envCr);
  assert.equal(envCr.browser, fake);
  assert.equal(Compat.install({ navigator: {} }), null);
});
test('compat capabilities feature-detect honestly', () => {
  const caps = Compat.capabilities({
    chrome: {
      declarativeNetRequest: { updateDynamicRules() {} },
      storage: { session: {} },
    },
  });
  assert.equal(caps.declarativeNetRequest, true);
  assert.equal(caps.ruleMatchedDebug, false);
  assert.equal(caps.sessionStorage, true);
  assert.equal(caps.notifications, false);
});

// --- manifest overlays ---
test('mergeManifest deep-merges, replaces arrays, drops _comment', () => {
  const merged = Build.mergeManifest(
    { a: { x: 1, y: 2 }, list: [1, 2], keep: true },
    { _comment: 'doc', a: { y: 3 }, list: [9] });
  assert.deepEqual(merged, { a: { x: 1, y: 3 }, list: [9], keep: true });
});
test('chromium manifest keeps service worker + DNR feedback', () => {
  const m = Build.manifestFor('chromium');
  assert.equal(m.manifest_version, 3);
  assert.equal(m.background.service_worker, 'src/background.js');
  assert.ok(m.permissions.includes('declarativeNetRequestFeedback'));
  assert.equal(m.minimum_chrome_version, '116');
  assert.equal(m.content_scripts[0].js[0], 'src/lib/compat.js');
});
test('firefox manifest has gecko id + background scripts, no service worker', () => {
  const m = Build.manifestFor('firefox');
  assert.equal(m.browser_specific_settings.gecko.id, 'northshield-adblock@abusamet.github.io');
  assert.equal(m.browser_specific_settings.gecko.strict_min_version, '115.0');
  assert.ok(Array.isArray(m.background.scripts));
  assert.equal(m.background.scripts[0], 'src/lib/compat.js');
  assert.equal(m.background.scripts[m.background.scripts.length - 1], 'src/background.js');
  assert.equal(m.background.service_worker, undefined);
  assert.ok(!m.permissions.includes('declarativeNetRequestFeedback'));
  assert.ok(m.permissions.includes('declarativeNetRequest'));
});
test('safari manifest drops notifications/feedback, non-persistent background', () => {
  const m = Build.manifestFor('safari');
  assert.equal(m.background.persistent, false);
  assert.equal(m.background.service_worker, undefined);
  assert.ok(Array.isArray(m.background.scripts));
  assert.ok(!m.permissions.includes('notifications'));
  assert.ok(!m.permissions.includes('declarativeNetRequestFeedback'));
});
test('every variant keeps rulesets, branding name and version in sync', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  for (const b of Build.BROWSERS) {
    const m = Build.manifestFor(b);
    assert.equal(m.name, 'NorthShield Adblock', b);
    assert.equal(m.author, 'Abu Samet Ibna Haque', b);
    assert.equal(m.version, pkg.version, b);
    assert.equal(m.declarative_net_request.rule_resources.length, 2, b);
    assert.ok(!('_comment' in m), b);
  }
});

// --- zip writer + full build ---
test('zipStore produces a valid stored zip (PK header, CRC)', () => {
  const zip = Build.zipStore([{ name: 'manifest.json', data: Buffer.from('{}') }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(Build.crc32(Buffer.from('123456789')), 0xcbf43926);
});
test('buildAll writes dist folders + chromium.zip/firefox.zip/safari.zip/firefox.xpi', () => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'northshield-dist-'));
  try {
    const results = Build.buildAll({ distDir: dist });
    assert.deepEqual(results.map((r) => r.browser), ['chromium', 'firefox', 'safari']);
    for (const name of ['chromium.zip', 'firefox.zip', 'safari.zip', 'firefox.xpi']) {
      const p = path.join(dist, name);
      assert.ok(fs.existsSync(p), name);
      const buf = fs.readFileSync(p);
      assert.ok(buf.length > 10000, `${name} size ${buf.length}`);
      assert.equal(buf.readUInt32LE(0), 0x04034b50, name);
    }
    for (const b of Build.BROWSERS) {
      const m = JSON.parse(fs.readFileSync(path.join(dist, b, 'manifest.json'), 'utf8'));
      assert.equal(m.version, '0.2.0', b);
      for (const f of ['src/background.js', 'src/lib/compat.js', 'src/popup.html',
        'rules/ads.json', 'rules/trackers.json', 'assets/logo.svg', 'LICENSE']) {
        assert.ok(fs.existsSync(path.join(dist, b, f)), `${b}/${f}`);
      }
      // No dev-only files leak into packages.
      assert.ok(!fs.existsSync(path.join(dist, b, 'tests')), b);
      assert.ok(!fs.existsSync(path.join(dist, b, 'tools')), b);
    }
    const ff = JSON.parse(fs.readFileSync(path.join(dist, 'firefox', 'manifest.json'), 'utf8'));
    assert.ok(ff.browser_specific_settings.gecko.id);
  } finally {
    fs.rmSync(dist, { recursive: true, force: true });
  }
});
