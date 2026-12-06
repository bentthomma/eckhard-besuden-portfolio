// Deterministic ink splats. The original paintings are never re-rendered or moved.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const random=(seed,n)=>{let x=Math.imul(seed+17,0x45d9f3b)^Math.imul(n+31,0x119de1f3);x=Math.imul(x^(x>>>16),0x45d9f3b);return ((x^(x>>>16))>>>0)/4294967295;};
export function splatPlan(w,h){
 const columns=clamp(Math.round(3.5*w/h),3,7),drops=[];
 for(let row=0;row<4;row++)for(let col=0;col<columns;col++){
  const seed=row*11+col+1,r=n=>random(seed,n),x=(col+.5+(r(1)-.5)*.34)/columns;
  const y=[.025,.305,.595,.895][row]+(r(2)-.5)*(row===0?.10:.17);
  const birth=[.018,.22,.435,.62][row]+r(3)*(row===0?.13:.17);
  const rx=(.76+r(4)*.27)/columns,ry=[.23,.22,.24,.235][row]*(.76+r(5)*.48);
  drops.push({seed,x,y,rx,ry,birth,duration:Math.min(.48+r(6)*.1,.995-birth),satellite:false});
  if(row<3){const sx=clamp(x+(r(7)<.5?-1:1)*(.23+r(8)*.19)/columns,.018,.982);drops.push({seed:seed+91,x:sx,y:y+.155+r(9)*.07,rx:(.09+r(10)*.16)/columns,ry:.025+r(11)*.045,birth:birth+.095,duration:.27,satellite:true});}
 }
 return drops;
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
export function splatGrowth(drop,t){return smooth((t-drop.birth)/drop.duration)*1.48;}
export function paperOpacity(t){return 1-smooth((t-.89)/.11);}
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
