import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {MOTION} from './gallery-core.mjs';
import {MOTION_EASE,motionProgress} from './components/motion-curve.mjs';
import {splatGrowth} from './components/paint-splats.mjs';
const html=await readFile(new URL('./index.html',import.meta.url),'utf8'),css=await readFile(new URL('./components/canvas-preview.css',import.meta.url),'utf8');
test('a single S curve starts and ends nearly motionless, including pigment growth',()=>{
 assert.equal(MOTION.ease,MOTION_EASE);assert.equal(motionProgress(0),0);assert.equal(motionProgress(1),1);
 const d={birth:0,duration:1},v=(a,b)=>(splatGrowth(d,b)-splatGrowth(d,a))/(b-a),mid=v(.44,.46);
 assert.ok(v(0,.01)<mid*.01);assert.ok(v(.99,1)<mid*.01);
 let last=0;for(let i=0;i<=100;i++){const x=motionProgress(i/100);assert.ok(x>=last);last=x;}
});
test('black and scrollbar guards are installed before external styles and the first dark wordmark is hidden',()=>{
 const critical=html.indexOf('html.intro-boot{background:#10100f}'),style=html.indexOf('<link rel="stylesheet"');
 assert.ok(critical>=0&&critical<style);assert.ok(html.indexOf('galleryRoot.classList.add("intro-boot")')<style);
 assert.match(html,/html\.canvas-preview:not\(\.canvas-complete\) body\{overflow:hidden/);
 assert.match(css,/\.dark-intro-wordmark span,\.dark-intro \.preview-wordmark img\{[^}]*opacity:0/);
 assert.match(css,/span\+span\{animation-delay:calc\(var\(--intro-dark-start,100ms\) \+ 110ms\)/);
});

test('every named navigation destination uses one slow paper transition, not an immediate page swap',async()=>{
 const js=await readFile(new URL('./gallery.js',import.meta.url),'utf8');
 assert.ok(MOTION.journeyCover>=1000);assert.ok(MOTION.journeyReveal>=2600);
 assert.match(html,/id="site-journey-veil"/);assert.match(js,/pageJourney.run\(next,\(\)=>commitNavigation\(next,force\)/);assert.match(js,/spatial.goTo\(next==='works'\?'intro':next,\{instant:true\}\)/);
});
