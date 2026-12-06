import test from 'node:test';
import assert from 'node:assert/strict';
import {titleFrontClip,titleFrontFrames,titleFrontRadius,sharedFrontFrames} from './components/title-front.mjs';
test('one front uses the title, not the individual work centre',()=>{
 assert.equal(titleFrontClip({x:240,y:-160},80,false),'circle(80px at -240px 160px)');
 assert.equal(titleFrontClip({x:-500,y:-160},80,false),'circle(80px at 500px 160px)');
});
test('all tile-local paths agree in world coordinates',()=>{
 const path=(b)=>titleFrontClip(b,90).match(/-?\d+(?:\.\d+)?/g).map(Number).map((n,i)=>+(n+(i%2?b.y:b.x)).toFixed(3));
 assert.deepEqual(path({x:240,y:-160}),path({x:-500,y:200}));
});
test('front exceeds all four viewport corners and shares path commands',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900],[2560,1080]]){
  const r=titleFrontRadius({w,h});assert.ok(r>Math.hypot(w/2,h/2)*1.15);
  const f=titleFrontFrames({x:30,y:40},{w,h});assert.equal(f[0].clipPath.replace(/-?\d+(?:\.\d+)?/g,'#'),f[1].clipPath.replace(/-?\d+(?:\.\d+)?/g,'#'));
 }
});

test('single viewport front starts at the title and reaches all four corners',()=>{for(const g of [{w:320,h:568},{w:1440,h:900},{w:2560,h:1080}]){const frames=sharedFrontFrames(g);assert.equal(frames.length,2);assert.equal(frames[0].clipPath,'circle(0px at 50% 50%)');assert.equal(frames[1].clipPath,`circle(${titleFrontRadius(g)}px at 50% 50%)`);assert.ok(titleFrontRadius(g)>Math.hypot(g.w/2,g.h/2));}});
