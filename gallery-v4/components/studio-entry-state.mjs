// Presentation only. The server verifies every protected route independently.
export function studioEntryState(session){
 if(session?.authenticated===true&&session.role==='owner')return {kind:'admin',de:'Admin',en:'Admin',href:'/atelier/'};
 if(session?.authenticated===true&&session.role==='artist')return {kind:'studio',de:'Studio',en:'Studio',href:'/atelier/'};
 if(session?.registered===true&&session.ownerRemembered!==true)return {kind:'artist-unlock',de:'Anmelden',en:'Sign in',href:'/#studio-verbinden'};
 return {kind:'sign-in',de:'Anmelden',en:'Sign in',href:'/zugang/'};
}

// Focus, pageshow and hash routing can all request the same session concurrently.
// They must await the same authoritative result. A completed login/enrolment
// requires a fresh request, not a snapshot started before the cookie changed.
export function createSessionRefresh(read,onSession){
 let pending=null;
 function refresh(){
  if(pending)return pending;
  pending=Promise.resolve().then(read).then(data=>{if(!data||typeof data.authenticated!=='boolean')return false;onSession(data);return true}).catch(()=>false).finally(()=>{pending=null});
  return pending;
 }
 async function afterChange(){if(pending)await pending;return refresh()}
 return {refresh,afterChange};
}
export function studioUnlockDestination(session){
 const state=studioEntryState(session);
 if(state.kind==='admin'||state.kind==='studio')return '/atelier/';
 if(session?.ownerRemembered)return '/zugang/';
 return null;
}
