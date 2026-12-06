// V1: enrollment opens in the actual gallery, never in a second domain.
let generation=0,session=null,mount=null,opening=false;
const button=document.getElementById('pilot-studio-link'),modal=document.getElementById('access-enrol-dialog');
async function refreshAccess(){
 const seq=++generation;if(!button)return;
 try{const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'}),data=r.ok?await r.json():null;if(seq!==generation)return;session=data;button.hidden=!(data?.authenticated||data?.registered);button.closest('.dock-pill,.dock')?.classList.toggle('has-studio-access',!button.hidden)}
 catch{if(seq===generation){session=null;button.hidden=true;button.closest('.dock-pill,.dock')?.classList.remove('has-studio-access')}}
}
function inviteKey(){return location.hash.startsWith('#einladung=')?location.hash.slice(11):''}
async function openEnrollment({key='',unlock=false}={}){
 if(opening||modal?.open)return;
 if(!modal){location.assign('/einladung/'+(key?'#key='+encodeURIComponent(key):''));return}
 opening=true;
 try{
  const {mountAccess}=await import('/studio/access-ui.mjs');modal.showModal();mount=mountAccess(modal.querySelector('.access-shell'),{role:'artist',linkKey:key,embedded:true,unlock,onConnected:async()=>{
   await refreshAccess();if(modal.open)modal.close();if(unlock&&session?.authenticated)location.assign('/atelier/')
  }});
 }finally{opening=false}
}
function handleInvite(){const key=inviteKey();if(key){openEnrollment({key})}}
modal?.querySelector('.access-modal-close')?.addEventListener('click',()=>modal.close());
modal?.addEventListener('close',()=>{mount?.dispose();mount=null;if(inviteKey())history.replaceState(history.state,'',location.pathname+'#works')});
button?.addEventListener('click',async()=>{await refreshAccess();if(session?.authenticated)location.assign('/atelier/');else if(session?.registered)openEnrollment({unlock:true})});
refreshAccess();handleInvite();window.addEventListener('hashchange',handleInvite);window.addEventListener('pageshow',refreshAccess);window.addEventListener('focus',refreshAccess);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});
