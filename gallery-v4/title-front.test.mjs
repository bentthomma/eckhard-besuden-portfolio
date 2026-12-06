import test from 'node:test';
import assert from 'node:assert/strict';
import {titleFrontClip,titleFrontFrames,titleFrontRadius,sharedFrontFrames,softFrontDiameter,SOFT_FRONT_SOLID} from './components/title-front.mjs';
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

test('single soft viewport mask begins at zero and reaches full opacity at every corner',()=>{
 for(const g of [{w:320,h:568},{w:390,h:844},{w:844,h:390},{w:1440,h:900},{w:2560,h:1080}]){
  const frames=sharedFrontFrames(g),d=softFrontDiameter(g);
  assert.deepEqual(frames,[{maskSize:'0px 0px'},{maskSize:`${d}px ${d}px`}]);
  assert.ok(d/2*SOFT_FRONT_SOLID>Math.hypot(g.w/2,g.h/2));
 }
});
