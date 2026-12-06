// Analytic spring ported from the existing D'Amico V9 motion engine.
// The new single-surface layout is the Type 03 navigation study adaptation.
function integrate(c,dt,omega,zeta=1,eps=.09){
  if(c.p===c.to&&c.v===0)return false;
  const d=c.p-c.to,v=c.v;
  if(zeta>=.999){const k=v+omega*d,e=Math.exp(-omega*dt);c.p=c.to+(d+k*dt)*e;c.v=(v-omega*k*dt)*e;}
  else{const a=omega*zeta,b=omega*Math.sqrt(1-zeta*zeta),k=(v+a*d)/b,e=Math.exp(-a*dt),co=Math.cos(b*dt),si=Math.sin(b*dt),f=d*co+k*si;c.p=c.to+e*f;c.v=e*(-a*f+b*(-d*si+k*co));}
  if(Math.abs(c.p-c.to)<eps&&Math.abs(c.v)<eps*10){c.p=c.to;c.v=0;return false}return true;
}

export function mountGalleryNav(root,{onChange=()=>{}}={}){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),body=root.querySelector('.gn-body'),row=root.querySelector('.gn-row'),selector=root.querySelector('.gn-selector');
 const buttons=[...root.querySelectorAll('[data-nav-key]')],panels=[...root.querySelectorAll('[data-nav-panel]')],modes=new Set(panels.map(p=>p.dataset.navPanel));
 let mode='closed',shown=null,generation=0,raf=0,last=0;const x={p:0,v:0,to:0};
 const measure=()=>{const selected=buttons.find(b=>b.dataset.navKey===(mode==='search'?'search':mode==='closed'?'works':'menu'));if(!selected)return;x.to=selected.offsetLeft;selector.style.width=selected.offsetWidth+'px';if(reduced.matches){x.p=x.to;x.v=0;selector.style.transform='translateX('+x.p+'px)';return}if(!raf){last=performance.now();raf=requestAnimationFrame(tick)}};
 function tick(now){raf=0;const active=integrate(x,Math.min(.05,Math.max(.001,(now-last)/1000)),27,1,.08);last=now;selector.style.transform='translateX('+x.p+'px)';if(active&&!document.hidden)raf=requestAnimationFrame(tick)}
 function layout(){const panel=shown;if(!panel||mode==='closed')return;const limit=Math.max(100,Math.min(420,(window.visualViewport?.height||innerHeight)-160));root.style.setProperty('--nav-available',limit+'px');body.style.height=Math.min(panel.scrollHeight,limit)+'px'}
 function set(next,focus=false){if(next!=='closed'&&!modes.has(next))return false;if(next===mode){if(next!=='closed'&&focus)(shown?.querySelector('input')||shown?.querySelector('button,a'))?.focus({preventScroll:true});return true}
 const token=++generation,previous=shown;mode=next;root.dataset.mode=next;root.dataset.open=String(next!=='closed');
 for(const button of buttons){const key=button.dataset.navKey,active=key===(mode==='search'?'search':mode==='closed'?'works':'menu');button.setAttribute('aria-pressed',String(active));if(key!=='works')button.setAttribute('aria-expanded',String(active&&mode!=='closed'))}
 if(next==='closed'){if(previous)previous.inert=true;body.inert=true;body.style.height='0px';if(reduced.matches){if(previous)previous.hidden=true;shown=null}else setTimeout(()=>{if(token===generation&&mode==='closed'){if(previous)previous.hidden=true;shown=null}},250)}
 else {shown=panels.find(p=>p.dataset.navPanel===next);for(const panel of panels){panel.hidden=panel!==shown;panel.inert=panel!==shown}body.inert=false;shown.hidden=false;shown.inert=false;layout();if(focus)requestAnimationFrame(()=>{if(token===generation&&mode===next)(shown.querySelector('input')||shown.querySelector('button,a'))?.focus({preventScroll:true})})}
 measure();onChange(mode);return true}
 function toggle(next,focus=false){return set(mode===next?'closed':next,focus)}
 const ro=new ResizeObserver(()=>{layout();measure()});ro.observe(row);for(const p of panels)ro.observe(p);
 window.addEventListener('resize',()=>{layout();measure()});window.visualViewport?.addEventListener('resize',layout);
 document.addEventListener('pointerdown',e=>{if(mode!=='closed'&&!root.contains(e.target)&&!e.target.closest('#walk-stop'))set('closed')},{capture:true});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mode!=='closed'&&!document.querySelector('dialog[open]')){e.preventDefault();set('closed');buttons.find(b=>b.dataset.navKey==='menu')?.focus({preventScroll:true})}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;x.p=x.to;x.v=0;selector.style.transform='translateX('+x.p+'px)'}});
 reduced.addEventListener('change',()=>{if(reduced.matches&&raf){cancelAnimationFrame(raf);raf=0}measure()});
 root.dataset.mode='closed';root.dataset.open='false';measure();
 return {get mode(){return mode},set,toggle,close:()=>set('closed'),refresh:()=>{layout();measure()}};
}
