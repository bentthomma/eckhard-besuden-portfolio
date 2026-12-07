import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {STREAMING,predictedCamera,cameraVelocity,selectStreamingItems,requestPriority} from './components/streaming.mjs';
test('predict actual frame movement with capped 260ms lead, independent of zoom and world rebase',()=>{
 const g={w:400,h:800},c={x:200,y:0};assert.equal(STREAMING.horizon,260);
 assert.deepEqual(cameraVelocity({x:0,y:0},{x:16,y:-8},16),{x:1,y:-.5});
 assert.deepEqual(predictedCamera(c,{x:1,y:-.5},g,1),{x:380,y:-130});
 assert.deepEqual(predictedCamera(c,{x:100,y:-100},g,2),{x:290,y:-180});
});
const item=(id,x,y=0)=>({id,box:{x,y,width:40,height:40},cell:{kind:'work'}});
test('visible art beats prediction and loaded retention; no visible node discarded for a nominal cap',()=>{
 const geometry={w:200,h:200},camera={x:0,y:0},ahead={x:80,y:0};
 const current=[item('visible-a',0),item('visible-b',-90),item('edge',-140)],predicted=[item('future',120)],retained=[item('cached',-150)];
 let result=selectStreamingItems({current,predicted,retained,camera,ahead,geometry,limit:3,retainMargin:100});
 assert.deepEqual(result.map(x=>x.id),['visible-a','visible-b','future']);assert.ok(requestPriority(result[1])<0);assert.ok(requestPriority(result[2])>=0);
 result=selectStreamingItems({current,predicted,retained,camera,ahead,geometry,limit:1,retainMargin:100});assert.equal(result.length,2);assert.ok(result.every(x=>x.visible));
});
test('retain loaded tiles in the outer band but drop distant and speculative extras',()=>{
 const geometry={w:200,h:200},camera={x:0,y:0},ahead={x:0,y:0};
 const current=[item('visible',0),item('near',130)],retained=[item('cached',-150),item('far',-1000)];
 const result=selectStreamingItems({current,predicted:[],retained,camera,ahead,geometry,limit:2,retainMargin:100});
 assert.deepEqual(result.map(x=>x.id),['visible','cached']);
});
test('runtime uses frame velocity before rebase, bounded predicted selection, shared decode budget',async()=>{
 const s=await readFile(new URL('./components/spatial-gallery.mjs',import.meta.url),'utf8');
 assert.match(s,/velocity=cameraVelocity\(previous,camera,elapsed\)/);assert.match(s,/selectStreamingItems\(\{/);assert.match(s,/queue.reserve\(\)/);assert.match(s,/function freeze\(\)\{paused=true;queue.setPaused\(true\)/);
});
