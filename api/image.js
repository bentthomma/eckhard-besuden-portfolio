const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = process.cwd();
let indexPromise;

async function imageIndex() {
  if (!indexPromise) {
    indexPromise = (async () => {
      const catalog = JSON.parse(await fs.readFile(path.join(ROOT, 'bilder-metadaten.json'), 'utf8'));
      let derivatives = {};
      try {
        derivatives = JSON.parse(await fs.readFile(path.join(ROOT, 'assets/derived/manifest.json'), 'utf8'));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      const { createImageIndex } = await import('../server/image-api-core.mjs');
      return createImageIndex(catalog, derivatives);
    })().catch(error => {
      indexPromise = null;
      throw error;
    });
  }
  return indexPromise;
}

function reply(res, status, message) {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.end(JSON.stringify({ error: message }));
}

module.exports = async function imageApi(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    return reply(res, 405, 'Method not allowed');
  }

  try {
    const imageId = req.query?.id;
    const requested = typeof imageId === 'string' && (/^[a-f0-9]{32}$/.test(imageId) || imageId === 'profile.eckhard.portrait')
      ? 'id:' + imageId
      : null;
    const { resolveImageAsset } = await import('../server/image-api-core.mjs');
    const asset = resolveImageAsset(await imageIndex(), requested);
    if (!asset) return reply(res, 404, 'Image not found');

    const target = path.resolve(ROOT, asset.path);
    if (!target.startsWith(ROOT + path.sep)) return reply(res, 404, 'Image not found');
    const real = await fs.realpath(target);
    if (!real.startsWith(ROOT + path.sep)) return reply(res, 404, 'Image not found');
    const info = await fs.stat(real);
    if (!info.isFile() || info.size <= 0) return reply(res, 404, 'Image not found');
    if (info.size > 4 * 1024 * 1024) return reply(res, 413, 'Image exceeds the delivery limit');

    const bytes = await fs.readFile(real);
    const hash = crypto.createHash('sha256').update(bytes).digest('hex');
    if (asset.sha256 && hash !== asset.sha256) return reply(res, 503, 'Image integrity check failed');

    const etag = '"sha256-' + hash + '"';
    res.setHeader('Content-Type', asset.contentType);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800');
    res.setHeader('ETag', etag);
    res.setHeader('Last-Modified', info.mtime.toUTCString());
    if (req.headers['if-none-match'] === etag) {
      res.statusCode = 304;
      return res.end();
    }
    res.statusCode = 200;
    return res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    if (error.code === 'ENOENT') return reply(res, 404, 'Image not found');
    console.error('Image API failed', error.code || 'internal');
    return reply(res, 503, 'Image unavailable');
  }
};
