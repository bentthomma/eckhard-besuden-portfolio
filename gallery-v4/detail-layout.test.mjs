import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('./components/detail.css',import.meta.url),'utf8'),html=await readFile(new URL('./index.html',import.meta.url),'utf8'),js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
test('picture ratio cannot determine the detail panel or rail dimensions',()=>{assert.doesNotMatch(css,/--detail-ratio|--frame-w/);assert.match(css,/grid-template-areas:"art header" "art info" "art actions"/);assert.match(css,/grid-template-columns:minmax\(0,1fr\) var\(--side-width\)/);assert.match(css,/\.detail-info\{[^}]*overflow:auto/);});
test('mobile keeps separate fixed artwork, metadata and action regions',()=>{assert.match(css,/grid-template-areas:"header" "art" "info" "actions"/);assert.match(css,/grid-template-rows:52px minmax\(0,1fr\)/);assert.match(css,/grid-template-columns:52px minmax\(0,1fr\) 52px/);});
test('metadata is directly visible when present, navigation and back are not part of caption',()=>{const dialog=html.slice(html.indexOf('<dialog id="detail"'));assert.match(dialog,/<header class="detail-header">[\s\S]*?id="close"/);assert.match(dialog,/<footer class="detail-actions">[\s\S]*?id="prev"[\s\S]*?id="next"/);assert.match(dialog,/<dl id="detail-meta" hidden><\/dl>/);assert.doesNotMatch(dialog,/<details|id="detail-extra"/);assert.match(js,/meta.hidden=!meta.children.length/);assert.match(js,/id|detail-zoom-value/);});

test('the title starts at a fixed optical axis, and compact mobile actions share a row',()=>{
 assert.match(css,/\.detail-info\{[^}]*padding:clamp\(16px,12dvh,112px\)[^}]*justify-content:flex-start/);
 assert.match(css,/grid-template-columns:minmax\(96px,1fr\) minmax\(148px,1\.35fr\);grid-template-rows:56px 2\.7em/);
});
test('closing during a work transition keeps the actual opacity and avoids an opaque flight clone',()=>{
 assert.match(js,/invalidateWorkSwap\(\{preserveVisual:true\}\)/);
 assert.match(js,/wasZoomed\|\|partlyFaded\?null:prior\|\|rect\(picture\)/);
});
