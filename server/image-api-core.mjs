import { createHash } from 'node:crypto';
const EXCLUDED = new Set([
  'assets/bilder/frauen/2022-hadiissharifi.jpg',
  'assets/bilder/tiere/2025-beppo-testbild.jpg',
  'assets/bilder/frauen/2025-sixtinische-madonna.jpg'
]);
const TYPES = Object.freeze({'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'});
export function imageAssetId(path) {
  return createHash('sha256').update('besuden-image-v1:' + path).digest('hex').slice(0, 32);
}
// Explicit non-artwork profile image; never add it as a synthetic catalogue work.
const PROFILE_ASSETS = Object.freeze({
  'profile.eckhard.portrait': Object.freeze({
    path: 'assets/bilder/portrait/Eckhard20201210.jpg',
    contentType: 'image/jpeg',
    sha256: null,
    kind: 'profile'
  })
});
const safePath = (value, prefix) => typeof value === 'string'
  && value.startsWith(prefix)
  && value.length <= 512
  && !value.includes('\\')
  && !/[\\\x00-\x1f?#]/.test(value)
  && !value.split('/').some(part => !part || part === '.' || part === '..');

export function createImageIndex(catalog, derivatives = {}) {
  const index = new Map();
  for (const work of Array.isArray(catalog) ? catalog : []) {
    const path = work?.path;
    if (!safePath(path, 'assets/bilder/') || EXCLUDED.has(path)) continue;
    const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
    if (!TYPES[extension]) continue;
    index.set('id:' + imageAssetId(path), { path, contentType: TYPES[extension], sha256: null, kind: 'source' });
  }
  for (const [source, record] of Object.entries(derivatives || {})) {
    if (!index.has('id:' + imageAssetId(source)) || !Array.isArray(record?.variants)) continue;
    for (const variant of record.variants) {
      if (!variant || !['gallery', 'approved-detail'].includes(variant.kind)) continue;
      const path = variant.path;
      if (!safePath(path, 'assets/derived/')) continue;
      const extension = path.slice(path.lastIndexOf('.')).toLowerCase();
      if (!TYPES[extension] || !/^[a-f0-9]{64}$/i.test(variant.sha256 || '')) continue;
      if (variant.kind === 'approved-detail' && (!variant.reviewer || !variant.model || !/^[a-f0-9]{64}$/i.test(variant.candidate_sha256 || ''))) continue;
      index.set('id:' + imageAssetId(path), { path, contentType: TYPES[extension], sha256: variant.sha256.toLowerCase(), kind: variant.kind });
    }
  }
  for (const [id, asset] of Object.entries(PROFILE_ASSETS)) index.set('id:' + id, asset);
  return index;
}

export function resolveImageAsset(index, requested) {
  if (typeof requested !== 'string' || !requested || requested.length > 512) return null;
  return index instanceof Map ? index.get(requested) || null : null;
}

export { EXCLUDED as EXCLUDED_PUBLIC_IMAGES };
