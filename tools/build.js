// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abu Samet Ibna Haque
// Cross-browser build: merges builds/<browser>/manifest.overlay.json onto the
// base manifest.json, copies the extension payload, and writes zip-ready
// folders + archives to dist/<browser>/ (firefox also gets an .xpi copy).
// Zero dependencies — the zip writer below stores entries uncompressed,
// which every browser store and `unzip` accepts.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const BROWSERS = ['chromium', 'firefox', 'safari'];
// Payload shipped inside every browser package (manifest.json is generated).
const PAYLOAD = ['src', 'rules', 'assets', 'LICENSE'];
const SKIP = /(^|\/)(\.DS_Store|node_modules|dist)(\/|$)/;

function isPlainObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

// Deep-merge overlay onto base; arrays/scalars replace, `null` deletes the
// key (e.g. Firefox/Safari drop background.service_worker), `_comment` drops.
function mergeManifest(base, overlay) {
  const out = JSON.parse(JSON.stringify(base));
  for (const [key, value] of Object.entries(overlay || {})) {
    if (key === '_comment') continue;
    if (value === null) { delete out[key]; continue; }
    if (isPlainObject(value) && isPlainObject(out[key])) out[key] = mergeManifest(out[key], value);
    else out[key] = JSON.parse(JSON.stringify(value));
  }
  return out;
}

function manifestFor(browser, rootDir) {
  const root = rootDir || ROOT;
  const base = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  const overlayPath = path.join(root, 'builds', browser, 'manifest.overlay.json');
  const overlay = JSON.parse(fs.readFileSync(overlayPath, 'utf8'));
  return mergeManifest(base, overlay);
}

function listFiles(dir, base) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).split(path.sep).join('/');
    if (SKIP.test(rel)) continue;
    if (entry.isDirectory()) out.push(...listFiles(full, base));
    else out.push(rel);
  }
  return out.sort();
}

// --- minimal stored-zip writer (CRC32 + local/central headers) ---
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function zipStore(entries) { // entries: [{name, data:Buffer}]
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);            // version needed
    local.writeUInt16LE(0x0800, 6);        // UTF-8 filename flag
    local.writeUInt16LE(0, 8);             // method: store
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    chunks.push(local, nameBuf, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += local.length + nameBuf.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, centralBuf, end]);
}

function buildBrowser(browser, opts) {
  const root = (opts && opts.rootDir) || ROOT;
  const dist = (opts && opts.distDir) || path.join(root, 'dist');
  const outDir = path.join(dist, browser);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const manifest = manifestFor(browser, root);
  fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  for (const item of PAYLOAD) {
    const src = path.join(root, item);
    if (!fs.existsSync(src)) continue;
    fs.cpSync(src, path.join(outDir, item), { recursive: true });
  }
  const files = listFiles(outDir, outDir);
  const entries = files.map((rel) => ({ name: rel, data: fs.readFileSync(path.join(outDir, rel)) }));
  const zip = zipStore(entries);
  // Plain per-browser names, ready to attach to a GitHub release as-is.
  const zipName = `${browser}.zip`;
  fs.writeFileSync(path.join(dist, zipName), zip);
  const artifacts = [zipName];
  if (browser === 'firefox') { // AMO accepts the same archive as .xpi
    const xpiName = 'firefox.xpi';
    fs.writeFileSync(path.join(dist, xpiName), zip);
    artifacts.push(xpiName);
  }
  return { browser, version: manifest.version, outDir, files, artifacts };
}

function buildAll(opts) {
  return BROWSERS.map((b) => buildBrowser(b, opts));
}

if (require.main === module) {
  const only = process.argv[2];
  const targets = only ? [only] : BROWSERS;
  for (const t of targets) {
    if (!BROWSERS.includes(t)) {
      console.error(`unknown browser "${t}" — use one of: ${BROWSERS.join(', ')}`);
      process.exit(1);
    }
  }
  for (const r of targets.map((b) => buildBrowser(b))) {
    console.log(`${r.browser}: dist/${r.browser}/ (${r.files.length} files) -> ${r.artifacts.map((a) => 'dist/' + a).join(', ')}`);
  }
}

module.exports = { BROWSERS, PAYLOAD, mergeManifest, manifestFor, listFiles, crc32, zipStore, buildBrowser, buildAll };
