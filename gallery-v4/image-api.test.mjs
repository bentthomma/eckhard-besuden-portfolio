import test from 'node:test';
import assert from 'node:assert/strict';
import { createImageIndex, resolveImageAsset } from '../server/image-api-core.mjs';

const catalog = [
  { path: 'assets/bilder/abstrakt/a.jpg' },
  { path: 'assets/bilder/tiere/2025-beppo-testbild.jpg' },
  { path: '../secret.jpg' },
  { path: 'assets/bilder/../secret.jpg' },
  { path: 'assets/bilder/abstrakt\\secret.jpg' },
  { path: 'assets/bilder/abstrakt/a.svg' }
];
const derivatives = {
  'assets/bilder/abstrakt/a.jpg': {
    variants: [
      { kind: 'gallery', path: 'assets/derived/a-320.webp', width: 320, height: 200, sha256: 'a'.repeat(64) },
      { kind: 'approved-detail', path: 'assets/derived/a-detail.webp', width: 2000, height: 1300, sha256: 'b'.repeat(64), candidate_sha256: 'c'.repeat(64), reviewer: 'owner', model: 'reviewed-model' },
      { kind: 'candidate', path: 'assets/derived/unreviewed.webp', sha256: 'd'.repeat(64) },
      { kind: 'approved-detail', path: 'assets/derived/unreviewed-detail.webp', sha256: 'e'.repeat(64) },
      { kind: 'gallery', path: 'assets/derived/../../private.webp', sha256: 'f'.repeat(64) }
    ]
  }
};

test('only catalogued public source images are addressable', () => {
  const index = createImageIndex(catalog, derivatives);
  assert.deepEqual(resolveImageAsset(index, 'assets/bilder/abstrakt/a.jpg'), {
    path: 'assets/bilder/abstrakt/a.jpg', contentType: 'image/jpeg', sha256: null, kind: 'source'
  });
  assert.equal(resolveImageAsset(index, 'assets/bilder/tiere/2025-beppo-testbild.jpg'), null);
  assert.equal(resolveImageAsset(index, '../secret.jpg'), null);
  assert.equal(resolveImageAsset(index, 'assets/bilder/../secret.jpg'), null);
  assert.equal(resolveImageAsset(index, 'assets/bilder/abstrakt/a.svg'), null);
});

test('only gallery and fully reviewed detail derivatives are addressable', () => {
  const index = createImageIndex(catalog, derivatives);
  assert.equal(resolveImageAsset(index, 'assets/derived/a-320.webp')?.kind, 'gallery');
  assert.equal(resolveImageAsset(index, 'assets/derived/a-detail.webp')?.kind, 'approved-detail');
  assert.equal(resolveImageAsset(index, 'assets/derived/unreviewed.webp'), null);
  assert.equal(resolveImageAsset(index, 'assets/derived/unreviewed-detail.webp'), null);
  assert.equal(resolveImageAsset(index, 'assets/derived/../../private.webp'), null);
});

test('invalid query values never resolve to files', () => {
  const index = createImageIndex(catalog);
  for (const value of [null, undefined, '', 12, ['assets/bilder/abstrakt/a.jpg'], 'x'.repeat(513)]) {
    assert.equal(resolveImageAsset(index, value), null);
  }
});
