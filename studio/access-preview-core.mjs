// Explicit non-security design fixture: no network, cookies, credentials or real server data.
export const PREVIEW_SESSION='besuden-access-preview-session';
const DATA_KEY='besuden-access-preview-fixtures';

export function createPreviewAccess({storage,clock=()=>new Date()}={}){
 let loggedIn=false,serial=3,pendingInviteId=null;
 let invitations=[
  {id:'sample-1',name:'Beispiel Künstler',pin:'1234',enabled:true,attempts:0,link_available:true},
  {id:'sample-2',name:'Beispiel Team',pin:'2468',enabled:true,attempts:0,link_available:true}
 ];
 let devices=[
  {id:'sample-device-1',invite_id:'sample-1',person:'Beispiel Künstler',device:'Tablet',browser:'Safari',active:true,attempts:0,last_seen:clock().toISOString()},
  {id:'sample-device-2',invite_id:'sample-1',person:'Beispiel Künstler',device:'Desktop',browser:'Chrome',active:true,attempts:0,last_seen:clock().toISOString()}
 ];
 function reload(){
  if(!storage)return;
  try{
   loggedIn=storage.getItem(PREVIEW_SESSION)==='demo';
   const saved=JSON.parse(storage.getItem(DATA_KEY)||'null');
   if(saved&&Array.isArray(saved.invitations)&&Array.isArray(saved.devices)&&Number.isInteger(saved.serial)){
    ({invitations,devices,serial}=saved);
    let migrated=false;
    for(const invite of invitations){
     if(!/^\d{4}$/.test(invite.pin||'')){invite.pin=invite.id==='sample-1'?'1234':invite.id==='sample-2'?'2468':'0000';migrated=true}
    }
    if(migrated)persist();
   }
  }catch{}
 }
 function persist(){try{storage?.setItem(DATA_KEY,JSON.stringify({invitations,devices,serial}))}catch{}}
 function setLogin(value){
  loggedIn=value;
  try{if(value)storage?.setItem(PREVIEW_SESSION,'demo');else storage?.removeItem(PREVIEW_SESSION)}catch{}
 }
 function session(){reload();return {authenticated:loggedIn,...(loggedIn?{role:'owner'}:{}),ownerRemembered:true,registered:false,enrolling:false}}
 function fail(message,status=400){const error=Error(message);error.status=status;throw error}
 function find(id){const invite=invitations.find(item=>item.id===id);if(!invite)fail('Beispielzugang nicht gefunden.',404);return invite}
 const key=id=>'demo-'+id;
 async function request(op,body={}){
  reload();
  if(op==='session'||op==='owner-session')return session();
  if(op==='login'){
   if(body.role!=='owner'||body.recovery||body.code!=='1234')fail('Falsche Test-PIN. Verwende 1234.',401);
   setLogin(true);return session();
  }
  if(op==='logout'){setLogin(false);return {ok:true}}
  if(op==='enrol-start'){
   const token=String(body.linkKey||'');
   if(!token.startsWith('demo-'))fail('Ungültiger Beispiel-Einladungslink.',404);
   const invite=find(token.slice(5));
   if(!invite.enabled)fail('Diese Einladung ist deaktiviert.',403);
   if(invite.attempts>=5)fail('Diese Einladung ist gesperrt. Bitte den Eigentümer kontaktieren.',423);
   if(body.pin!==invite.pin){invite.attempts++;persist();fail('Einladungs-PIN stimmt nicht.',401)}
   pendingInviteId=invite.id;
   return {ok:true};
  }
  if(op==='enrol-finish'){
   if(!pendingInviteId)fail('Bitte zuerst die Einladung prüfen.',401);
   if(!/^\d{4}$/.test(body.pin||'')||body.pin!==body.confirmPin)fail('Die Geräte-PINs stimmen nicht überein.');
   const invite=find(pendingInviteId);
   devices.push({id:'sample-device-'+serial++,invite_id:invite.id,person:invite.name,device:'Vorschau-Gerät',browser:'Preview',active:true,attempts:0,last_seen:clock().toISOString()});
   pendingInviteId=null;persist();return {ok:true};
  }
  if(!loggedIn)fail('Bitte mit der Entwicklungs-PIN anmelden.',401);
  if(op==='manage')return structuredClone({invitations,connected_devices:devices,devices:[]});
  if(op==='invite-create'){
   if(!String(body.name||'').trim()||!/^\d{4}$/.test(body.pin||''))fail('Name und vierstellige PIN eingeben.');
   const invite={id:'sample-'+serial++,name:body.name.trim(),pin:body.pin,enabled:true,attempts:0,link_available:true};
   invitations.push(invite);persist();return {name:invite.name,pin:invite.pin,linkKey:key(invite.id),enabled:true};
  }
  if(op==='invite-rename'){
   const invite=find(body.id);if(!String(body.name||'').trim())fail('Name fehlt.');
   invite.name=body.name.trim();devices=devices.map(device=>device.invite_id===invite.id?{...device,person:invite.name}:device);persist();return {ok:true};
  }
  if(op==='invite-delete'){
   const invite=find(body.id);if(body.confirm!==true)fail('Bitte bestätigen.');
   invitations.splice(invitations.indexOf(invite),1);devices=devices.filter(device=>device.invite_id!==invite.id);persist();return {ok:true};
  }
  if(op==='invite-link')return {linkKey:key(find(body.id).id)};
  if(op==='invite-reissue'){
   const invite=find(body.id);if(!/^\d{4}$/.test(body.pin||''))fail('Vierstellige PIN eingeben.');
   invite.pin=body.pin;invite.attempts=0;persist();return {name:invite.name,pin:invite.pin,linkKey:key(invite.id),enabled:invite.enabled};
  }
  if(op==='invite-enable'){find(body.id).enabled=Boolean(body.enabled);persist();return {ok:true}}
  if(op==='invite-reset'){find(body.id).attempts=0;persist();return {ok:true}}
  if(op==='device-reset'||op==='device-revoke'){
   const device=devices.find(item=>item.id===body.id);if(!device)fail('Beispielgerät nicht gefunden.',404);
   if(op==='device-reset')device.attempts=0;else device.active=false;
   persist();return {ok:true};
  }
  fail('Diese Aktion ist im Design-Test nicht verfügbar.',404);
 }
 return {request,session};
}
