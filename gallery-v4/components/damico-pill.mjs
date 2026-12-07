/* Adapted from bentthomma/UI-Bibliothek Pille/v9/index.html, commit
 d007468dc48e336c3a90fad450e6884007789700, blob 3760aaf7765829a2c1d185eb888f4f2fe47aa32d.
 Original analytic spring, orbit, ring, carry, gesture and idle lifecycle.
 Host integration, gallery actions, light palette, labels and accessible fallback adapted.
 No D'Amico app, demo content, production data or external dependencies. */
export function mountDamicoPill(host,{onAction,onOpen}={}){
 if(!host||typeof Path2D!=='function')return null;
 const root=document.createElement('nav');root.className='besuden-damico-pill';root.dataset.version='v9-besuden';root.dataset.open='false';root.setAttribute('aria-label','Galerie-Navigation');
 root.innerHTML="<canvas aria-hidden=\"true\"></canvas><div class=\"controls\"><div class=\"secondary\" id=\"besuden-v9-modules\" inert aria-hidden=\"true\">\n<button type=\"button\" class=\"action\" data-action=\"about\" aria-label=\"Philosophie\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 5c4-1 7 0 9 2v14c-2-2-5-3-9-2zM21 5c-4-1-7 0-9 2v14c2-2 5-3 9-2z\"/></svg><span>Philosophie</span></button>\n<button type=\"button\" class=\"action\" data-action=\"exhibitions\" aria-label=\"Ausstellungen\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M8 3v4m8-4v4M3 10h18M8 15h2m4 0h2\"/></svg><span>Termine</span></button>\n<button type=\"button\" class=\"action\" data-action=\"partner\" aria-label=\"Instagram\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"5\"/><path d=\"M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM17.5 6.5h.01\"/></svg><span>Instagram</span></button>\n<button type=\"button\" class=\"action\" data-action=\"contact\" aria-label=\"Kontakt\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"m4 7 8 6 8-6\"/></svg><span>Kontakt</span></button></div>\n<div class=\"primary\">\n<button type=\"button\" class=\"action\" data-action=\"search\" aria-label=\"Suchen und filtern\" aria-controls=\"dock-filter\" aria-expanded=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5\"/></svg><span>Suche</span></button>\n<button type=\"button\" class=\"action home\" aria-label=\"Werke; halten oder hochwischen für Navigation\" aria-expanded=\"false\" aria-controls=\"besuden-v9-modules\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3.5\" y=\"4.5\" width=\"17\" height=\"15\" rx=\"1.5\"/><path d=\"m4 16 5-5 4 4 3-3 4.5 4.5M16.8 8.5a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 0 1 2.6 0Z\"/></svg></button>\n<button type=\"button\" class=\"action\" data-action=\"menu\" aria-label=\"Menü öffnen\" aria-controls=\"besuden-v9-modules\" aria-expanded=\"false\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 8h14M5 16h14\"/></svg><span>Menü</span></button></div></div>";host.append(root);
 const home=root.querySelector('.home'),modules=root.querySelector('.secondary');
const buttons=Array.from(root.querySelectorAll('button')),nameOf=b=>b===home?'home':b.dataset.action;
const extra=['about','exhibitions','partner','contact'],order=[...extra,'search','home','menu'];
const orbit=['search','about','exhibitions','partner','contact','menu'];
const bands=[['search',-145,-75],['about',-75,-41],['exhibitions',-41,0],['partner',0,41],['contact',41,75],['menu',75,145]];
const DEAD=15,RETURN=9,HYST=5,HOLD=320,STABLE=40,HAPTIC_GAP=75;
const defaults=Object.freeze({enter:220,stagger:45,exit:200,ring:260,magnet:27,return:18,damping:.83,bend:12,touch:7,detent:10,confirm:16,tab:200});
const tune={...defaults},EXIT_STAGGER=22,FEEDBACK=70,TRACE=550,OUTLINE_FADE=170;
const palette={light:{surface:'#f9f8f5',outline:'#ded9d1',cream:'#292724',white:'#292724',ink:'#f9f8f5',muted:'#5d5850',baseRGB:[41,39,36],selectedRGB:[249,248,245]},dark:{surface:'#10151c',outline:'#303b49',cream:'#e6edf6',white:'#9bc5ff',ink:'#0b1017',muted:'#aab3bf',baseRGB:[230,237,246],selectedRGB:[11,16,23]}};
let C=palette[document.documentElement.dataset.theme==='dark'?'dark':'light'];
const selectedInk=fill=>fill>=.999?C.ink:'rgb('+C.baseRGB.map((v,i)=>Math.round(mix(v,C.selectedRGB[i],fill))).join(',')+')';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const options=new URLSearchParams(location.search),outlineEnabled=options.get('outline')!=='0',hapticEnabled=options.get('haptic')==='1';
const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:true});
if(!ctx||typeof Path2D!=='function'){root.remove();return null;}
function roundedPath(x,y,w,h,r){
  const p=new Path2D();rounded(p,x,y,w,h,r);return p;
}
function rounded(p,x,y,w,h,r){
  r=Math.max(0,Math.min(r,w/2,h/2));
  p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+h-r);p.quadraticCurveTo(x+w,y+h,x+w-r,y+h);p.lineTo(x+r,y+h);p.quadraticCurveTo(x,y+h,x,y+h-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);p.closePath();
}
// Path2D and labels are built once; geometry, metrics and static path are refreshed only on invalidation.
const items=Object.fromEntries(buttons.map(b=>{
  const name=nameOf(b),path=new Path2D(),secondary=extra.includes(name);
  for(const n of b.querySelector('svg').children){
    if(n.tagName.toLowerCase()==='path')path.addPath(new Path2D(n.getAttribute('d')));
    else rounded(path,Number(n.getAttribute('x')),Number(n.getAttribute('y')),Number(n.getAttribute('width')),Number(n.getAttribute('height')),Number(n.getAttribute('rx')||0));
  }
  return [name,{name,b,path,secondary,label:b.querySelector('span')?.textContent||'',font:'500 '+(secondary?12:11)+'px '+getComputedStyle(root).fontFamily,g:{},p:secondary?0:1,from:0,to:0,start:0,duration:0,x:0,y:0,size:0,labelY:0,alpha:1,halfLabel:0,labelPad:9}];
}));
const ordered=order.map(n=>items[n]),satellites=extra.map(n=>items[n]),visible=[];
let width=340,density=1,primaryGap=8,staticPath,dprQuery=null;
let capsuleWidth=180,capsule=0,capsulePerimeter=0,satelliteClip=null,carry=null,arrivalAt=-Infinity,detentAt=-Infinity,pendingDetent=null,ringP=0,ringAt=-Infinity,ringFrom=0;
let opened=false,sector='neutral',target='home',press=null,holdTimer=0,feedbackTimer=0,suppress=false,lastHaptic=-Infinity,frameId=0,lastFrame=0,returnAt=0,hidden=document.hidden,disposed=false,inFrame=false,directPress=null,lastDirect=null,hovered=null,activeTab='home';
const outline={mode:'idle',p:0,alpha:0,from:0,fromAlpha:0,at:0,speed:1/TRACE};
const abort=new AbortController(),listen=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal});
const channels={x:{p:170,v:0,to:170,omega:23},y:{p:166,v:0,to:166,omega:23},w:{p:48,v:0,to:48,omega:20},h:{p:48,v:0,to:48,omega:20},r:{p:24,v:0,to:24,omega:20},orbit:{p:2.5,v:0,to:2.5,omega:24,eps:.001},arc:{p:0,v:0,to:0,omega:23,eps:.001},press:{p:1,v:0,to:1,omega:38,eps:.0005},fill:{p:1,v:0,to:1,omega:52,eps:.002}};
const movers=Object.values(channels),arcSegments=[],outer={x:0,y:0};
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)},out=t=>1-Math.pow(1-clamp(t,0,1),3);
// Analytic damped spring. Re-targeting never discards velocity. Light overshoot is intentional for satellite/return movement.
function integrate(c,dt,omega,zeta=1,eps=.09){
  if(c.p===c.to&&c.v===0)return false;
  const d=c.p-c.to,v=c.v;
  if(zeta>=.999){const k=v+omega*d,e=Math.exp(-omega*dt);c.p=c.to+(d+k*dt)*e;c.v=(v-omega*k*dt)*e;}
  else{const a=omega*zeta,b=omega*Math.sqrt(1-zeta*zeta),k=(v+a*d)/b,e=Math.exp(-a*dt),co=Math.cos(b*dt),si=Math.sin(b*dt),f=d*co+k*si;c.p=c.to+e*f;c.v=e*(-a*f+b*(-d*si+k*co));}
  if(Math.abs(c.p-c.to)<eps&&Math.abs(c.v)<eps*10){c.p=c.to;c.v=0;return false}return true;
}
function exactPath(x,y,w,h,r){
  r=Math.max(.01,Math.min(r,w/2,h/2));const p=new Path2D();
  // Single clockwise path: starts at top centre, no seam or overlapping segment.
  p.moveTo(x+w/2,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);
  p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.lineTo(x+w/2,y);p.closePath();return p;
}
function setCapsule(w){capsuleWidth=Math.min(180,width);capsule=staticPath;capsulePerimeter=2*(capsuleWidth-66)+Math.PI*65;}
function setReady(item,on){
  if(item.ready===on)return;item.ready=on;item.b.dataset.ready=String(on);
  if(!item.secondary&&item.name!=='home')item.b.tabIndex=on?0:-1;
}
function updateHitTargets(){
  // Drag sectors remain immediately available. Only visible direct-tap targets receive pointer events.
  for(const item of satellites)setReady(item,opened&&item.p>=.78);
  for(const name of ['search','menu'])setReady(items[name],true);
}
function ringProgress(now){
  if(!Number.isFinite(ringAt))return ringP;
  const t=clamp((now-ringAt)/tune.ring,0,1);ringP=mix(ringFrom,1,.72*t+.28*ease(t));
  if(t===1)ringAt=-Infinity;return ringP;
}
function beginRing(fresh=false){
  const now=performance.now();ringProgress(now);
  if(fresh)ringP=0;
  if(ringP>=.999){ringP=1;ringAt=-Infinity;return}
  if(!Number.isFinite(ringAt)||fresh){ringFrom=ringP;ringAt=now;}
}
function resetRing(){ringP=0;ringAt=-Infinity;ringFrom=0;detentAt=-Infinity}
function selectionGeometry(){
  const a=clamp(channels.arc.p,0,1),point=a>0?orbitPoint(channels.orbit.p):null;
  const x=point?mix(channels.x.p,point.x,a):channels.x.p,y=point?mix(channels.y.p,point.y,a):channels.y.p;
  const sx=Math.min(11,Math.abs(channels.x.v)*.018),sy=Math.min(7,Math.abs(channels.y.v)*.012);
  const sc=channels.press.p,w=Math.max(1,(channels.w.p+sx)*sc),h=Math.max(1,(channels.h.p+sy)*sc);
  return{x,y,w,h,r:Math.max(0,Math.min(channels.r.p*sc,h/2,w/2))};
}
function itemPose(item){
  const p=item.p,g=item.g,cx=width/2;
  if(!item.secondary)return {x:g.x,y:g.y-(item.label?8:0),size:item.name==='home'?24:23};
  const t=clamp(p,0,1),bend=tune.bend*Math.sin(Math.PI*t);
  return {x:mix(cx,g.x,p),y:mix(166,g.y,p)-bend,size:23*mix(.82,1,t)};
}
function beginCarry(action){
  const item=items[action],now=performance.now(),pose=itemPose(item),p=item.p;
  // Start from the glyph actually on screen. If a very fast gesture selected an unrevealed icon,
  // start from its intentional arc position rather than a meaningless zero-length flight.
  if(p<.15){const g=item.g;pose.x=g.x;pose.y=g.y;pose.size=23;}
  const q=clamp(p,0,1),vel=item.v||0;
  const vx=p<.15?0:(item.g.x-width/2)*vel,vy=p<.15?0:(item.g.y-166-tune.bend*Math.PI*Math.cos(Math.PI*q))*vel;
  carry={name:action,x:{p:pose.x,v:clamp(vx,-420,420),to:width/2},y:{p:pose.y,v:clamp(vy,-420,420),to:166},size:{p:pose.size,v:0,to:18},alpha:1,at:now};
  setOpen(false);item.p=0;item.v=0;item.duration=0;setTarget('home');finishOutline(true);animate();
}
function stepCarry(dt,now){
  if(!carry)return false;
  const c=carry,omega=tune.return;
  if(c.interruptAt!==undefined){c.alpha=1-ease((now-c.interruptAt)/100);if(c.alpha<=.001){carry=null;return false;}}
  const x=integrate(c.x,dt,omega,tune.damping,.1),y=integrate(c.y,dt,omega,tune.damping,.1),z=integrate(c.size,dt,omega,1,.05);
  const dist=Math.hypot(c.x.p-width/2,c.y.p-166);
  // Home is painted in front. Only retire the glyph once it is inside the opaque disk.
  if(dist<9&&c.size.p<21.5){if(c.interruptAt===undefined)arrivalAt=now;carry=null;return true;}
  if(!x&&!y&&!z||now-c.at>1800){carry=null;return false}return true;
}
function updateDestinations(){
  const g=items[target].g,i=orbit.indexOf(target);
  channels.x.to=g.x;channels.y.to=g.y;channels.w.to=g.w;channels.h.to=g.h;channels.r.to=g.r;
  if(i>=0)channels.orbit.to=i;else channels.orbit.to=channels.orbit.p;
  channels.arc.to=opened&&i>=0?1:0;
  channels.press.to=(press&&!press.moved||directPress)?.975:1;
  const aim=target!=='home'&&!!(press?.moved||directPress||hovered);
  channels.fill.to=aim?0:1;
  if(aim)beginRing();
}
function syncHitTargets(on){
  if(root.dataset.interactive===String(on))return;
  root.dataset.interactive=String(on);modules.inert=!on;modules.setAttribute('aria-hidden',String(!on));
  if(!on&&modules.contains(document.activeElement))home.focus({preventScroll:true});
}
function measure(force=false){
  const nextWidth=root.getBoundingClientRect().width||340,nextDensity=Math.min(devicePixelRatio||1,3),nextGap=innerWidth<=240?2:8;
  if(!force&&staticPath&&width===nextWidth&&density===nextDensity&&primaryGap===nextGap)return false;
  const oldWidth=width; width=nextWidth;density=nextDensity;primaryGap=nextGap;
  if(canvas.width!==Math.round(width*density))canvas.width=Math.round(width*density);
  if(canvas.height!==Math.round(200*density))canvas.height=Math.round(200*density);
  const cx=width/2,cw=Math.min(180,width),side=(width-cw)/2;
  // One exact capsule, traced clockwise from the top midpoint. No parallel contour.
  const left=side+.5,right=width-side-.5,top=133.5,bottom=198.5,r=32.5,cy=166;
  staticPath=new Path2D();staticPath.moveTo(cx,top);staticPath.lineTo(right-r,top);
  staticPath.arc(right-r,cy,r,-Math.PI/2,Math.PI/2);
  staticPath.lineTo(left+r,bottom);staticPath.arc(left+r,cy,r,Math.PI/2,Math.PI*1.5);
  staticPath.lineTo(cx,top);staticPath.closePath();
  capsule=0;setCapsule(cw);satelliteClip=new Path2D();satelliteClip.rect(0,0,width,200);satelliteClip.addPath(capsule);
  for(const item of ordered){
    const {name,secondary,b,g}=item,i=extra.indexOf(name);
    g.x=secondary?clamp(width*[43,119,221,297][i]/340,29,width-29):cx+(name==='search'?-1:name==='menu'?1:0)*(48+primaryGap);
    g.y=secondary?(i===0||i===3?94:42)-(i===0||i===3?clamp((300-width)*.16,0,12):0):166;
    g.w=g.h=secondary?54:48;g.r=g.w/2;
    ctx.font=item.font;item.halfLabel=item.label?ctx.measureText(item.label).width/2+3:0;
    if(secondary){b.style.left=g.x+'px';b.style.top=g.y+'px';b.style.width=Math.min(64,Math.max(48,width*.21))+'px';}
  }
  arcSegments.length=0;
  for(let i=0;i<orbit.length-1;i++){
    const a=items[orbit[Math.max(0,i-1)]].g,b=items[orbit[i]].g,c=items[orbit[i+1]].g,d=items[orbit[Math.min(orbit.length-1,i+2)]].g;
    const co=k=>[b[k],.5*(-a[k]+c[k]),.5*(2*a[k]-5*b[k]+4*c[k]-d[k]),.5*(-a[k]+3*b[k]-3*c[k]+d[k])];
    arcSegments.push({x:co('x'),y:co('y')});
  }
  const shift=(width-oldWidth)/2;channels.x.p+=shift;if(carry){carry.x.p+=shift;carry.x.to=width/2;}updateDestinations();return true;
}
function orbitPoint(value){
  const q=clamp(value,0,5),i=Math.min(4,Math.floor(q)),t=q-i,s=arcSegments[i];
  const poly=a=>((a[3]*t+a[2])*t+a[1])*t+a[0];
  outer.x=clamp(poly(s.x),25,width-25);outer.y=clamp(poly(s.y),27,166);return outer;
}
function classify(dx,up,previous='neutral'){
  if(Math.hypot(dx,up)<(previous==='neutral'?DEAD:RETURN))return 'neutral';
  const angle=Math.atan2(dx,up)*180/Math.PI,old=bands.find(b=>b[0]===previous);
  if(old&&angle>=old[1]-HYST&&angle<=old[2]+HYST)return previous;
  if(Math.abs(angle)>=145)return 'close';
  if(!press?.aimed&&Math.abs(angle)<=10)return 'open';
  return bands.find(b=>angle>=b[1]&&angle<b[2])?.[0]||'close';
}
function sample(item,now){
  if(!item.duration||now<=item.start)return !!item.duration;
  const dt=Math.max(0,now-Math.max(item.last||item.start,item.start))/1000;item.last=now;
  if(dt===0)return true;
  const omega=5.6/(Math.max(100,item.duration)/1000);
  const moving=integrate(item,dt,omega,item.to?tune.damping:Math.max(.9,tune.damping),.0015);
  if(!moving)item.duration=0;return moving;
}
function reveal(item,to,delay,now){
  sample(item,now);const alreadyMoving=!!item.duration&&now>=item.start;
  item.to=to;item.start=now+(alreadyMoving?0:delay);item.last=now;item.v=item.v||0;
  if(reduced.matches||(Math.abs(item.p-to)<.00001&&Math.abs(item.v)<.001)){item.p=to;item.v=0;item.duration=0;return}
  item.duration=to?tune.enter:tune.exit;
}
function setOpen(on){
  if(opened===on)return;
  opened=on;root.dataset.open=String(on);home.setAttribute('aria-expanded',String(on));root.querySelector('[data-action="menu"]').setAttribute('aria-expanded',String(on));
  if(on)beginOutline();
  syncHitTargets(on);onOpen?.(on);const now=performance.now();
  for(let i=0;i<satellites.length;i++)reveal(satellites[i],on?1:0,on?i*tune.stagger:(satellites.length-1-i)*EXIT_STAGGER,now);
  updateHitTargets();updateDestinations();animate();
}
function resetOutline(){Object.assign(outline,{mode:'idle',p:0,alpha:0,from:0,fromAlpha:0,at:0,speed:1/TRACE})}
function beginFade(now){outline.mode='fade';outline.fromAlpha=outline.alpha;outline.at=now}
function advanceOutline(now){
  if(!outlineEnabled||reduced.matches)return false;
  if(outline.mode==='draw'||outline.mode==='finish'){
    const elapsed=Math.max(0,now-outline.at);
    outline.p=clamp(outline.from+elapsed*outline.speed,0,1);
    outline.alpha=mix(outline.fromAlpha,1,clamp(elapsed/70,0,1));
    if(outline.p<1||outline.alpha<1)return true;
    if(outline.mode==='finish'){beginFade(now);return true}
    outline.mode='held';return false;
  }
  if(outline.mode==='fade'){
    const t=clamp((now-outline.at)/OUTLINE_FADE,0,1);
    outline.alpha=outline.fromAlpha*(1-t*t*(3-2*t));
    if(t<1)return true;resetOutline();
  }
  return false;
}
function beginOutline(){
  if(!outlineEnabled||hidden||disposed)return;
  if(reduced.matches){animate();return}
  const now=performance.now();advanceOutline(now);
  if(outline.mode==='draw'||outline.mode==='held')return;
  // Re-enter at the current length, never restart at zero mid-gesture.
  outline.from=outline.p;outline.fromAlpha=outline.mode==='idle'?1:outline.alpha;
  outline.at=now;outline.speed=1/TRACE;outline.mode='draw';animate();
}
function finishOutline(complete){
  if(!outlineEnabled||hidden||disposed)return;
  if(reduced.matches){animate();return}
  const now=performance.now();advanceOutline(now);
  if(complete){
    if(outline.mode==='idle'||outline.mode==='fade')beginOutline();
    if(outline.mode==='finish')return;
    if(outline.p>=1&&outline.alpha>=1)beginFade(now);
    else outline.mode='finish';
  }else if(outline.mode!=='idle'&&outline.mode!=='fade')beginFade(now);
  animate();
}
function paintOutline(){
  // Never a grey base stroke beneath a growing white line. One stroke, one path.
  const active=outlineEnabled&&(reduced.matches?!!(opened||press||directPress):outline.mode!=='idle');
  if(!active){ctx.strokeStyle=C.outline;ctx.lineWidth=1;ctx.stroke(capsule);return}
  const p=reduced.matches?1:outline.p,alpha=reduced.matches?1:outline.alpha;
  if(p<=0||alpha<=0)return;
  ctx.save();ctx.strokeStyle=C.white;ctx.lineWidth=1.35;ctx.lineCap='round';ctx.globalAlpha=alpha;
  if(p<1){ctx.setLineDash([p*capsulePerimeter,capsulePerimeter+2]);ctx.lineDashOffset=0}
  ctx.stroke(capsule);ctx.restore();
}

function prepare(item){
  const {g,secondary,p}=item,phase=secondary?clamp(p,0,1):1;
  if(carry?.name===item.name&&!opened)return false;
  item.alpha=secondary?clamp(phase/.65,0,1):1;
  item.labelAlpha=secondary?item.alpha*clamp((phase-.48)/.52,0,1):1;
  if(item.alpha<=.001)return false;
  const pose=itemPose(item);item.x=pose.x;item.y=pose.y;item.size=pose.size*(item.name==='home'?channels.press.p:1);
  item.labelY=(secondary?pose.y:g.y)+(secondary?40*mix(.82,1,phase):16);
  return true;
}
function paintGlyph(item,dark,icon=true,label=true,ink=C.ink){
  const {x,y,size,alpha}=item;
  ctx.globalAlpha=alpha;
  if(icon){
    ctx.save();ctx.translate(x-size/2,y-size/2);ctx.scale(size/24,size/24);
    ctx.strokeStyle=dark?ink:C.cream;ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(item.path);ctx.restore();
  }
  if(label&&item.label&&item.labelAlpha>.001){ctx.globalAlpha=item.labelAlpha;ctx.font=item.font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=dark?ink:item.secondary&&target===item.name?C.cream:C.muted;ctx.fillText(item.label,x,item.labelY)}
  ctx.globalAlpha=1;
}
function intersects(x,y,rx,ry,l,t,r,b){return x+rx>=l&&x-rx<=r&&y+ry>=t&&y-ry<=b}
function drawCarried(c){
  ctx.save();ctx.globalAlpha=c.alpha;ctx.translate(c.x.p-c.size.p/2,c.y.p-c.size.p/2);ctx.scale(c.size.p/24,c.size.p/24);
  ctx.strokeStyle=C.cream;ctx.lineWidth=1.8;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke(items[c.name].path);ctx.restore();
}
function draw(now=performance.now()){
  if(hidden||disposed)return;
  const g=selectionGeometry(),bump=now-detentAt<115?1-.035*Math.sin(Math.PI*clamp((now-detentAt)/115,0,1)):1;
  const {x,y}=g,w=g.w*bump,h=g.h*bump,r=Math.min(g.r*bump,w/2,h/2),l=x-w/2,t=y-h/2,right=l+w,bottom=t+h;
  const selection=exactPath(l,t,w,h,r);
  ctx.setTransform(canvas.width/width,0,0,canvas.height/200,0,0);ctx.clearRect(0,0,width,200);
  ctx.fillStyle=C.surface;ctx.fill(capsule);paintOutline();
  visible.length=0;
  // Satellites first, then the fixed capsule controls. The returning glyph is behind Home.
  ctx.save();ctx.clip(satelliteClip,'evenodd');
  for(const item of satellites){if(prepare(item)){
    visible.push(item);
    // Opaque, neutral satellites keep the D'Amico orbit readable over paintings.
    ctx.save();ctx.globalAlpha=item.alpha;ctx.fillStyle=C.surface;const plateW=Math.max(60,Math.min(78,item.halfLabel*2+10));
    ctx.fill(roundedPath(item.x-plateW/2,item.y-17,plateW,58,19));ctx.restore();
    paintGlyph(item,false);
  }}
  ctx.restore();
  if(carry)drawCarried(carry);
  for(const name of ['search','menu']){const item=items[name];if(prepare(item)){visible.push(item);paintGlyph(item,false)}}
  prepare(items.home);visible.push(items.home);paintGlyph(items.home,false);
  const fill=clamp(channels.fill.p,0,1),aim=target!=='home'&&!!(press?.moved||directPress||hovered);
  // Home is restored independently from the returning glyph; no white travelling disc on commit.
  if(!aim&&target==='home'&&(carry||now-arrivalAt<150||Math.hypot(x-width/2,y-166)>2)){
    const absorb=now-arrivalAt<150?1-.035*Math.sin(Math.PI*clamp((now-arrivalAt)/150,0,1)):1;
    const hs=24*absorb*channels.press.p;
    // Fade only the already-existing moving ring; never a second travelling white fill.
    const alpha=clamp(1-fill,0,1),p=ringProgress(now);
    if(alpha>.005&&p>.001&&Math.hypot(x-width/2,y-166)>4){const len=2*(w+h-4*r)+2*Math.PI*r;ctx.save();ctx.strokeStyle=C.white;ctx.lineWidth=1.55;ctx.globalAlpha=alpha;ctx.lineCap='round';if(p<.999)ctx.setLineDash([p*len,len+2]);ctx.stroke(selection);ctx.restore();}
    if(fill>.001){ctx.save();ctx.globalAlpha=fill;ctx.fillStyle=C.cream;ctx.beginPath();ctx.arc(width/2,166,hs,0,2*Math.PI);ctx.fill();ctx.restore();
      const ink=selectedInk(fill);paintGlyph(items.home,true,true,false,ink);}
  }else{
    if(fill>.001){ctx.save();ctx.globalAlpha=fill;ctx.fillStyle=C.cream;ctx.fill(selection);ctx.restore();
      const ink=selectedInk(fill);
      ctx.save();ctx.clip(selection);for(const item of visible){const half=item.size/2+3,iconHit=intersects(item.x,item.y,half,half,l,t,right,bottom),labelHit=!!item.label&&intersects(item.x,item.labelY,item.halfLabel,item.labelPad,l,t,right,bottom);if(iconHit||labelHit){if(item.secondary){ctx.save();ctx.clip(satelliteClip,'evenodd');paintGlyph(item,true,iconHit,labelHit,ink);ctx.restore();}else paintGlyph(item,true,iconHit,labelHit,ink)}}ctx.restore();}
    if(fill<.999){const p=ringProgress(now),length=2*(w+h-4*r)+2*Math.PI*r;if(p>.001){ctx.save();ctx.strokeStyle=C.white;ctx.lineWidth=1.55;ctx.globalAlpha=1-fill;ctx.lineCap='round';if(p<.999)ctx.setLineDash([p*length,length+2]);ctx.stroke(selection);ctx.restore();}}
  }
  updateHitTargets();
}
function snap(now=performance.now()){
  for(const c of movers){c.p=c.to;c.v=0}
  for(const item of satellites){item.p=item.to;item.duration=0;item.v=0}
  carry=null;draw(now);
}
function frame(now){
  frameId=0;if(hidden||disposed)return;inFrame=true;
  if(returnAt&&now>=returnAt){returnAt=0;setTarget('home');setOpen(false);}
  const dt=lastFrame?clamp((now-lastFrame)/1000,.001,.04):1/60;lastFrame=now;
  let active=!!returnAt;
  for(const c of movers){const omega=c===channels.orbit||c===channels.x||c===channels.y?tune.magnet:c.omega;if(integrate(c,dt,omega,1,c.eps??.09))active=true;}
  for(const item of satellites)if(sample(item,now))active=true;
  if(stepCarry(dt,now))active=true;
  if(Number.isFinite(ringAt)){ringProgress(now);if(Number.isFinite(ringAt))active=true}
  if(pendingDetent){const d=pendingDetent,g=items[d.name].g,pos=selectionGeometry();
    if(!press||target!==d.name){pendingDetent=null;}
    else if(now>=d.at&&now-lastHaptic>=HAPTIC_GAP&&Math.hypot(pos.x-g.x,pos.y-g.y)<11){pendingDetent=null;detentAt=now;haptic(tune.detent);active=true;}
    else if(now-d.at>450)pendingDetent=null;else active=true;
  }
  if(now-detentAt<115||now-arrivalAt<150)active=true;
  if(advanceOutline(now))active=true;
  if(channels.fill.p>=.999&&channels.fill.to===1)resetRing();
  draw(now);inFrame=false;
  if(active)frameId=requestAnimationFrame(frame);else lastFrame=0;
}
function animate(){
  if(hidden||disposed||inFrame)return;
  if(reduced.matches){if(frameId)cancelAnimationFrame(frameId);frameId=0;lastFrame=0;carry=null;pendingDetent=null;resetRing();resetOutline();snap();return}
  if(!frameId){if(!lastFrame)lastFrame=performance.now();frameId=requestAnimationFrame(frame)}
}
function haptic(ms,force=false){
  if(!hapticEnabled||hidden||disposed||ms<=0)return;
  const now=performance.now();if(!force&&now-lastHaptic<HAPTIC_GAP)return;
  lastHaptic=now;try{if(typeof navigator.vibrate==='function')navigator.vibrate(ms)}catch(_){}
}
function clearFeedback(){clearTimeout(feedbackTimer);feedbackTimer=0;pendingDetent=null}
function setTarget(next,feedback=false){
  if(next===target){updateDestinations();animate();return}
  clearFeedback();const prior=orbit.indexOf(target),nextIndex=orbit.indexOf(next);
  if(nextIndex>=0&&channels.arc.p<.002){channels.orbit.p=prior>=0?prior:nextIndex;channels.orbit.v=0}
  target=next;root.dataset.target=next;updateDestinations();
  // The same ring survives every target change; no shortening to an arbitrary fraction.
  if((press?.moved||directPress||hovered)&&next!=='home')beginRing();
  if(feedback&&next!=='home'&&!reduced.matches)pendingDetent={name:next,at:performance.now()+STABLE};
  animate();
}
function releaseCapture(id){try{if(home.hasPointerCapture(id))home.releasePointerCapture(id)}catch(_){}}
function reset(){
  clearTimeout(holdTimer);holdTimer=0;clearFeedback();const id=press?.id;press=null;sector='neutral';root.dataset.pressed='false';
  if(id!==undefined)releaseCapture(id);updateDestinations();animate();
}
function stopReturn(){returnAt=0;if(carry&&carry.interruptAt===undefined)carry.interruptAt=performance.now();arrivalAt=-Infinity}
const tabNames={home:'Werke',about:'Philosophie',exhibitions:'Ausstellungen',partner:'Instagram',contact:'Kontakt'};
function activateTab(name){
 activeTab=name;root.dataset.activeTab=name;
 for(const b of buttons){const n=nameOf(b);if(n in tabNames){if(n===name)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}}
}
function stopTabAnimation(){}
const demoPanels=new Map();
function emit(action){
  if(hidden||disposed)return;
  stopReturn();hovered=null;
  if(action==='menu'){
    setTarget('home');setOpen(!opened);if(!opened)finishOutline(false);clearFeedback();haptic(tune.confirm,true);
    root.querySelector('[data-action="menu"]').setAttribute('aria-expanded',String(opened));
    return;
  }
  const changed=(action==='home'||extra.includes(action))&&activeTab!==action;
  setTarget(action);
  if(action==='home'||extra.includes(action))activateTab(action);
  if(action==='search')setOpen(false);
  onAction?.(action);clearFeedback();haptic(tune.confirm,true);
  if(reduced.matches){setOpen(false);setTarget('home');finishOutline(true);return}
  if(extra.includes(action)&&changed){beginOutline();beginCarry(action);return;}
  finishOutline(true);
  if(action==='home'){setOpen(false);setTarget('home');return}
  returnAt=performance.now()+FEEDBACK;animate();
}
function apply(next){
  if(next===sector)return;sector=next;
  if(next==='neutral'){if(press)press.aimed=false;setTarget('home');return}
  if(next==='close'){if(press)press.aimed=false;setTarget('home');setOpen(false);return}
  if(next==='open'){setOpen(true);if(!press?.aimed)setTarget('home');return}
  if(press)press.aimed=true;
  if(extra.includes(next))setOpen(true,next);
  setTarget(next,true);
}
function start(e){
  if(hidden||disposed||press||directPress||!e.isPrimary||e.button!==0)return;
  stopReturn();hovered=null;suppress=false;setTarget('home');sector='neutral';
  press={id:e.pointerId,x:e.clientX,y:e.clientY,start:opened,moved:false,held:false,aimed:false,fx:0,fy:0,last:performance.now()};
  root.dataset.pressed='true';home.setPointerCapture(e.pointerId);updateDestinations();beginOutline();resetRing();haptic(tune.touch);animate();
  if(!opened)holdTimer=setTimeout(()=>{holdTimer=0;if(press&&!press.moved){press.held=true;setOpen(true)}},HOLD);
}
function move(e,final=false){
  if(!press||press.id!==e.pointerId)return;
  const dx=e.clientX-press.x,up=press.y-e.clientY,d=Math.hypot(dx,up);
  if(!press.moved&&d<DEAD)return;
  const now=performance.now(),dt=clamp(now-press.last,1,60);press.last=now;
  if(!press.moved){press.moved=true;clearTimeout(holdTimer);holdTimer=0;press.fx=dx;press.fy=up;updateDestinations();animate()}
  const change=Math.hypot(dx-press.fx,up-press.fy),a=change>38||d<RETURN||final?1:1-Math.exp(-dt/22);
  press.fx=mix(press.fx,dx,a);press.fy=mix(press.fy,up,a);
  if(d>=RETURN&&Math.hypot(press.fx,press.fy)<RETURN){press.fx=dx;press.fy=up}
  apply(classify(press.fx,press.fy,sector));
}
function end(e){
  if(!press||press.id!==e.pointerId)return;
  const p=press;move(e,true);const result=sector;suppress=true;reset();
  if(p.moved){
    if(result==='search'||result==='menu'||extra.includes(result)){emit(result);return}
    setTarget('home');if(result==='close'||(result==='neutral'&&!p.start))setOpen(false);else if(result==='open')setOpen(true);if(opened)beginOutline();else finishOutline(false);return;
  }
  if(p.held){setTarget('home');setOpen(true);return}emit('home');
}
function cancel(e){if(!press||(e.pointerId!==undefined&&e.pointerId!==press.id))return;const before=press.start;stopReturn();reset();suppress=true;setTarget('home');setOpen(before);if(before)beginOutline();else finishOutline(false)}
function close(){stopReturn();hovered=null;reset();clearDirect();setTarget('home');setOpen(false);finishOutline(false)}
function suspend(){
  hidden=true;stopReturn();carry=null;stopTabAnimation();for(const [n,panel] of demoPanels)panel.hidden=n!==activeTab;resetRing();hovered=null;reset();clearDirect();resetOutline();opened=false;target='home';root.dataset.open='false';root.dataset.target='home';home.setAttribute('aria-expanded','false');root.querySelector('[data-action="menu"]').setAttribute('aria-expanded','false');syncHitTargets(false);
  for(const item of satellites){item.p=0;item.to=0;item.duration=0;item.v=0}
  updateDestinations();if(frameId)cancelAnimationFrame(frameId);frameId=0;lastFrame=0;
  try{if(typeof navigator.vibrate==='function')navigator.vibrate(0)}catch(_){}
}
function resume(){if(disposed||document.hidden)return;hidden=false;measure();updateDestinations();snap()}
function resized(){if(disposed||hidden)return;if(measure()){updateDestinations();animate()}}
function watchDpr(){
  if(dprQuery)dprQuery.removeEventListener('change',dprChanged);
  dprQuery=matchMedia('(resolution: '+(devicePixelRatio||1)+'dppx)');dprQuery.addEventListener('change',dprChanged,{signal:abort.signal});
}
function dprChanged(){if(!hidden)resized();watchDpr()}
listen(home,'pointerdown',start);listen(home,'pointermove',e=>move(e));listen(home,'pointerup',end);listen(home,'pointercancel',cancel);listen(home,'lostpointercapture',cancel);
listen(home,'contextmenu',e=>e.preventDefault());
listen(home,'click',e=>{if(suppress&&e.detail!==0){suppress=false;return}suppress=false;emit('home')});
listen(home,'keydown',e=>{
  if(e.key==='ArrowUp'||(e.shiftKey&&(e.key==='Enter'||e.key===' '))){e.preventDefault();stopReturn();setOpen(true);modules.querySelector('button')?.focus({preventScroll:true})}
  else if(e.key==='ArrowDown'){e.preventDefault();close()}
});
function clearDirect(){
  const p=directPress;directPress=null;if(!p)return;
  lastDirect={b:p.b,time:performance.now()};updateDestinations();animate();
  try{if(p.b.hasPointerCapture(p.id))p.b.releasePointerCapture(p.id)}catch(_){}
}
function restoreAfterDirect(){hovered=null;setTarget('home');if(opened)beginOutline();else finishOutline(false)}
for(const b of buttons){
  if(b===home)continue;const name=nameOf(b);
  listen(b,'pointerdown',e=>{
    if(hidden||press||directPress||!e.isPrimary||e.button!==0||extra.includes(name)&&!opened)return;
    stopReturn();hovered=null;directPress={b,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    b.setPointerCapture(e.pointerId);resetRing();setTarget(name);beginOutline();haptic(tune.touch);
  });
  listen(b,'pointermove',e=>{if(directPress?.b===b&&directPress.id===e.pointerId&&Math.hypot(e.clientX-directPress.x,e.clientY-directPress.y)>DEAD)directPress.moved=true});
  listen(b,'pointerup',e=>{
    const p=directPress;if(!p||p.b!==b||p.id!==e.pointerId)return;
    const valid=!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<=DEAD&&(!extra.includes(name)||opened);
    clearDirect();if(valid)emit(name);else restoreAfterDirect();
  });
  const cancelDirect=e=>{if(directPress?.b===b&&directPress.id===e.pointerId){clearDirect();restoreAfterDirect()}};
  listen(b,'pointercancel',cancelDirect);listen(b,'lostpointercapture',cancelDirect);
  listen(b,'pointerenter',e=>{if(e.pointerType==='mouse'&&!press&&!directPress&&!returnAt&&(!extra.includes(name)||opened)){hovered=name;beginRing();setTarget(name)}});
  listen(b,'pointerleave',e=>{if(e.pointerType==='mouse'&&hovered===name&&!press&&!directPress){hovered=null;setTarget('home')}});
  listen(b,'click',e=>{if(e.detail!==0&&lastDirect?.b===b&&performance.now()-lastDirect.time<800)return;if(!press&&!directPress&&(!extra.includes(name)||opened))emit(name)});
}
listen(document,'gallery:theme',e=>{C=palette[e.detail==='dark'?'dark':'light'];draw();});
listen(document,'pointerdown',e=>{if(opened&&!press&&!root.contains(e.target)&&!e.target?.closest?.('[data-theme-toggle],[data-gallery-theme]'))close()});
listen(document,'keydown',e=>{if(e.key==='Escape'&&opened&&!e.defaultPrevented&&!document.querySelector('dialog[open]')){e.preventDefault();close();home.focus({preventScroll:true})}});
listen(window,'resize',resized);listen(window,'pagehide',suspend);listen(window,'pageshow',resume);
listen(document,'visibilitychange',()=>{if(document.hidden)suspend();else resume()});
listen(reduced,'change',()=>{if(reduced.matches){if(returnAt){returnAt=0;setTarget('home');setOpen(false)}stopTabAnimation();for(const [n,panel] of demoPanels)panel.hidden=n!==activeTab;}animate()});
if(document.fonts)listen(document.fonts,'loadingdone',()=>{if(!hidden&&!disposed){measure(true);animate()}});
// Reuse/teardown hook for a future host; the standalone page has no external resources.
listen(root,'damico:dispose',()=>{suspend();disposed=true;abort.abort()});
measure(true);watchDpr();root.dataset.target='home';root.dataset.activeTab=activeTab;home.setAttribute('aria-current','page');syncHitTargets(false);updateDestinations();snap();
function setLanguage(lang){
 const labels=lang==='en'?{about:['Philosophy','Philosophy'],exhibitions:['Exhibitions','Dates'],partner:['Instagram','Instagram'],contact:['Contact','Contact'],search:['Search and filter','Search'],menu:['Open menu','Menu']}:{about:['Philosophie','Philosophie'],exhibitions:['Ausstellungen','Termine'],partner:['Instagram','Instagram'],contact:['Kontakt','Kontakt'],search:['Suchen und filtern','Suche'],menu:['Menü öffnen','Menü']};
 root.setAttribute('aria-label',lang==='en'?'Gallery navigation':'Galerie-Navigation');
 home.setAttribute('aria-label',lang==='en'?'Works; hold or swipe up for navigation':'Werke; halten oder hochwischen für Navigation');
 for(const [name,[label,short]] of Object.entries(labels)){const b=items[name].b;b.setAttribute('aria-label',label);b.querySelector('span').textContent=short;items[name].label=short;items[name].font='500 '+(items[name].secondary?12:11)+'px '+getComputedStyle(root).fontFamily;}
 measure(true);animate();
}
return {root,close,button(name){return items[name]?.b},setLanguage,setPanel(panel){items.search.b.setAttribute('aria-expanded',String(panel==='filter'));},dispose(){suspend();disposed=true;abort.abort();root.remove();}};


}
