// V1: enrollment opens in the actual gallery, never in a second domain.
let generation=0,session=null,mount=null,opening=false;
const button=document.getElementById('pilot-studio-link'),modal=document.getElementById('access-enrol-dialog');
async function refreshAccess(){
 const seq=++generation;if(!button)return;
 try{const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'}),data=r.ok?await r.json():null;if(seq!==generation||!r.ok)return;session=data;button.hidden=!(data?.authenticated||data?.registered||data?.ownerRemembered);button.closest('.dock-pill,.dock')?.classList.toggle('has-studio-access',!button.hidden)}
 catch{/* Keep the last verified display state; every protected action is checked server-side. */}
}
function inviteKey(){return location.hash.startsWith('#einladung=')?location.hash.slice(11):''}
async function openEnrollment({key='',unlock=false}={}){
 if(opening||modal?.open)return;
 if(!modal){location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''));return}
 opening=true;
 try{
  const {mountAccess}=await import('/studio/access-ui.mjs');modal.showModal();mount=mountAccess(modal.querySelector('.access-shell'),{role:'artist',linkKey:key,embedded:true,unlock,onConnected:async()=>{
   const done=modal.querySelector('#access-gallery');if(done){done.onclick=async e=>{e.preventDefault();await refreshAccess();modal.close();if(unlock&&session?.authenticated)location.assign('/atelier/')}}await refreshAccess();
  }});
 }catch(e){console.warn('Studio login unavailable');location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''))}finally{opening=false}
}
function handleInvite(){const key=inviteKey();if(key){openEnrollment({key})}else if(location.hash==='#studio-verbinden'){openEnrollment({unlock:false})}}
modal?.querySelector('.access-modal-close')?.addEventListener('click',()=>modal.close());
modal?.addEventListener('close',()=>{mount?.dispose();mount=null;const shell=modal.querySelector('.access-shell');if(shell){const fresh=shell.cloneNode(true);for(const field of fresh.querySelectorAll('input'))field.value='';shell.replaceWith(fresh)}if(inviteKey())history.replaceState(history.state,'',location.pathname+'#works');refreshAccess()});
button?.addEventListener('click',async()=>{await refreshAccess();if(session?.authenticated)location.assign('/atelier/');else if(session?.ownerRemembered)location.assign('/zugang/');else if(session?.registered)openEnrollment({unlock:true})});
refreshAccess();handleInvite();window.addEventListener('hashchange',handleInvite);window.addEventListener('pageshow',refreshAccess);window.addEventListener('focus',refreshAccess);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});
