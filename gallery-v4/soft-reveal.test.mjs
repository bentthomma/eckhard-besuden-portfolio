import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('./components/canvas-preview.css',import.meta.url),'utf8');
const motion=await readFile(new URL('./components/intro-motion.mjs',import.meta.url),'utf8');
const gallery=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8');
test('one soft front has a continuous alpha edge and releases without a hard clip',()=>{
 assert.match(css,/mask-image:radial-gradient\(circle closest-side,#000 0%,#000 70%,rgba\(0,0,0,.72\) 80%,rgba\(0,0,0,.22\) 92%,transparent 100%\)/);
 assert.match(css,/\.canvas-complete \.art-front:not\(\.front-settling\)\{mask-image:none/);
 assert.match(motion,/maskSize:getComputedStyle\(wall\).maskSize/);
 assert.match(motion,/wall.animate\(\[from,frontEnd\]/);
});
test('late artworks are decoded before their opacity fades in',()=>{
 assert.match(gallery,/im.decode\(\).then\(reveal,reveal\)/);
 assert.match(css,/\.canvas-running:not\(\.canvas-complete\) \.world-art.loaded\{opacity:1;transition:opacity/);
});
