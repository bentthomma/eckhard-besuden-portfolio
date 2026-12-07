import test from 'node:test';import assert from 'node:assert/strict';
import {imageQueue,gallerySource,detailSource,assetUrl} from './components/image-loader.mjs';
class MockImage extends EventTarget{
 constructor(log,id){super();this.log=log;this.id=id;this.isConnected=true;this.complete=false;this.naturalWidth=0;this.value=null;}
 set src(value){this.value=value;this.log.push(this.id);}
 hasAttribute(name){return name==='src'&&this.value!==null;}
 removeAttribute(name){if(name==='src')this.value=null;}
}
const wait=()=>new Promise(r=>queueMicrotask(r));
test('visible priority and strict concurrent jobs',async()=>{const log=[],q=imageQueue(2);const a=new MockImage(log,'prefetch'),b=new MockImage(log,'visible1'),c=new MockImage(log,'visible2');q.add('a',a,'/a',30);q.add('b',b,'/b',-1000);q.add('c',c,'/c',-999);q.pump();assert.deepEqual(log,['visible1','visible2']);assert.equal(q.stats().running,2);b.dispatchEvent(new Event('load'));await wait();assert.deepEqual(log,['visible1','visible2','prefetch']);assert.equal(q.stats().running,2);});
test('newly visible queued work is reprioritized',async()=>{const log=[],q=imageQueue(1),a=new MockImage(log,'a'),b=new MockImage(log,'b'),c=new MockImage(log,'c');q.add('a',a,'/a',-1000);q.add('b',b,'/b',10);q.add('c',c,'/c',20);q.pump();q.add('c',c,'/c',-900);a.dispatchEvent(new Event('load'));await wait();assert.deepEqual(log,['a','c']);});
test('eviction releases logical slot; detached queued images never get src',async()=>{const log=[],q=imageQueue(1),a=new MockImage(log,'a'),b=new MockImage(log,'b'),c=new MockImage(log,'c');q.add('a',a,'/a',0);q.add('b',b,'/b',1);q.add('c',c,'/c',2);q.pump();b.isConnected=false;q.remove('a');await wait();assert.deepEqual(log,['a','c']);assert.equal(a.value,null);assert.equal(q.stats().running,1);});
test('error advances queue and pause prevents new starts',async()=>{const log=[],q=imageQueue(1),a=new MockImage(log,'a'),b=new MockImage(log,'b');q.add('a',a,'/a',0);q.add('b',b,'/b',1);q.pump();q.setPaused(true);a.dispatchEvent(new Event('error'));await wait();assert.deepEqual(log,['a']);assert.equal(q.stats().running,0);q.setPaused(false);await wait();assert.deepEqual(log,['a','b']);});
test('same key cannot issue duplicate request',()=>{const log=[],q=imageQueue(3),a=new MockImage(log,'a');q.add('a',a,'/a',0);q.add('a',a,'/a',-1);q.pump();q.add('a',a,'/a',-2);q.pump();assert.deepEqual(log,['a']);});
test('unapproved candidates do not replace source in detail',()=>{const w={path:'assets/bilder/a b.jpg',variants:[{kind:'candidate',path:'assets/derived/c.webp',width:2400}]};assert.equal(detailSource(w),'/assets/bilder/a%20b.jpg');assert.equal(gallerySource(w,320),'/assets/bilder/a%20b.jpg');});
test('gallery uses the smallest sufficient variant; detail is separate',()=>{const w={path:'assets/bilder/a.jpg',variants:[{kind:'gallery',path:'assets/derived/320.webp',width:320},{kind:'gallery',path:'assets/derived/640.webp',width:640},{kind:'approved-detail',path:'assets/derived/detail.webp',width:2400}]};assert.equal(gallerySource(w,300),'/assets/derived/320.webp');assert.equal(gallerySource(w,400),'/assets/derived/640.webp');assert.equal(detailSource(w),'/assets/derived/detail.webp');assert.equal(assetUrl('assets/bilder/ä#?.jpg'),'/assets/bilder/%C3%A4%23%3F.jpg');});

test('only first two visible requests get high fetch priority',()=>{const log=[],q=imageQueue(4),nodes=Array.from({length:4},(_,i)=>new MockImage(log,String(i)));nodes.forEach((n,i)=>q.add(String(i),n,'/'+i,i===3?1:-1000+i));q.pump();assert.deepEqual(nodes.map(n=>n.fetchPriority),['high','high','auto','low']);});

test('base request occupies its slot until decode resolves; upgrades cannot bypass queue',async()=>{
 const log=[],q=imageQueue(1),a=new MockImage(log,'a'),b=new MockImage(log,'b');let finish;
 a.decode=()=>new Promise(resolve=>finish=resolve);
 q.add('a',a,'/a',-1000);q.add('b',b,'/b',0);q.pump();a.dispatchEvent(new Event('load'));await wait();
 assert.deepEqual(log,['a']);assert.equal(q.stats().running,1);assert.equal(q.reserve(),null);finish();await wait();await wait();assert.deepEqual(log,['a','b']);
 b.dispatchEvent(new Event('load'));await wait();const release=q.reserve();assert.equal(typeof release,'function');assert.equal(q.stats().reserved,1);release();release();assert.equal(q.stats().reserved,0);
});
test('reserved upgrade slot shares the strict capacity and releases pending visible work',async()=>{
 const log=[],q=imageQueue(1),a=new MockImage(log,'visible');const release=q.reserve();q.add('a',a,'/a',-1000);q.pump();assert.deepEqual(log,[]);release();await wait();assert.deepEqual(log,['visible']);q.setPaused(true);assert.equal(q.reserve(),null);
});
