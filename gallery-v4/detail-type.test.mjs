import test from 'node:test';import assert from 'node:assert/strict';
import {titleFontSize} from './components/detail-type.mjs';
import {readFile} from 'node:fs/promises';
const css=await readFile(new URL('./components/detail.css',import.meta.url),'utf8'),js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
test('preserve a generous title size, fit a near miss, allow long text to wrap at a readable floor',()=>{
 assert.deepEqual(titleFontSize({width:400,measured:280,preferred:38,floor:28}),{size:38,single:true});
 const fit=titleFontSize({width:400,measured:460,preferred:38,floor:28});
 assert.ok(fit.single&&fit.size>=28&&fit.size<38);assert.ok(460*fit.size/38<=398);
 const long=titleFontSize({width:290,measured:980,preferred:38,floor:28});assert.equal(long.single,false);assert.ok(long.size>=28);
});
test('title fitting runs on metadata, opening and layout/font changes, not on every image gesture',()=>{
 assert.match(js,/meta.hidden=!meta.children.length;[^}]*fitArtworkTitle/);
 assert.match(js,/updateZoom\(\);fitArtworkTitle\(\$\('#detail-title'\)\);const to=rect\(picture\)/);
 const zoom=js.slice(js.indexOf('function updateZoom()'),js.indexOf('function resetZoom()'));assert.doesNotMatch(zoom,/fitArtworkTitle/);
 assert.match(css,/--side-width:clamp\(300px,28vw,440px\)/);assert.match(css,/text-wrap:balance/);
});
test('depth belongs to actual artwork bounds, never a filter on the painting or a giant gesture frame',()=>{
 assert.match(css,/\.zoom-frame img\{[^}]*box-shadow:0 0 0 1px[^}]*0 14px 30px -9px/);
 assert.match(css,/\.zoom-frame\.zoomed img\{box-shadow:none\}/);
 assert.match(js,/contain\(f.width-2\*inset,f.height-2\*inset/);
 assert.doesNotMatch(css,/filter:|perspective\(|rotate[XY]\(/);
});
