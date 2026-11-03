#!/usr/bin/env node
// Build for berlin-trip-app. public/ IS the source of truth and the deploy output.
// The build is a deterministic no-op on files: it only validates public/ and fails
// on inconsistencies. No network access, no fetch to production, no file writes.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUB = path.join(__dirname, 'public');
const REQUIRED = [
  'index.html', 'trip.json', 'widget.js', 'widget.html', 'sw.js',
  'manifest.webmanifest', 'robots.txt', 'icon-180.png', 'icon-512.png',
];
const errors = [];
const read = (f) => fs.readFileSync(path.join(PUB, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(PUB, f));

for (const f of REQUIRED) if (!exists(f)) errors.push(`missing public/${f}`);

if (!errors.length) {
  const widget = read('widget.js');
  const index = read('index.html');
  const widgetHtml = read('widget.html');

  // widget.js must stay pure ASCII (non-ASCII text kept as \uXXXX escapes for Scriptable copy/paste).
  const nonAscii = [...widget].filter((c) => c.charCodeAt(0) > 127).length;
  if (nonAscii) errors.push(`widget.js has ${nonAscii} non-ASCII chars (use \\u escapes)`);

  // index.html embeds widget.js as WIDGET=<JSON string>; must be byte-identical to widget.js.
  if (!index.includes('WIDGET=' + JSON.stringify(widget))) errors.push('index.html WIDGET is not identical to widget.js');

  // widget.html shows widget.js HTML-escaped; must be identical after escaping.
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  const escNoQuote = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (!widgetHtml.includes(esc(widget)) && !widgetHtml.includes(escNoQuote(widget)) && !widgetHtml.includes(widget))
    errors.push('widget.html does not contain the current widget.js');

  // Widget background image path.
  if (!widget.includes('img/tor.jpg')) errors.push('widget.js no longer references img/tor.jpg');
  if (!exists('img/tor.jpg')) errors.push('public/img/tor.jpg missing');

  // Every place image referenced by the site must exist.
  const imgs = new Set();
  for (const src of [index, read('trip.json')]) for (const m of src.matchAll(/"img"\s*:\s*"([^"]+)"/g)) imgs.add(m[1]);
  for (const i of imgs) if (!exists(`img/${i}.jpg`)) errors.push(`missing public/img/${i}.jpg`);

  // Photo credits must be preserved.
  if (!/wikimedia|CC BY/i.test(index)) errors.push('image credits missing from index.html');

  // trip.json must parse.
  try { JSON.parse(read('trip.json')); } catch (e) { errors.push('trip.json invalid JSON: ' + e.message); }

  // Service worker precache entries must exist.
  const sw = read('sw.js');
  for (const m of sw.matchAll(/'([^'\/][^']*\.(?:html|json|js|png|webmanifest|jpg))'/g)) if (!exists(m[1])) errors.push(`sw.js caches missing ${m[1]}`);
}

if (errors.length) {
  console.error('build failed:\n - ' + errors.join('\n - '));
  process.exit(1);
}

// Print a manifest (path, bytes, sha256) for traceability.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(PUB).sort();
for (const f of files) {
  const b = fs.readFileSync(f);
  console.log(`${path.relative(PUB, f)}\t${b.length}\t${crypto.createHash('sha256').update(b).digest('hex').slice(0, 12)}`);
}
console.log(`ok: ${files.length} files in public/ (output directory: public)`);
