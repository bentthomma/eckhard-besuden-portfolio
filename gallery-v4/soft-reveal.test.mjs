import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('./components/canvas-preview.css',import.meta.url),'utf8');
const motion=await readFile(new URL('./components/intro-motion.mjs',import.meta.url),'utf8');
const gallery=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8');
test('one splat paper surface covers only the artworks and is disposed after the intro',()=>{
 assert.match(css,/\.paint-splat-cover\{[^}]*pointer-events:none/);
 assert.match(css,/\.art-front\.paint-splats-active\{opacity:1/);
 assert.match(motion,/mountSplashReveal\(el,g,/);
 assert.match(motion,/frontEffect\?\.dispose\(\{settle:animateSettle\}\)/);
 assert.doesNotMatch(css,/painterly-mask\.v2\.png/);
});
test('late artworks are decoded before their opacity fades in',()=>{
 assert.match(gallery,/im.decode\(\).then\(reveal,reveal\)/);
 assert.match(css,/\.canvas-running:not\(\.canvas-complete\) \.world-art.loaded\{opacity:1;transition:opacity/);
});
