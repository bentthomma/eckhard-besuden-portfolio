import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('./components/canvas-preview.css',import.meta.url),'utf8');
const motion=await readFile(new URL('./components/intro-motion.mjs',import.meta.url),'utf8');
const gallery=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8');
test('one descending pigment mask releases without a hard clip or per-tile animation',()=>{
 assert.match(css,/mask-image:url\('\/components\/painterly-mask\.v1\.png'\)/);
 assert.match(css,/mask-position:50% var\(--paint-mask-start,-290vh\)/);
 assert.match(css,/\.canvas-complete \.art-front:not\(\.front-settling\)\{mask-image:none/);
 assert.match(motion,/maskPosition:getComputedStyle\(wall\).maskPosition/);
 assert.match(motion,/wall.animate\(\[from,frontEnd\]/);
 assert.doesNotMatch(motion,/sharedFrontFrames/);
});
test('late artworks are decoded before their opacity fades in',()=>{
 assert.match(gallery,/im.decode\(\).then\(reveal,reveal\)/);
 assert.match(css,/\.canvas-running:not\(\.canvas-complete\) \.world-art.loaded\{opacity:1;transition:opacity/);
});
