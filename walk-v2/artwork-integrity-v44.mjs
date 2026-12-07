// ASSET-EV-P01: read-only independent reconciliation of the actual CI build.
// No generated audit data is shipped, and no source or dist file is modified.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, sep } from 'node:path';
import sharp from 'sharp';
import { hanging } from './islands.mjs';
import { ART_COUNT } from './wall-model.mjs';

const root = process.cwd(), dist = resolve(root, 'dist');
const readJson = async file => JSON.parse(await readFile(file, 'utf8'));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function inside(base, path, prefix) {
  assert(typeof path === 'string' && path.startsWith(prefix) &&
    !path.includes('\\') && !path.split('/').some(p => !p || p === '.' || p === '..'),
    'Invalid asset path: ' + path);
  const file = resolve(base, path);
  assert(file.startsWith(base + sep), 'Asset escapes root: ' + path);
  return file;
}
const sourceFile = path => inside(root, path, 'assets/bilder/');
const builtOriginal = path => inside(dist, path, 'assets/bilder/');
const texture = path => inside(dist, path, 'textures/');
const source = await readJson(resolve(root, 'bilder-metadaten.json'));
const works = await readJson(resolve(dist, 'works.json'));
assert(Array.isArray(source) && Array.isArray(works), 'Archive manifests must be arrays');
assert.equal(source.length, 758, 'V4.4 source archive count');
assert.equal(works.length, source.length, 'Built archive count');
const sourceByPath = new Map(source.map(w => [w.path, w]));
const builtByPath = new Map(works.map(w => [w.path, w]));
assert.equal(sourceByPath.size, source.length, 'Duplicate source artwork path');
assert.equal(builtByPath.size, works.length, 'Duplicate built artwork path');

let checkedBytes = 0;
const verified = new Set();
async function verifyOriginal(path) {
  if (verified.has(path)) return;
  const original = await readFile(sourceFile(path));
  const delivered = await readFile(builtOriginal(path));
  assert.equal(delivered.length, original.length, 'Original byte length: ' + path);
  assert.equal(hash(delivered), hash(original), 'Original SHA-256: ' + path);
  verified.add(path);
  checkedBytes += original.length;
}
for (const w of source) {
  const actual = builtByPath.get(w.path);
  assert(actual, 'Archive record missing: ' + w.path);
  // The builder adds width/height and changes order; it must preserve source metadata.
  for (const [key, value] of Object.entries(w)) {
    assert.deepEqual(actual[key], value, 'Archive metadata ' + key + ': ' + w.path);
  }
  assert(Number.isInteger(actual.width) && actual.width > 0 &&
    Number.isInteger(actual.height) && actual.height > 0, 'Invalid archive dimensions: ' + w.path);
  await verifyOriginal(w.path);
}
const archiveOriginals = verified.size;
const rooms = await readJson(resolve(dist, 'rooms.json'));
assert(Array.isArray(rooms) && rooms.length === 3 &&
  rooms.every(room => Array.isArray(room) && room.length === 10), 'Unexpected room slot layout');
const displayed = hanging(rooms);
assert.equal(displayed.length, 24, 'V4.4 hanging count');
assert.equal(displayed.length, ART_COUNT, 'Hanging contract');
assert.equal(new Set(displayed.map(w => w.path)).size, displayed.length, 'Duplicate displayed work');

const keyworks = new Set([
  'assets/bilder/schluesselwerke/Bild2-2020Seehasgrossultramarinblau.jpg',
  'assets/bilder/schluesselwerke/Bild4-2017LeningraderVariante.jpg'
]);
function oriented(m) {
  return m.orientation >= 5 && m.orientation <= 8
    ? {width:m.height, height:m.width}
    : {width:m.width, height:m.height};
}
function dimensions(w, h, label) {
  assert(Number.isInteger(w) && w > 0 && Number.isInteger(h) && h > 0,
    'Invalid image dimensions: ' + label);
}
function fitCheck(w, h, original, label) {
  dimensions(w, h, label);
  assert(w <= original.width && h <= original.height, 'Image enlarged: ' + label);
  const ratio = Math.max(w,h) / Math.max(original.width,original.height);
  // Sharp's integer pixel rounding can change either fitted dimension by one pixel.
  assert(Math.abs(w - original.width*ratio) <= 1 &&
    Math.abs(h - original.height*ratio) <= 1, 'Image aspect changed: ' + label);
}
const quality = await readJson(resolve(dist, 'artwork-quality.json'));
const atlas = quality.baseAtlas;
assert(atlas && atlas.count === displayed.length, 'Atlas work count');
const atlasBytes = await readFile(texture(atlas.path));
const atlasMeta = await sharp(atlasBytes).metadata();
dimensions(atlasMeta.width, atlasMeta.height, atlas.path);
assert.equal(atlasMeta.width, atlas.width, 'Atlas width');
assert.equal(atlasMeta.height, atlas.height, 'Atlas height');
assert.equal(atlasBytes.length, atlas.bytes, 'Atlas bytes');
const rectangles = [];
let variants = 0;
for (const w of displayed) {
  assert(sourceByPath.has(w.path) || keyworks.has(w.path), 'Unknown exhibited original: ' + w.path);
  await verifyOriginal(w.path);
  const original = oriented(await sharp(sourceFile(w.path)).metadata());
  dimensions(original.width, original.height, w.path);
  assert.equal(w.width, original.width, 'Exhibit source width: ' + w.path);
  assert.equal(w.height, original.height, 'Exhibit source height: ' + w.path);
  const b = w.base;
  assert(b && b.atlas === atlas.path, 'Missing or wrong base atlas: ' + w.path);
  fitCheck(b.width,b.height,original,w.path + ' base');
  assert.equal(b.edge, Math.max(b.width,b.height), 'Base edge: ' + w.path);
  assert(Number.isInteger(b.x) && Number.isInteger(b.y) && b.x >= 0 && b.y >= 0 &&
    b.x+b.width <= atlasMeta.width && b.y+b.height <= atlasMeta.height,
    'Base rectangle outside atlas: ' + w.path);
  for (const q of rectangles) {
    assert(b.x+b.width <= q.x || q.x+q.width <= b.x ||
      b.y+b.height <= q.y || q.y+q.height <= b.y,
      'Overlapping atlas rectangles: ' + w.path + ' / ' + q.path);
  }
  rectangles.push({...b,path:w.path});
  assert(Array.isArray(w.variants), 'Missing variants: ' + w.path);
  let lastEdge = b.edge;
  for (const v of w.variants) {
    const file = v.path === w.path ? builtOriginal(v.path) : texture(v.path);
    const bytes = await readFile(file);
    const m = oriented(await sharp(bytes).metadata());
    fitCheck(m.width,m.height,original,v.path);
    assert.equal(v.width,m.width,'Variant width: ' + v.path);
    assert.equal(v.height,m.height,'Variant height: ' + v.path);
    assert.equal(v.edge,Math.max(m.width,m.height),'Variant edge: ' + v.path);
    assert(v.edge > lastEdge, 'Unordered or duplicate variant level: ' + v.path);
    assert.equal(v.bytes,bytes.length,'Variant byte length: ' + v.path);
    lastEdge = v.edge;
    variants++;
  }
}
console.log('ASSET-EV-P01 PASS ' + JSON.stringify({
  sha:process.env.GITHUB_SHA || 'local-unverified',
  archiveRecords:works.length, archiveOriginals, sourceMetadataPreserved:true,
  totalOriginals:verified.size, originalBytes:checkedBytes, sha256Mismatches:0,
  exhibited:displayed.length, variants, atlasRects:rectangles.length,
  atlasDimensions:[atlasMeta.width,atlasMeta.height], atlasOverlap:0,
  enlargement:0
}));
