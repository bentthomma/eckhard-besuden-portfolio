// Native gallery menu entry. A usable sign-in link is available before the session check.
import {studioEntryState,createSessionRefresh,studioUnlockDestination} from './studio-entry-state.mjs';
const link=document.getElementById('pilot-studio-link'),modal=document.getElementById('access-enrol-dialog');
let session=null,controller=null,opening=false;
const cleanShell=modal?.querySelector('.access-shell')?.cloneNode(true);
const preview=document.documentElement.dataset.accessPreview==='true';
let demoPromise=null,accessModule=null,closing=false,editing=false;
function prepareAccess(){if(!accessModule)accessModule=import('/studio/access-ui.mjs').catch(error=>{accessModule=null;throw error});return accessModule}
link?.addEventListener('pointerenter',()=>{prepareAccess().catch(()=>{})},{once:true});link?.addEventListener('focus',()=>{prepareAccess().catch(()=>{})},{once:true});
const editToggle=document.getElementById('pilot-edit-toggle'),signOut=document.getElementById('pilot-sign-out'),manageHidden=document.getElementById('pilot-manage-hidden'),manageExhibitions=document.getElementById('pilot-manage-exhibitions'),managePublications=document.getElementById('pilot-manage-publications');
function verified(s){return s?.authenticated===true&&['owner','artist'].includes(s.role)}
function setEditing(value){editing=Boolean(preview&&verified(session)&&value);document.documentElement.dataset.editMode=String(editing);renderEntry();document.dispatchEvent(new CustomEvent('besuden:edit-mode',{detail:{editing}}))}
function getDemo(){
 if(!demoPromise)demoPromise=import('/preview/access/core.mjs').then(({createPreviewAccess})=>createPreviewAccess({storage:sessionStorage})).catch(error=>{demoPromise=null;throw error});
 return demoPromise;
}
function closeAccess(){
 if(!modal?.open||closing)return;closing=true;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!modal.animate){modal.close();return}
 const current=getComputedStyle(modal),from={opacity:current.opacity,transform:current.transform==='none'?'none':current.transform};
 modal.getAnimations?.().forEach(a=>a.cancel());modal.dataset.closing='true';modal.querySelector('.access-shell').inert=true;
 const animation=modal.animate([from,{opacity:0,transform:'translateY(8px) scale(.985)'}],{duration:220,easing:'cubic-bezier(.22,.78,.25,1)',fill:'both'});
 animation.finished.catch(()=>{}).then(()=>{if(modal.open)modal.close();animation.cancel()});
}
function renderEntry(){
 if(!link)return;
 const state=studioEntryState(session);link.dataset.accessState=state.kind;
 link.dataset.de=state.de;link.dataset.en=state.en;
 link.textContent=document.documentElement.lang==='en'?state.en:state.de;link.href=state.href;
 if(preview){const en=document.documentElement.lang==='en',authenticated=verified(session);link.hidden=authenticated&&session.role!=='owner';link.href='/preview/access/';if(authenticated&&session.role==='owner'){link.dataset.de='Zugänge';link.dataset.en='Access';link.textContent=en?'Access':'Zugänge'}if(editToggle){editToggle.hidden=!authenticated;editToggle.textContent=editing?(en?'Finish editing':'Bearbeiten beenden'):(en?'Edit gallery':'Galerie bearbeiten');editToggle.setAttribute('aria-pressed',String(editing))}if(signOut){signOut.hidden=!authenticated;signOut.textContent=en?'Sign out':'Abmelden'}if(manageHidden){manageHidden.hidden=!authenticated||!editing;manageHidden.textContent=en?'Hidden artworks':'Ausgeblendete Werke'}if(manageExhibitions){manageExhibitions.hidden=!authenticated||!editing;manageExhibitions.textContent=en?'Manage exhibitions':'Ausstellungen verwalten'}if(managePublications){managePublications.hidden=!authenticated||!editing;managePublications.textContent=en?'Publishing':'Veröffentlichungen'}}
}
const {refresh,afterChange}=createSessionRefresh(async()=>{
 if(preview)return (await getDemo()).session();
 const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'});
 return r.ok?await r.json():null;
},data=>{const was=verified(session);session=data;if(preview&&was!==verified(session))setEditing(verified(session));else renderEntry()});
async function openOwner(){
 if(opening||closing||modal?.open)return;
 const template=document.getElementById('owner-access-template');
 if(!modal||!template){location.assign(preview?'/preview/access/':'/zugang/');return}
 opening=true;
 try{
  const shell=template.content.firstElementChild.cloneNode(true);
  modal.querySelector('.access-shell').replaceWith(shell);modal.dataset.accessMode='owner';modal.setAttribute('aria-label',verified(session)?'Zugänge':'Anmelden');
  shell.querySelector('.owner-links a[href="/"]')?.addEventListener('click',e=>{e.preventDefault();closeAccess()});
  modal.showModal();document.dispatchEvent(new Event('besuden:access-opening'));
  const [{mountAccess},transport]=await Promise.all([prepareAccess(),preview?getDemo():null]);
  if(!modal.open||closing||!shell.isConnected)return;
  controller=mountAccess(shell,{role:'owner',linkKey:'',embedded:true,...(preview?{preview:true,request:transport.request,initialPreviewState:transport.session(),invitationHref:key=>location.origin+'/preview/invite/#demo-invite='+encodeURIComponent(key)}:{}),onSessionChange:async reason=>{const ok=await afterChange();if(!modal.open||closing||!shell.isConnected)return true;if(preview&&ok&&reason==='login'&&verified(session)){setEditing(true);closeAccess();return true}else if(preview&&reason==='logout'){setEditing(false);closeAccess()}return false}});
 }catch{if(!modal.open||closing)return;modal.close();location.assign(preview?'/preview/access/':'/zugang/')}
 finally{opening=false}
}
function inviteKey(){return location.hash.startsWith('#einladung=')?location.hash.slice('#einladung='.length):''}
async function openEnrollment(key='',unlock=false){
 if(opening||closing||modal?.open)return;
 if(!modal){location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''));return}
 opening=true;
 try{
  const {mountAccess}=await prepareAccess();modal.showModal();document.dispatchEvent(new Event('besuden:access-opening'));
  controller=mountAccess(modal.querySelector('.access-shell'),{role:'artist',linkKey:key,embedded:true,unlock,onConnected:async()=>{
   const done=modal.querySelector('#access-gallery');
   if(done)done.onclick=async e=>{e.preventDefault();const verified=await afterChange();closeAccess();if(unlock&&verified&&session?.authenticated)location.assign('/atelier/')};
   await afterChange()
  }});
 }catch{location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''))}
 finally{opening=false}
}
async function route(){
 const hash=location.hash,key=inviteKey();
 if(preview){if(hash==='#studio-verbinden')openOwner();return}
 if(key){openEnrollment(key);return}
 if(hash!=='#studio-verbinden')return;
 await refresh();
 if(location.hash!==hash)return; // A later navigation supersedes this route.
 const destination=studioUnlockDestination(session);
 if(destination==='/zugang/')openOwner();else if(destination)location.assign(destination);else openEnrollment('',true);
}
link?.addEventListener('click',e=>{
 if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const kind=studioEntryState(session).kind;
 if(kind==='artist-unlock'){e.preventDefault();openEnrollment('',true)}
 else if(kind==='sign-in'){e.preventDefault();openOwner()}
 else if(preview&&kind==='admin'){e.preventDefault();openOwner()}
});
editToggle?.addEventListener('click',()=>{setEditing(!editing);document.dispatchEvent(new Event('besuden:access-opening'))});
signOut?.addEventListener('click',async()=>{if(!preview||!verified(session))return;signOut.disabled=true;try{const transport=await getDemo();await transport.request('logout');await afterChange();setEditing(false);document.dispatchEvent(new Event('besuden:access-opening'))}finally{signOut.disabled=false}});
new MutationObserver(renderEntry).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
modal?.querySelector('.access-modal-close')?.addEventListener('click',closeAccess);
modal?.addEventListener('cancel',e=>{e.preventDefault();closeAccess()});
modal?.addEventListener('close',()=>{
 closing=false;delete modal.dataset.closing;delete modal.dataset.accessMode;modal.setAttribute('aria-label','Studio verbinden');
 controller?.dispose();controller=null;const shell=modal.querySelector('.access-shell');
 if(shell&&cleanShell)shell.replaceWith(cleanShell.cloneNode(true));document.dispatchEvent(new Event('besuden:access-closed'));
 if(inviteKey()||location.hash==='#studio-verbinden')history.replaceState(history.state,'',location.pathname+location.search+'#works');refresh()
});
refresh();route();window.addEventListener('hashchange',route);window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
