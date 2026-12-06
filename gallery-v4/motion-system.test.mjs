import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {MOTION,motionProperties} from './gallery-core.mjs';
import {IDENTITY_EASE,ART_REVEAL_EASE,INTRO} from './components/intro-clock.mjs';
const js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
const build=await readFile(new URL('./build.mjs',import.meta.url),'utf8');
test('intro and interaction reveals share the same easing, with appropriate duration tiers',()=>{
 assert.equal(IDENTITY_EASE,MOTION.ease);assert.equal(ART_REVEAL_EASE,MOTION.ease);
 assert.equal(motionProperties()['--motion-ease'],MOTION.ease);
 assert.equal(motionProperties()['--motion-panel-exit'],MOTION.panelExit+'ms');
 assert.ok(MOTION.press<MOTION.panelExit&&MOTION.panelExit<MOTION.enter&&MOTION.enter<INTRO.art.duration);
 assert.ok(js.includes('duration:show?MOTION.panel:MOTION.panelExit,easing:MOTION.ease'));
});
test('explicit Beppo exclusion also applies to copied artwork files',()=>{
 assert.match(build,/assets\/bilder\/tiere\/2025-beppo-testbild\.jpg/);
 assert.match(build,/rawSource\.filter\(w=>!excludedNotices\.has\(w\.path\)\)/);
 assert.match(build,/filter:p=>!excludedNotices\.has\(/);
});
