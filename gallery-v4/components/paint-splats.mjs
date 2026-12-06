// Deterministic ink splats. The original paintings are never re-rendered or moved.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const random=(seed,n)=>{let x=Math.imul(seed+17,0x45d9f3b)^Math.imul(n+31,0x119de1f3);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967295;};
// Hand-composed, interleaved origins. Birth order is independent of position.
const ORIGINS=Object.freeze([
 [.16,.19,.035],[.83,.73,.072],[.105,.53,.105],[.82,.12,.15],
 [.30,.88,.181],[.61,.28,.235],[.055,.87,.29],[.94,.41,.35],
 [.35,.075,.69],[.55,.80,.46],[.29,.39,.515],[.71,.94,.575],
 [.49,.55,.625],[.965,.955,.395]
]);
// Fit the final coverage to the viewport once, rather than using a large
// global dissolve. Assign each small sample cell to the closest ink shape.
function fitCoverage(main,w,h){
 const stepsX=Math.max(36,Math.ceil(w/24)),stepsY=Math.max(36,Math.ceil(h/24));
 const shapes=main.map(d=>splatContour(d.seed%12).map(p=>Math.hypot(...p)));
 const reach=main.map(()=>0),tau=Math.PI*2;
 for(let j=0;j<=stepsY;j++)for(let i=0;i<=stepsX;i++){
  const x=i/stepsX,y=j/stepsY;let best=-1,cost=Infinity;
  for(let k=0;k<main.length;k++){
   const d=main[k],dx=(x-d.x)*w/d.stretch,dy=(y-d.y)*h*d.stretch;
   const q=((Math.atan2(dy,dx)+tau)%tau)/tau*shapes[k].length,idx=Math.floor(q);
   const r=Math.max(.4,Math.min(shapes[k][idx],shapes[k][(idx+1)%shapes[k].length])-.012);
   const need=Math.hypot(dx,dy)/(r*.955*1.48);
   if(need<cost){cost=need;best=k;}
  }
  reach[best]=Math.max(reach[best],cost);
 }
 // The margin covers the space between samples and the stamp's antialias rim.
 const margin=Math.hypot(w/stepsX,h/stepsY)*.4;
 return main.map((d,i)=>{const r=reach[i]*1.018+margin;return {...d,rx:r*d.stretch/w,ry:r/d.stretch/h};});
}
export function splatPlan(w,h){
 const aspect=Math.sqrt(clamp(w/h,.62,1.65)),short=Math.min(w,h);
 const main=fitCoverage(ORIGINS.map(([x,y,birth],i)=>{
  const seed=i+1,r=n=>random(seed,n),delay=birth+(r(3)-.5)*.014;
  return {seed,x:clamp(x+(r(1)-.5)*.032,.025,.975),y:clamp(y+(r(2)-.5)*.032,.025,.975),birth:delay,duration:.969+r(6)*.028-delay,stretch:aspect*(.80+r(4)*.40),satellite:false};
 }),w,h);
 const satellites=main.slice(0,12).map((d,i)=>{
  const seed=d.seed+91,r=n=>random(seed,n),a=r(7)*Math.PI*2,dist=short*(.048+r(8)*.057),radius=short*(.012+r(10)*.025);
  return {seed,x:clamp(d.x+Math.cos(a)*dist/w,.012,.988),y:clamp(d.y+Math.sin(a)*dist/h,.012,.988),rx:radius*(.8+r(11)*.45)/w,ry:radius*(.72+r(12)*.55)/h,birth:d.birth+.065+r(9)*.075,duration:.29+r(13)*.11,satellite:true};
 });
 return [...main,...satellites];
}
// Uneven, solid-centred shapes with rounded lobes and a few sharp ink fingers.
export function splatContour(seed,count=144){
 const r=n=>random(seed,n),a0=r(2)*Math.PI*2;
 const spikes=Array.from({length:5},(_,i)=>({a:a0+i*2*Math.PI/5+(r(12+i)-.5)*.55,h:.13+.24*r(19+i),w:.075+.14*r(28+i)}));
 return Array.from({length:count},(_,i)=>{const a=i/count*Math.PI*2;
  let radius=.76+.075*Math.sin(a*3+r(4)*6.28)+.07*Math.sin(a*5+r(5)*6.28)+.035*Math.sin(a*9+r(6)*6.28)+.018*Math.sin(a*17+r(7)*6.28);
  for(const s of spikes){const d=Math.atan2(Math.sin(a-s.a),Math.cos(a-s.a));radius+=s.h*Math.exp(-.5*(d/s.w)**2);}
  return [Math.cos(a)*radius,Math.sin(a)*radius];
 });
}
export function splatGrowth(drop,t){
 const p=clamp((t-drop.birth)/drop.duration,0,1);
 // Grow gently but keep moving late; avoid a rapid mid-phase rush.
 const u=clamp((p-.92)/.08,0,1),q=p>.92?.92+.08*(u+u*u-u*u*u):p;
 return Math.pow(q,.82)*(.8+.2*q)*1.48;
}
export function paperOpacity(t){return 1-smooth((t-.975)/.025);}
export function surfaceSize(w,h,dpr=1){const scale=Math.min(1.25,Math.max(1,dpr),Math.sqrt(1250000/(w*h)));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
function createStamp(seed){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');const pts=splatContour(seed);ctx.fillStyle='#000';
 // A narrow antialiased rim, not a diffuse blur. Solid cores reveal full colour.
 for(const [scale,alpha] of [[1,.28],[.982,.65],[.955,1]]){ctx.globalAlpha=alpha;ctx.beginPath();pts.forEach(([x,y],i)=>{const X=128+x*100*scale,Y=128+y*100*scale;if(i)ctx.lineTo(X,Y);else ctx.moveTo(X,Y);});ctx.closePath();ctx.fill();}return c;
}
export function mountSplashReveal(el,g,{elapsed,start,duration}){
 const canvas=document.createElement('canvas');canvas.className='paint-splat-cover';canvas.setAttribute('aria-hidden','true');const size=surfaceSize(g.w,g.h,window.devicePixelRatio||1);canvas.width=size.width;canvas.height=size.height;
 const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return null;
 const sprites=new Map();const drops=splatPlan(g.w,g.h).map(d=>{const seed=d.seed%12;if(!sprites.has(seed))sprites.set(seed,createStamp(seed));return {...d,stamp:sprites.get(seed)};});
 const w=canvas.width,h=canvas.height;let frame=0,timer=0,stopped=false,last=-Infinity;
 function draw(t){ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.globalAlpha=paperOpacity(t);ctx.fillRect(0,0,w,h);ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-out';
  for(const d of drops){const s=splatGrowth(d,t);if(s<=.001)continue;const a=d.rx*w*s*2.56,b=d.ry*h*s*2.56;ctx.drawImage(d.stamp,d.x*w-a/2,d.y*h-b/2,a,b);}
  ctx.globalCompositeOperation='source-over';
 }
 function tick(now){frame=0;if(stopped)return;const t=clamp((elapsed()-start)/duration,0,1);if(now-last>=15||t>=1){draw(t);last=now;}if(t>=1){canvas.remove();return;}frame=requestAnimationFrame(tick);}
 draw(clamp((elapsed()-start)/duration,0,1));el.append(canvas);el.classList.add('paint-splats-active');const wait=Math.max(0,start-elapsed());if(wait>16)timer=setTimeout(()=>{timer=0;frame=requestAnimationFrame(tick);},wait);else frame=requestAnimationFrame(tick);
 return {dispose({settle=false}={}){if(stopped)return;stopped=true;clearTimeout(timer);cancelAnimationFrame(frame);if(settle&&canvas.isConnected&&canvas.animate){const a=canvas.animate([{opacity:1},{opacity:0}],{duration:360,easing:'ease-out',fill:'forwards'});a.finished.then(()=>canvas.remove(),()=>canvas.remove());}else canvas.remove();el.classList.remove('paint-splats-active');}};
}
