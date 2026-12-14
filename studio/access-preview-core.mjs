// Explicit non-security design fixture: no network, cookies, credentials or real server data.
export const PREVIEW_SESSION='besuden-access-preview-session';
const DATA_KEY='besuden-access-preview-fixtures';
export function createPreviewAccess({storage,clock=()=>new Date()}={}){
 let loggedIn=false,serial=3;
 let invitations=[{id:'sample-1',name:'Beispiel Künstler',pin:'1234',enabled:true,attempts:0,link_available:true},{id:'sample-2',name:'Beispiel Team',pin:'2468',enabled:true,attempts:0,link_available:true}];\n let pendingInviteId=null;
 let devices=[{id:'sample-device-1',invite_id:'sample-1',person:'Beispiel Künstler',device:'Tablet',browser:'Safari',active:true,attempts:0,last_seen:clock().toISOString()},{id:'sample-device-2',invite_id:'sample-1',person:'Beispiel Künstler',device:'Desktop',browser:'Chrome',active:true,attempts:0,last_seen:clock().toISOString()}];
 function reload(){if(!storage)return;try{loggedIn=storage.getItem(PREVIEW_SESSION)==='demo';const saved=JSON.parse(storage.getItem(DATA_KEY)||'null');if(saved&&Array.isArray(saved.invitations)&&Array.isArray(saved.devices)&&Number.isInteger(saved.serial)){({invitations,devices,serial}=saved)}}catch{}}
 reload();
 function persist(){try{storage?.setItem(DATA_KEY,JSON.stringify({invitations,devices,serial}))}catch{}}
 function setLogin(value){loggedIn=value;try{if(value)storage?.setItem(PREVIEW_SESSION,'demo');else storage?.removeItem(PREVIEW_SESSION)}catch{}}
 function session(){reload();return {authenticated:loggedIn,...(loggedIn?{role:'owner'}:{}),ownerRemembered:true,registered:false,enrolling:false}}
 function fail(message,status=400){const e=Error(message);e.status=status;throw e}
 function find(id){const i=invitations.find(x=>x.id===id);if(!i)fail('Beispielzugang nicht gefunden.',404);return i}
 const key=id=>'demo-'+id;
 async function request(op,body={}){
  reload();
  if(op==='session'||op==='owner-session')return session();
  if(op==='login'){
   if(body.role!=='owner'||body.recovery||body.code!=='1234')fail('Falsche Test-PIN. Verwende 1234.',401);
   setLogin(true);return session();
  }
  if(op==='logout'){setLogin(false);return {ok:true}}
  if(!loggedIn)fail('Bitte mit der Entwicklungs-PIN anmelden.',401);
  if(op==='manage')return structuredClone({invitations,connected_devices:devices,devices:[]});
  if(op==='invite-create'){
   if(!String(body.name||'').trim()||!/^\d{4}$/.test(body.pin||''))fail('Name und vierstellige PIN eingeben.');
   const i={id:'sample-'+serial++,name:body.name.trim(),pin:body.pin,enabled:true,attempts:0,link_available:true};invitations.push(i);persist();
   return {name:i.name,pin:body.pin,linkKey:key(i.id),enabled:true};
  }
  if(op==='invite-rename'){const i=find(body.id);if(!String(body.name||'').trim())fail('Name fehlt.');i.name=body.name.trim();devices=devices.map(d=>d.invite_id===i.id?{...d,person:i.name}:d);persist();return {ok:true}}
  if(op==='invite-delete'){const i=find(body.id);if(body.confirm!==true)fail('Bitte bestätigen.');invitations.splice(invitations.indexOf(i),1);devices=devices.filter(d=>d.invite_id!==i.id);persist();return {ok:true}}
  if(op==='invite-link')return {linkKey:key(find(body.id).id)};
  if(op==='invite-reissue'){const i=find(body.id);if(!/^\d{4}$/.test(body.pin||''))fail('Vierstellige PIN eingeben.');return {name:i.name,pin:body.pin,linkKey:key(i.id),enabled:i.enabled}}
  if(op==='invite-enable'){find(body.id).enabled=Boolean(body.enabled);persist();return {ok:true}}
  if(op==='invite-reset'){find(body.id).attempts=0;persist();return {ok:true}}
  if(op==='device-reset'||op==='device-revoke'){const d=devices.find(x=>x.id===body.id);if(!d)fail('Beispielgerät nicht gefunden.',404);if(op==='device-reset')d.attempts=0;else d.active=false;persist();return {ok:true}}
  fail('Diese Aktion ist im Design-Test nicht verfügbar.',404);
 }
 return {request,session};
}
