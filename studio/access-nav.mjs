// Same-origin preview bridge; real website domains are deliberately not modified.
let generation=0;
async function refreshAccess(){
 const seq=++generation,button=document.getElementById('pilot-studio-link');
 if(!button)return;
 try{
  const r=await fetch('/api/studio-access?op=session',{credentials:'same-origin',cache:'no-store'}),data=r.ok?await r.json():null;
  if(seq!==generation)return;
  button.hidden=!data?.authenticated;button.closest('.dock-pill,.dock')?.classList.toggle('has-studio-access',!button.hidden)
 }catch{if(seq===generation){button.hidden=true;button.closest('.dock-pill,.dock')?.classList.remove('has-studio-access')}}
}
refreshAccess();window.addEventListener('pageshow',refreshAccess);window.addEventListener('focus',refreshAccess);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});

 document.getElementById('pilot-studio-link')?.addEventListener('click',()=>location.assign('/atelier/'));
