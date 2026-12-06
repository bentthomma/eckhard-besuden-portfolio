import test from 'node:test';import assert from 'node:assert/strict';
import {INTRO,elapsedAt,remainingDelay,phaseProgress,entryOffset} from './components/intro-clock.mjs';
test('single quiet timeline ends with navigation',()=>{assert.equal(INTRO.dock.start+INTRO.dock.duration,INTRO.end);assert.equal(INTRO.art.start+INTRO.art.duration+INTRO.stagger,5400);assert.equal(INTRO.end,5800);});
test('canvas opening lasts 2.8 seconds before the wordmark',()=>{assert.equal(INTRO.canvas.duration,2800);assert.ok(INTRO.wordmark.start>=INTRO.canvas.start+INTRO.canvas.duration);});
test('wordmark rests before art begins',()=>{assert.ok(INTRO.art.start-(INTRO.wordmark.start+INTRO.wordmark.duration)>=300);});
test('late catalogue joins elapsed wordmark fade',()=>{const mid=INTRO.wordmark.start+INTRO.wordmark.duration/2;assert.equal(remainingDelay(INTRO.wordmark,mid),-550);assert.equal(phaseProgress(INTRO.wordmark,mid),.5);});
test('late artwork finishes at current progress, not a replay',()=>{assert.equal(phaseProgress(INTRO.art,INTRO.end,INTRO.stagger),1);assert.equal(remainingDelay(INTRO.art,INTRO.end,INTRO.stagger),-1400);});
test('radial stagger bounded and deterministic',()=>{assert.equal(entryOffset(0,0),0);assert.equal(entryOffset(100,100),INTRO.stagger);assert.equal(entryOffset(-1,-1),entryOffset(1,1));});
test('shared clock clamps negative and post-intro values',()=>{assert.equal(elapsedAt(100,50),0);assert.equal(elapsedAt(100,7000),INTRO.end);assert.equal(elapsedAt(100,1700),1600);});
