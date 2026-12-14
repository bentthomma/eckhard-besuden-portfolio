import test from 'node:test';
import assert from 'node:assert/strict';
import { createImageIndex, resolveImageAsset, imageAssetId } from '../server/image-api-core.mjs';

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
  assert.deepEqual(resolveImageAsset(index, 'id:' + imageAssetId('assets/bilder/abstrakt/a.jpg')), {
    path: 'assets/bilder/abstrakt/a.jpg', contentType: 'image/jpeg', sha256: null, kind: 'source'
  });
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/bilder/tiere/2025-beppo-testbild.jpg')), null);
  assert.equal(resolveImageAsset(index, 'assets/bilder/abstrakt/a.jpg'), null);
  assert.equal(resolveImageAsset(index, '../secret.jpg'), null);
  assert.equal(resolveImageAsset(index, 'assets/bilder/../secret.jpg'), null);
  assert.equal(resolveImageAsset(index, 'assets/bilder/abstrakt/a.svg'), null);
});

test('profile portrait is available only through its opaque allowlist ID', () => {
  const index = createImageIndex([]);
  assert.deepEqual(resolveImageAsset(index, 'id:profile.eckhard.portrait'), {
    path: 'assets/bilder/portrait/Eckhard20201210.jpg',
    contentType: 'image/jpeg',
    sha256: null,
    kind: 'profile'
  });
  assert.equal(resolveImageAsset(index, 'assets/bilder/portrait/Eckhard20201210.jpg'), null);
  assert.equal(resolveImageAsset(index, 'id:profile.other.portrait'), null);
});

test('only gallery and fully reviewed detail derivatives are addressable', () => {
  const index = createImageIndex(catalog, derivatives);
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/derived/a-320.webp'))?.kind, 'gallery');
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/derived/a-detail.webp'))?.kind, 'approved-detail');
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/derived/unreviewed.webp')), null);
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/derived/unreviewed-detail.webp')), null);
  assert.equal(resolveImageAsset(index, 'id:' + imageAssetId('assets/derived/../../private.webp')), null);
});

test('invalid query values never resolve to files', () => {
  const index = createImageIndex(catalog);
  for (const value of [null, undefined, '', 12, ['assets/bilder/abstrakt/a.jpg'], 'x'.repeat(513)]) {
    assert.equal(resolveImageAsset(index, value), null);
  }
});

test('static gallery output never publishes source or derivative image bytes', async () => {
  const { readFile } = await import('node:fs/promises');
  const build = await readFile('gallery-v4/build.mjs', 'utf8');
  const rooms = await readFile('studio/v1-rooms.mjs', 'utf8');
  const config = JSON.parse(await readFile('vercel.json', 'utf8'));
  const api = await readFile('api/image.js', 'utf8');
  const index = await readFile('gallery-v4/index.html', 'utf8');
  const v1Index = await readFile('gallery-v2/index.html', 'utf8');
  assert.equal(build.includes("cp('assets/bilder'"), false);
  assert.equal(build.includes("cp('assets/derived'"), false);
  assert.ok(build.includes("cp('assets/fonts'"));
  assert.ok(build.includes("w.assetId=imageAssetId(w.path)"));
  assert.ok(build.includes("v.assetId=imageAssetId(v.path)"));
  assert.ok(rooms.includes("w.assetId=w.assetId||imageAssetId(w.path)"));
  assert.ok(config.functions['api/image.js'].includeFiles.includes('bilder-metadaten.json'));
  assert.ok(config.functions['api/image.js'].includeFiles.includes('assets/bilder/**'));
  assert.ok(config.functions['api/image.js'].includeFiles.includes('assets/derived/**'));
  assert.ok(api.includes('fs.realpath'));
  assert.ok(api.includes("'id:' + imageId"));
  assert.equal(api.includes("req.query?.path"), false);
  assert.ok(api.includes("imageId === 'profile.eckhard.portrait'"));
  assert.ok(api.includes('info.size > 4 * 1024 * 1024'));
  assert.equal(index.includes('/assets/bilder/'), false);
  assert.equal(index.split('/api/image?id=profile.eckhard.portrait').length - 1, 2);
  assert.equal(v1Index.includes('/assets/bilder/'), false);
  assert.equal(v1Index.split('/api/image?id=profile.eckhard.portrait').length - 1, 1);
});
