// Shared visual timing; no dependencies or DOM side effects.
export const timing=Object.freeze({press:150,pending:180,tab:200,dialogOpen:250,dialogClose:170,sheetOpen:250,sheetClose:170,sheetContent:240,sheetHeight:280,art:340,reveal:320,disclosure:250,confirm:220,stagger:24,maxStagger:72,ease:'cubic-bezier(.22,.78,.25,1)'});
export function changedOrder(a,b,key=x=>x){return a.length!==b.length||a.some((x,i)=>key(x)!==key(b[i]))}

// Floating panels start from their current rendered state. Their logical open
// state changes synchronously; a closing panel cannot receive input.
const floating=new WeakMap();
export function setFloatingPanel(node,open,{animate=true,base='none',lift='translateY(9px)',duration=timing.tab,exit=timing.dialogClose}={}){
 const old=floating.get(node);
 if(old?.open===open&&animate)return old.animation;
 if(!old&&node.hidden===!open){node.inert=!open;return null}
 const visible=!node.hidden;
 const computed=visible&&typeof getComputedStyle==='function'?getComputedStyle(node):null;
 const from={opacity:computed?.opacity??(visible?'1':'0'),transform:computed?.transform&&computed.transform!=='none'?computed.transform:(visible?base:lift)};
 if(old){floating.delete(node);old.animation?.cancel()}
 node.inert=!open;
 node.setAttribute('aria-hidden',String(!open));
 if(!animate||!node.animate||typeof document!=='undefined'&&document.hidden||typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches){
  node.hidden=!open;return null
 }
 node.hidden=false;
 const target={opacity:open?1:0,transform:open?base:lift};
 const animation=node.animate([from,target],{duration:open?duration:exit,easing:timing.ease,fill:'both'});
 const record={animation,open};floating.set(node,record);
 animation.onfinish=()=>{if(floating.get(node)!==record)return;floating.delete(node);node.hidden=!open;animation.cancel()};
 return animation
}
export function settleFloatingPanel(node,open){return setFloatingPanel(node,open,{animate:false})}
