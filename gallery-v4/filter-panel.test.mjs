import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8');
const js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
const css=await readFile(new URL('./components/dock.css',import.meta.url),'utf8');
test('search panel has category, search and centre controls in reading order, without view switch',()=>{
 const tools=html.match(/<div class="tools">([\s\S]*?)<\/div>/)?.[1];
 assert.ok(tools);
 const ids=[...tools.matchAll(/<(?:select|input|button) id="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids,['category','search','space-reset']);
 assert.doesNotMatch(html,/id="(?:space-mode|wall-mode|view-tools)"/);
 assert.doesNotMatch(js,/#(?:space-mode|wall-mode|view-tools)/);
 assert.match(html,/id="space-hint"/);
 assert.match(html,/id="spatial-view"/);
 assert.match(html,/id="flat-view"/);
});
test('centre control reuses the home action and the search is the wider lower-row field',()=>{
 assert.ok(js.includes("$('#space-reset').addEventListener('click',()=>{dockHome.click();});"));
 assert.match(css,/#dock-filter #category\{\s*grid-column:1\/-1;grid-row:1;/);
 assert.match(css,/#dock-filter #search\{\s*grid-column:1;grid-row:2;/);
 assert.match(css,/#dock-filter #space-reset\{\s*grid-column:2;grid-row:2;/);
 assert.match(css,/grid-template-columns:minmax\(0,1fr\) auto/);
});
