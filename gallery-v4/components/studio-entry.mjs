// Native gallery menu entry. A usable sign-in link is available before the session check.
import {studioEntryState,createSessionRefresh,studioUnlockDestination} from './studio-entry-state.mjs';
const link=document.getElementById('pilot-studio-link'),modal=document.getElementById('access-enrol-dialog');
let session=null,controller=null,opening=false;
const cleanShell=modal?.querySelector('.access-shell')?.cloneNode(true);
function renderEntry(){
 if(!link)return;
 const state=studioEntryState(session);link.dataset.accessState=state.kind;
 link.dataset.de=state.de;link.dataset.en=state.en;
 link.textContent=document.documentElement.lang==='en'?state.en:state.de;link.href=state.href;
}
const {refresh,afterChange}=createSessionRefresh(async()=>{
 const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'});
 return r.ok?await r.json():null;
},data=>{session=data;renderEntry()});
function inviteKey(){return location.hash.startsWith('#einladung=')?location.hash.slice('#einladung='.length):''}
async function openEnrollment(key='',unlock=false){
 if(opening||modal?.open)return;
 if(!modal){location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''));return}
 opening=true;
 try{
  const {mountAccess}=await import('/studio/access-ui.mjs');modal.showModal();
  controller=mountAccess(modal.querySelector('.access-shell'),{role:'artist',linkKey:key,embedded:true,unlock,onConnected:async()=>{
   const done=modal.querySelector('#access-gallery');
   if(done)done.onclick=async e=>{e.preventDefault();const verified=await afterChange();modal.close();if(unlock&&verified&&session?.authenticated)location.assign('/atelier/')};
   await afterChange()
  }});
 }catch{location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''))}
 finally{opening=false}
}
async function route(){
 const hash=location.hash,key=inviteKey();
 if(key){openEnrollment(key);return}
 if(hash!=='#studio-verbinden')return;
 await refresh();
 if(location.hash!==hash)return; // A later navigation supersedes this route.
 const destination=studioUnlockDestination(session);
 if(destination)location.assign(destination);else openEnrollment('',true);
}
link?.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 // Only the registered artist unlock requires interception. The owner and
 // fallback links remain native navigation, even on a failed session check.
 if(studioEntryState(session).kind==='artist-unlock'){e.preventDefault();openEnrollment('',true)}
});
modal?.querySelector('.access-modal-close')?.addEventListener('click',()=>modal.close());
modal?.addEventListener('close',()=>{
 controller?.dispose();controller=null;const shell=modal.querySelector('.access-shell');
 if(shell&&cleanShell)shell.replaceWith(cleanShell.cloneNode(true));
 if(inviteKey()||location.hash==='#studio-verbinden')history.replaceState(history.state,'',location.pathname+location.search+'#works');refresh()
});
refresh();route();window.addEventListener('hashchange',route);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
