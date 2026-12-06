import {slots,fit,bounds,exhibitSize,viewingPoint,clamp} from './walk-core.mjs';
export const NEW_ROOM=1,NEW_SLOTS=Object.freeze([0,1,2]),RANDOM_ROOM=2,RANDOM_SLOT=8,RANDOM_SPARE=9,ART_COUNT=24;
export const AUTO_INTERVAL=30000,SWITCH_DURATION=720;
export const omittedAt=(room,slot)=>room===RANDOM_ROOM&&slot===RANDOM_SPARE;
export const randomAt=(room,slot)=>room===RANDOM_ROOM&&slot===RANDOM_SLOT;
export const latestAt=(room,slot)=>room===NEW_ROOM&&NEW_SLOTS.includes(slot);
export function exhibitSlot(room,index){const s=slots(room)[index];if(randomAt(room,index))return{...s,x:0,z:bounds(room).back+.18,y:1.62,maxW:4.05,maxH:2.58,hero:true};if(latestAt(room,index))return{...s,y:1.58,maxW:2.34,maxH:2.08};return s}
export const randomSize=(work,slot)=>fit(work.width,work.height,slot.maxW,slot.maxH);
export function artworkSize(work,slot,room,index){return randomAt(room,index)||latestAt(room,index)?randomSize(work,slot):exhibitSize(work,slot,room,index)}
// Frame the whole exhibition wall when the viewport permits. On portrait
// screens use the furthest safe overview and allow a natural look-around.
export function wallOverview(kind,fov,aspect){const random=kind==='random',slot=exhibitSlot(random?RANDOM_ROOM:NEW_ROOM,random?RANDOM_SLOT:1),halfV=Math.tan(fov*Math.PI/360),halfH=halfV*Math.max(.25,aspect),width=random?4.05:8.14,height=random?3.05:2.85;const distance=clamp(Math.max(width/(2*halfH*.88),height/(2*halfV*.82)),random?3.65:4.4,8.35);return{slot,point:viewingPoint(slot,distance),distance}}
export function eligible(w){return typeof w?.path==='string'&&w.path.startsWith('assets/bilder/')&&!w.path.split('/').includes('..')&&Number.isFinite(w.width)&&Number.isFinite(w.height)&&w.width>0&&w.height>0&&!/(zertifikat|flanell|schirm|testbild|tragebeutel)/i.test(w.file||w.path)}
const year=w=>Number.isFinite(Number(w.year))?Number(w.year):0;
const published=w=>{const value=w.published_at;if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value))return null;const time=Date.parse(value);return Number.isFinite(time)&&time<=Date.now()?time:null};
export function latestSelection(works,count=3,exclude=new Set()){
 const pool=works.filter(w=>eligible(w)&&!exclude.has(w.path)),dated=pool.filter(w=>published(w)!==null),usePublication=dated.length>=count,ordered=(usePublication?dated:pool).slice().sort((a,b)=>(usePublication?published(b)-published(a):year(b)-year(a))||year(b)-year(a)||a.path.localeCompare(b.path,'de'));
 return{basis:usePublication?'publication':'year',works:ordered.slice(0,count)}
}
// A shuffle bag visits every eligible artwork before recycling. Never selects
// the currently displayed work as its first item of the next cycle.
export function shuffleBag(pool,{current=null,rng=Math.random}={}){
 const unique=[...new Map(pool.filter(eligible).map(w=>[w.path,w])).values()];let previous=current,queue=[];
 function refill(){queue=unique.slice();for(let i=queue.length-1;i>0;i--){const j=Math.min(i,Math.floor(Math.max(0,rng())*(i+1)));[queue[i],queue[j]]=[queue[j],queue[i]]}if(queue.length>1&&queue[0].path===previous){[queue[0],queue[1]]=[queue[1],queue[0]]}}
 refill();if(current)queue=queue.filter(w=>w.path!==current);
 return{next(){if(!queue.length)refill();const w=queue.shift()||null;if(w?.path===previous&&unique.length<=1)return null;if(w)previous=w.path;return w},get size(){return unique.length},get remaining(){return queue.length}}
}
export const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
export function dissolve(now,start,duration=SWITCH_DURATION){const t=Math.min(1,Math.max(0,(now-start)/duration));return{incoming:ease(t/.62),outgoing:1-ease((t-.38)/.62),done:t>=1}}
// Auto changes require presence in the exhibition room, an elapsed dwell
// interval, and no active work inspection. Explicit next overrides the dwell.
export function canSwitch({now,due,near,held,ready,manual=false,paused=false}){return ready&&!paused&&(manual||(near&&!held&&now>=due))}
