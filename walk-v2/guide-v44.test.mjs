import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GUIDE_CHAPTERS,guideIndex} from './guide-v44.mjs';
const html = readFileSync(new URL('./guide-v44.html',import.meta.url),'utf8');
const css = readFileSync(new URL('./guide-v44.css',import.meta.url),'utf8');
test('guide retains integration IDs exactly once and starts hidden',()=>{
 for(const id of ['guide','start','guide-dismiss','look-mode']) assert.equal([...html.matchAll(new RegExp('\\bid="'+id+'"','g'))].length,1,id);
 assert.match(html,/<section[^>]+id="guide"[^>]+hidden/);assert.match(html,/id="look-mode"[^>]+aria-pressed="false"/);
});
test('chapter and selector order match model; only first chapter starts visible',()=>{
 assert.deepEqual([...html.matchAll(/data-guide-chapter="([a-z]+)"/g)].map(m=>m[1]),GUIDE_CHAPTERS);
 assert.deepEqual([...html.matchAll(/data-guide-step="(\d+)"/g)].map(m=>Number(m[1])),[0,1,2,3]);
 assert.equal([...html.matchAll(/data-guide-chapter="[a-z]+" hidden/g)].length,3);
});
test('guide selection is bounded and rejects invalid indices',()=>{
 assert.deepEqual([-1,0,1,3,4,99,NaN,1.3].map(i=>guideIndex(i)),[0,0,1,3,3,3,0,0]);assert.equal(guideIndex(0,0),0);
});
test('guide has reduced motion, a finite demo cycle and no external resources',()=>{
 assert.match(css,/prefers-reduced-motion:reduce/);assert.doesNotMatch(css,/\binfinite\b/);assert.doesNotMatch(html,/(?:src|href)="https?:/);assert.match(html,/aria-live="polite"/);assert.match(html,/aria-modal="false"/);
});

test('replay and visible progression preserve the exit action and original controls',()=>{
 assert.match(html,/data-guide-replay[^>]+aria-label="Demonstration wiederholen"/);
 assert.match(html,/data-guide-next[^>]*><span>Weiter<\/span>/);
 assert.match(css,/block-size:204px/);assert.match(css,/data-demo="true"/);
 assert.match(css,/4s ease-in-out 1 both/);assert.match(css,/guide-v44-pan-touch/);
 assert.match(css,/data-page-visible="false"/);
});
