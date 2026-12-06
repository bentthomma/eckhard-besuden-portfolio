import test from 'node:test';
import assert from 'node:assert/strict';
// Deterministic DOM/WAAPI contract harness. Not a browser rendering test.
const media={matches:false,addEventListener(){}};
globalThis.matchMedia=()=>media;
globalThis.document={hidden:false,addEventListener(){},querySelectorAll(){return []}};
globalThis.window={addEventListener(){}};
globalThis.innerHeight=800;
globalThis.innerWidth=1000;
globalThis.getComputedStyle=node=>({opacity:String(node.renderOpacity??1),display:'block'});
let observer;
globalThis.IntersectionObserver=class{
 constructor(fn){this.fn=fn;this.targets=new Set();observer=this}
 observe(node){this.targets.add(node)}
 unobserve(node){this.targets.delete(node)}
 show(node){this.fn([{target:node,isIntersecting:true}])}
};
const {panelOpen,settlePanels,watchArt,unwatchArt,revealElement,cancelEffect,captureGrid,moveGrid}=await import('./motion.mjs');
class Node extends EventTarget{
 constructor({hidden=false,height=180,left=0,top=0,width=100}={}){
  super();this.hidden=hidden;this.inert=hidden;this.dataset={};this.style={height:'',overflow:'',opacity:''};this.naturalH=height;this.left=left;this.top=top;this.width=width;this.isConnected=true;this.animations=[];this.complete=false;this.naturalWidth=0;
 }
 getBoundingClientRect(){const height=this.hidden?0:this.renderHeight??this.naturalH;return {height,width:this.width,left:this.left,top:this.top,bottom:this.top+height,right:this.left+this.width}}
 animate(frames,options){
  const n=this,a={frames,options,cancelled:false,onfinish:null,cancel(){this.cancelled=true;n.renderHeight=null;n.renderOpacity=null}};
  this.animations.push(a);return a
 }
}
test('panel opening starts at zero and finishes at its natural height',()=>{
 const n=new Node({hidden:true});panelOpen(n,true);
 assert.equal(n.hidden,false);assert.equal(n.inert,false);
 const a=n.animations[0];assert.deepEqual(a.frames.map(f=>f.height),['0px','180px']);
 a.onfinish();assert.equal(n.hidden,false);assert.equal(n.style.height,'');assert.equal(n.style.overflow,'')
});
test('mid-flight reversal starts at rendered height and stale callback cannot close new state',()=>{
 const n=new Node({hidden:true});panelOpen(n,true);const first=n.animations.at(-1);
 n.renderHeight=70;n.renderOpacity=.4;panelOpen(n,false);const second=n.animations.at(-1);
 assert.ok(first.cancelled);assert.equal(n.inert,true);assert.equal(second.frames[0].height,'70px');
 n.renderHeight=40;n.renderOpacity=.2;panelOpen(n,true);const third=n.animations.at(-1);
 assert.ok(second.cancelled);assert.equal(third.frames[0].height,'40px');assert.equal(n.inert,false);
 second.onfinish();assert.equal(n.hidden,false);third.onfinish();assert.equal(n.dataset.panelOpen,'true')
});
test('closing is immediately inert, and settle finishes requested hidden state',()=>{
 const n=new Node();panelOpen(n,false);assert.equal(n.inert,true);assert.equal(n.hidden,false);
 settlePanels();assert.equal(n.hidden,true);assert.equal(n.style.overflow,'')
});
test('reduced motion bypasses animations',()=>{
 media.matches=true;try{const n=new Node({hidden:true});panelOpen(n,true);assert.equal(n.animations.length,0);assert.equal(n.hidden,false);assert.equal(revealElement(n),undefined)}finally{media.matches=false}
});
test('art reveal requires actual image load AND intersection, runs only once for asset',()=>{
 const a=new Node();watchArt(a,'unique-a');observer.show(a);assert.equal(a.animations.length,0);
 a.complete=true;a.naturalWidth=100;a.dispatchEvent(new Event('load'));assert.equal(a.animations.length,1);assert.ok(!observer.targets.has(a));
 const b=new Node();b.complete=true;b.naturalWidth=100;watchArt(b,'unique-a');assert.ok(!observer.targets.has(b));assert.equal(b.animations.length,0);cancelEffect(a)
});
test('unmounted art loses observer and cannot reveal later',()=>{
 const a=new Node();watchArt(a,'unique-b');unwatchArt(a);observer.show(a);a.complete=true;a.naturalWidth=100;a.dispatchEvent(new Event('load'));assert.equal(a.animations.length,0);assert.ok(!observer.targets.has(a))
});
test('grid reflow animates surviving visible tiles from previous positions',()=>{
 const a=new Node({left:10,top:40}),b=new Node({left:120,top:40});const grid={children:[a,b]};a.parentNode=b.parentNode=grid;
 const before=captureGrid(grid);a.left=120;a.top=70;b.parentNode=null;grid.children=[a];moveGrid(grid,before);
 assert.equal(a.animations.length,1);assert.equal(a.animations[0].frames[0].translate,'-110px -30px');assert.equal(b.animations.length,0);cancelEffect(a)
});

test('floating panel reverses from rendered state and rejects stale completion',async()=>{
 const {setFloatingPanel}=await import('./design-motion.mjs');
 const n=new Node({hidden:true});n.setAttribute=()=>{};
 const first=setFloatingPanel(n,true);assert.equal(n.hidden,false);assert.equal(n.inert,false);
 n.renderOpacity=.5;const close=setFloatingPanel(n,false);assert.ok(first.cancelled);assert.equal(n.inert,true);assert.equal(close.frames[0].opacity,'0.5');
 n.renderOpacity=.3;const again=setFloatingPanel(n,true);assert.ok(close.cancelled);assert.equal(again.frames[0].opacity,'0.3');close.onfinish();assert.equal(n.hidden,false);again.onfinish();assert.equal(n.hidden,false);
 setFloatingPanel(n,false,{animate:false});assert.equal(n.hidden,true);assert.equal(n.inert,true)
});
