// Presentation only. The server verifies every protected route independently.
export function studioEntryState(session){
 if(session?.authenticated===true&&session.role==='owner')return {kind:'admin',de:'Admin',en:'Admin',href:'/atelier/'};
 if(session?.authenticated===true&&session.role==='artist')return {kind:'studio',de:'Studio',en:'Studio',href:'/atelier/'};
 if(session?.registered===true&&session.ownerRemembered!==true)return {kind:'artist-unlock',de:'Anmelden',en:'Sign in',href:'/#studio-verbinden'};
 return {kind:'sign-in',de:'Anmelden',en:'Sign in',href:'/zugang/'};
}
