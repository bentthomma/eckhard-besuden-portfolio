import {MOTION} from '../gallery-core.mjs';
// Keep the native select as the source of truth; the enhanced listbox adds
// presentation, keyboard navigation and cancellable, staggered transitions.
export function mountCategoryPicker(select,reduced){
 const root=document.createElement('div');root.className='category-picker';
 const trigger=document.createElement('button');trigger.type='button';trigger.id='category-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls','category-options');
 const label=document.createElement('span');trigger.append(label);const chevron=document.createElementNS('http://www.w3.org/2000/svg','svg');chevron.setAttribute('viewBox','0 0 24 24');chevron.setAttribute('aria-hidden','true');const path=document.createElementNS(chevron.namespaceURI,'path');path.setAttribute('d','m6 9 6 6 6-6');chevron.append(path);trigger.append(chevron);
 const list=document.createElement('div');list.id='category-options';list.className='category-options';list.setAttribute('role','listbox');list.hidden=true;list.inert=true;
 root.append(trigger,list);select.after(root);select.hidden=true;
 let open=false,signature='',animation=null,children=[],generation=0;
 const options=()=>Array.from(list.querySelectorAll('[role=option]'));
 function sync(){
  const selected=select.options[select.selectedIndex];label.textContent=selected?.textContent||'';
  const name=select.getAttribute('aria-label')||'Category';trigger.setAttribute('aria-label',name+': '+label.textContent);list.setAttribute('aria-label',name);
  const next=JSON.stringify(Array.from(select.options,o=>[o.value,o.textContent]));
  if(next!==signature){signature=next;list.replaceChildren();for(const o of select.options){const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.tabIndex=-1;b.dataset.value=o.value;const title=document.createElement('span');title.textContent=o.textContent;const check=document.createElement('span');check.className='category-check';check.setAttribute('aria-hidden','true');check.textContent='✓';b.append(title,check);list.append(b);}}
  for(const b of options())b.setAttribute('aria-selected',String(b.dataset.value===select.value));
 }
 function setOpen(value,{focus=false}={}){
  value=Boolean(value);if(open===value)return;open=value;const token=++generation;
  const wasHidden=list.hidden;const style=wasHidden?null:getComputedStyle(list);
  const fromOpacity=style?Number(style.opacity):0,fromTransform=style?.transform==='none'?'translateY(0px)':style?.transform||'translateY(7px)';
  animation?.cancel();for(const a of children)a.cancel();children=[];
  trigger.setAttribute('aria-expanded',String(open));list.hidden=false;list.inert=!open;root.classList.toggle('category-open',open);
  list.style.opacity=open?'1':'0';list.style.transform=open?'none':'translateY(6px)';
  if(!open&&focus)trigger.focus({preventScroll:true});
  if(reduced.matches||!list.animate){list.hidden=!open;}else{
   animation=list.animate([{opacity:fromOpacity,transform:fromTransform},{opacity:open?1:0,transform:open?'translateY(0px)':'translateY(6px)'}],{duration:open?MOTION.panel:MOTION.panelExit,easing:MOTION.ease});
   animation.finished.then(()=>{if(token===generation&&!open)list.hidden=true;}).catch(()=>{});
   if(open&&wasHidden){children=options().map((b,i)=>b.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0px)'}],{duration:460,delay:170+Math.min(360,i*60),fill:'backwards',easing:MOTION.ease}));}
  }
  if(open&&focus)(options().find(b=>b.dataset.value===select.value)||options()[0])?.focus({preventScroll:true});
 }
 function choose(b){if(!b)return;const changed=select.value!==b.dataset.value;select.value=b.dataset.value;sync();setOpen(false,{focus:true});if(changed)select.dispatchEvent(new Event('change',{bubbles:true}));}
 trigger.addEventListener('click',()=>setOpen(!open));
 trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true,{focus:true});if(open&&!list.contains(document.activeElement))(options().find(b=>b.dataset.value===select.value)||options()[0])?.focus({preventScroll:true});}else if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false,{focus:true});}});
 list.addEventListener('click',e=>choose(e.target.closest('[role=option]')));
 list.addEventListener('keydown',e=>{const a=options(),i=a.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false,{focus:true});}else if(e.key==='Tab'){setOpen(false);trigger.focus({preventScroll:true});}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?a.length-1:(Math.max(0,i)+(e.key==='ArrowDown'?1:-1)+a.length)%a.length;a[next]?.focus();}});
 document.addEventListener('pointerdown',e=>{if(open&&!root.contains(e.target))setOpen(false);},{capture:true});
 sync();return {sync,setOpen,root};
}
