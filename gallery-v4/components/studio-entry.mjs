// Native gallery menu entry. No new primary pill control or gallery state changes.
const link=document.getElementById('pilot-studio-link'),modal=document.getElementById('access-enrol-dialog');
let session=null,generation=0,controller=null,opening=false;
const origin=location.origin;
async function refresh(){
 const stamp=++generation;
 try{
  const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'});
  if(!r.ok)return false;const data=await r.json();if(stamp!==generation)return false;session=data;
  const owner=data.role==='owner'||(!data.authenticated&&data.ownerRemembered);
  if(link){link.hidden=!(data.authenticated||data.registered||data.ownerRemembered);link.textContent=owner?'Admin':'Studio';link.href=data.authenticated?'/atelier/':owner?'/zugang/':'/#studio-verbinden';link.setAttribute('aria-label',owner?'Admin öffnen':'Studio öffnen')}
  return true
 }catch{return false}
}
function inviteKey(){return location.hash.startsWith('#einladung=')?location.hash.slice('#einladung='.length):''}
async function openEnrollment(key='',unlock=false){
 if(opening||modal?.open)return;
 if(!modal){location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''));return}
 opening=true;
 try{
  const {mountAccess}=await import('/studio/access-ui.mjs');modal.showModal();
  controller=mountAccess(modal.querySelector('.access-shell'),{role:'artist',linkKey:key,embedded:true,unlock,onConnected:async()=>{
   const done=modal.querySelector('#access-gallery');
   if(done)done.onclick=async e=>{e.preventDefault();await refresh();modal.close();if(unlock&&session?.authenticated)location.assign('/atelier/')};
   await refresh()
  }});
 }catch{location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''))}
 finally{opening=false}
}
function route(){const key=inviteKey();if(key)openEnrollment(key);else if(location.hash==='#studio-verbinden')refresh().then(()=>{if(session?.ownerRemembered&&!session.authenticated)location.assign('/zugang/');else openEnrollment('',true)})}
link?.addEventListener('click',async e=>{
 e.preventDefault();await refresh();
 if(session?.authenticated)location.assign('/atelier/');
 else if(session?.ownerRemembered)location.assign('/zugang/');
 else if(session?.registered)openEnrollment('',true);
});
modal?.querySelector('.access-modal-close')?.addEventListener('click',()=>modal.close());
modal?.addEventListener('close',()=>{
 controller?.dispose();controller=null;const shell=modal.querySelector('.access-shell');
 if(shell){const fresh=shell.cloneNode(true);for(const input of fresh.querySelectorAll('input'))input.value='';shell.replaceWith(fresh)}
 if(inviteKey()||location.hash==='#studio-verbinden')history.replaceState(history.state,'',location.pathname+location.search+'#works');refresh()
});
refresh();route();window.addEventListener('hashchange',route);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
