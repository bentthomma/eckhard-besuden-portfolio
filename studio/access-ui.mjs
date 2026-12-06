const $=id=>document.getElementById(id),role=document.documentElement.dataset.accessRole;
const liveGallery=['eckhard-besuden.vercel.app','eckhard-besuden-v1.vercel.app'].includes(location.hostname);
if(liveGallery){const link=document.querySelector('#access-connected a.primary');if(link)link.href='/'}
let owner=null,busy=false,recovery=false,issuedLink='';
const rawKey=new URLSearchParams(location.hash.slice(1)).get('key')||'';
let linkKey=/^[a-f0-9]{64}$/.test(rawKey)?rawKey:'';
function loginMode(){const field=$('access-code');field.value='';field.minLength=recovery?64:4;field.maxLength=recovery?64:4;field.inputMode=recovery?'text':'numeric';field.pattern=recovery?'[0-9a-fA-F]{64}':'[0-9]{4}';text('access-code-label',recovery?'Bisheriger Verwaltungscode':'PIN');$('access-link-hint').hidden=Boolean(linkKey||recovery);$('access-submit').disabled=busy||!(linkKey||recovery);if($('recovery-toggle'))text('recovery-toggle',recovery?'Zurück zur PIN':'Zugang wiederherstellen')}
if($('recovery-toggle'))$('recovery-toggle').onclick=()=>{recovery=!recovery;loginMode();$('access-code').focus()};
async function request(op,body){
 const r=await fetch('/api/studio-access?op='+op,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),credentials:'same-origin',cache:'no-store'});
 let data;try{data=await r.json()}catch{throw Error('Zugang derzeit nicht verfügbar.')}
 if(!r.ok)throw Error(data.error||'Zugang derzeit nicht verfügbar.');return data;
}
function show(id){for(const x of ['access-loading','access-login','access-connected','owner-panel'])if($(x))$(x).hidden=x!==id}
function text(id,s){$(id).textContent=s}
function error(e,id='access-error'){text(id,e?.message||'Bitte erneut versuchen.')}
function button(label,cls,onClick){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.onclick=onClick;return b}
function stamp(x){return x?new Date(x).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}):'—'}
async function loadOwner(){
 owner=await request('manage');show('owner-panel');
 text('invite-state',owner.enabled?'Aktiv':owner.has_code?'Deaktiviert':'Noch nicht eingerichtet');
 text('toggle-invite',owner.enabled?'Abschalten':'Aktivieren');$('toggle-invite').disabled=!owner.has_code;
 text('issue-code',owner.has_code?'Neuen Code erstellen':'Zugangscode erstellen');text('invite-link',issuedLink?'Persönlicher Einladungslink':owner.has_code?'Link bei Erstellung sichern':'Noch kein persönlicher Link');$('copy-invite').hidden=!issuedLink;
 const active=owner.devices.filter(d=>d.active);text('device-count',active.length+' aktiv');$('revoke-all').hidden=!active.length;
 const list=$('device-list');list.replaceChildren();
 if(!owner.devices.length){const p=document.createElement('p');p.className='access-note';p.textContent='Noch keine Geräte verbunden.';list.append(p)}
 for(const d of owner.devices){
  const row=document.createElement('div');row.className='device-row';const copy=document.createElement('div'),title=document.createElement('strong'),info=document.createElement('small'),status=document.createElement('small');
  title.textContent=d.device;info.textContent=d.browser+' · '+(d.active?'Aktiv':'Abgemeldet');status.textContent='Zuletzt '+stamp(d.last_seen)+(d.network_prefix?' · '+d.network_prefix:'');copy.append(title,info,status);row.append(copy);
  if(d.active)row.append(button('Sperren','quiet',()=>{if(confirm(d.device+' abmelden?'))perform('revoke',{id:d.id})}));list.append(row)
 }
}
async function perform(op,data){
 if(busy)return;busy=true;text('owner-error','');text('owner-status','');
 try{const r=await request(op,data);if(r.linkKey&&r.pin){issuedLink=location.origin+'/einladung/#key='+r.linkKey;$('artist-code').value=r.pin;$('issued-code').hidden=false}await loadOwner();if(r.linkKey)text('owner-status','Persönlichen Link und PIN jetzt sichern.');else text('owner-status','Gespeichert.')}
 catch(e){error(e,'owner-error');try{await loadOwner()}catch{}}
 finally{busy=false}
}
async function copy(value){try{await navigator.clipboard.writeText(value);text('owner-status','Kopiert.')}catch{text('owner-status','Bitte den Text manuell kopieren.')}}
$('access-login').onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;$('access-submit').disabled=true;text('access-error','');
 try{const r=await request('login',{role,code:$('access-code').value.trim().toLowerCase(),linkKey,recovery,device:$('access-device')?.value||''});$('access-code').value='';history.replaceState(null,'',location.pathname);linkKey='';recovery=false;if(r.role==='owner'&&role==='owner')await loadOwner();else show('access-connected')}
 catch(e){error(e)}finally{busy=false;loginMode()}
};
async function logout(){try{await request('logout',{});if($('artist-code'))$('artist-code').value='';if($('issued-code'))$('issued-code').hidden=true;owner=null;issuedLink='';recovery=false;show('access-login');loginMode()}catch(e){if(role==='owner')error(e,'owner-error');else alert(e.message)}}
$('artist-logout').onclick=logout;
if(role==='owner'){
 $('owner-logout').onclick=logout;
 $('toggle-invite').onclick=()=>{if(!owner)return;if(owner.enabled&&!confirm('Neue Anmeldungen sperren? Bestehende Geräte bleiben verbunden.'))return;perform('enabled',{enabled:!owner.enabled,revision:owner.revision})};
 $('issue-code').onclick=()=>{if(!owner)return;if(owner.has_code&&!confirm('Neuen Zugangscode erstellen? Der alte Link und die PIN werden ungültig. Bestehende Geräte bleiben verbunden.'))return;$('issued-code').hidden=true;$('artist-code').value='';perform('issue',{revision:owner.revision})};
 $('copy-invite').onclick=()=>issuedLink&&copy(issuedLink);$('copy-code').onclick=()=>copy($('artist-code').value);
 $('revoke-all').onclick=()=>{if(confirm('Alle verbundenen Geräte abmelden?'))perform('revoke_all',{})};
}
(async()=>{try{const r=await request('session');if(r.authenticated&&r.role===role){if(role==='owner')await loadOwner();else show('access-connected')}else{show('access-login');loginMode()}}catch(e){show('access-login');loginMode();error(e)}})();
