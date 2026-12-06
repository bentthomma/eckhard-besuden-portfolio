import test from 'node:test';import assert from 'node:assert/strict';
import {INTRO,elapsedAt,remainingDelay,phaseProgress,entryOffset} from './components/intro-clock.mjs';
test('one common timeline, no delay after final stage',()=>{assert.equal(INTRO.dock.start+INTRO.dock.duration,INTRO.end);assert.equal(INTRO.art.start+INTRO.art.duration+INTRO.stagger,2450);});
test('canvas covers wordmark before full wordmark opacity',()=>{assert.ok(INTRO.canvas.start<INTRO.wordmark.start);assert.ok(INTRO.canvas.duration<INTRO.wordmark.start+INTRO.wordmark.duration);});
test('late catalogue joins name reveal rather than replaying it',()=>{assert.equal(remainingDelay(INTRO.wordmark,1100),-300);assert.ok(Math.abs(phaseProgress(INTRO.wordmark,1100)-3/7)<1e-9);});
test('art decoded after reveal window starts at final state',()=>{assert.equal(phaseProgress(INTRO.art,2600,180),1);assert.equal(remainingDelay(INTRO.art,2600,180),-720);});
test('radial stagger is bounded and deterministic',()=>{assert.equal(entryOffset(0,0),0);assert.equal(entryOffset(100,100),180);assert.equal(entryOffset(-1,-1),entryOffset(1,1));});
test('shared clock clamps negative and post-intro values',()=>{assert.equal(elapsedAt(100,50),0);assert.equal(elapsedAt(100,2800),2600);assert.equal(elapsedAt(100,1700),1600);});
