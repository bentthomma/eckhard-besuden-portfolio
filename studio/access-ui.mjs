import {timing} from './design-motion.mjs';
const PIN=/^[0-9]{4}$/,KEY=/^[a-f0-9]{64}$/;
const V1='https://eckhard-besuden-v1.vercel.app';
const roles=['artist','owner'];
export function normalizePin(value){return String(value??'').replace(/[^0-9]/g,'').slice(0,4)}
export function pinSlots(value){const n=normalizePin(value).length;return Array.from({length:4},(_,i)=>({filled:i<n,active:i===n&&n<4}))}

// An explicit invitation is never satisfied by an unrelated existing session.
const validInvitationKey=(value,preview=false)=>KEY.test(value)||Boolean(preview&&/^demo-[a-z0-9-]+$/.test(value));
export function artistStage(state,invitation='',preview=false){
 if(invitation)return validInvitationKey(invitation,preview)?'access-login':'access-missing';
 if(state?.enrolling)return 'device-setup';
 if(state?.authenticated)return 'access-connected';
 if(state?.registered)return 'device-unlock';
 return 'access-missing'
}
function parseKey(){const raw=location.hash.slice(1);if(raw.startsWith('einladung='))return raw.slice(10);return new URLSearchParams(raw).get('key')||''}
export async function accessRequest(op,body){
 const r=await fetch('/api/studio-access?op='+op,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),credentials:'same-origin',cache:'no-store'});
 let d;try{d=await r.json()}catch{throw Error('Zugang derzeit nicht verfügbar.')}
 if(!r.ok){const error=Error(d.error||'Zugang derzeit nicht verfügbar.');error.status=r.status;throw error}return d
}
// A valid registration is not evidence that a device is currently online.
export function invitationStatus(i,now=Date.now()){
 if(!i.enabled)return {kind:'inactive',label:'Einladung deaktiviert'};
 if(i.consumed_at)return {kind:'consumed',label:'Bereits eingelöst'};
 if(i.expires_at&&Number.isFinite(Date.parse(i.expires_at))&&Date.parse(i.expires_at)<=now)return {kind:'expired',label:'Einladung abgelaufen'};
 if(i.attempts>=5)return {kind:'locked',label:'Einladung gesperrt'};
 return {kind:'active',label:'Einladung aktiv'};
}
export function registeredDeviceStatus(d){return !d.active?{kind:'inactive',label:'Nicht registriert'}:d.attempts>=5?{kind:'locked',label:'PIN gesperrt'}:{kind:'active',label:'Registriert'}}
export function accessOverview(owner={}){
 const invitations=owner.invitations||[],all=owner.connected_devices||[],legacy=owner.devices||[],byInvite=new Map(invitations.map(i=>[i.id,[]])),other=[];
 for(const d of all){if(byInvite.has(d.invite_id))byInvite.get(d.invite_id).push(d);else other.push(d)}
 return {people:invitations.map(invite=>{const devices=byInvite.get(invite.id);return {invite,devices,status:invitationStatus(invite),registered:devices.filter(d=>d.active).length}}),other,legacy,registered:[...all,...legacy].filter(d=>d.active).length};
}

export function mountAccess(root,{role='artist',linkKey=parseKey(),embedded=false,onConnected,onClose,unlock=false,request=accessRequest,preview=false,invitationHref=key=>V1+'/#einladung='+key,onSessionChange,initialPreviewState=null}={}){
 if(!roles.includes(role))throw Error('Invalid access role');
 if(root._besudenAccess)return root._besudenAccess;
 const $=id=>root.querySelector('#'+id),text=(id,v)=>{$(id).textContent=v??''};
 let busy=false,stage='',recovery=false,animation=null,state=null,owner=null,disposed=false,reissueId=null,editingInvite=null;
 let key=validInvitationKey(linkKey,preview)?linkKey:'',ownerRemembered=false,devicePhase='choose',pendingTimer=0,phaseAnimation=null;
 let ownerTimer=0,ownerEpoch=0,ownerSignature='',ownerPolling=false,pendingDevice=null,deviceReturnFocus=null;
 if(embedded)root.dataset.embedded='true';
 const refreshInterval=5000;
 if(preview){root.dataset.accessPreview='true';const notice=document.createElement('p');notice.className='access-demo-notice';notice.textContent='Design-Test · keine echten Zugänge';root.prepend(notice);if($('recovery-toggle'))$('recovery-toggle').hidden=true;const studio=root.querySelector('.owner-links a[href="/atelier/"]');if(studio)studio.remove();for(const link of root.querySelectorAll('a[href="/atelier/"]'))link.href='/preview/studio/';const back=root.querySelector('.owner-links a[href="/"]');if(back)back.textContent='Fertig';}
 const controls=[...root.querySelectorAll('[data-pin-control]')];
 const fields=controls.map(n=>n.querySelector('input'));
 function paint(n){const input=n.querySelector('input'),slots=[...n.querySelectorAll('.pin-slots span')],visual=pinSlots(input.value);slots.forEach((s,i)=>{s.dataset.filled=String(visual[i].filled);s.dataset.active=String(visual[i].active)})}
 function updateButtons(){
  if($('access-submit'))$('access-submit').disabled=busy||!(recovery?KEY.test($('access-code').value.toLowerCase()):PIN.test($('access-code').value))||(role==='artist'&&!key);
  if($('device-submit'))$('device-submit').disabled=busy||!PIN.test($('device-pin').value)||(devicePhase==='repeat'&&!PIN.test($('device-confirm').value));
  if($('unlock-submit'))$('unlock-submit').disabled=busy||!PIN.test($('unlock-pin').value)
 }
 function clearFields(){for(const field of fields){field.value='';field.removeAttribute('aria-invalid')}for(const n of controls)paint(n);updateButtons()}
 for(const n of controls){const field=n.querySelector('input');field.addEventListener('input',()=>{if(!(role==='owner'&&recovery&&field.id==='access-code'))field.value=normalizePin(field.value);field.removeAttribute('aria-invalid');const form=field.closest('form');if(form){const message=form.querySelector('.access-error');if(message)message.textContent=''}paint(n);updateButtons()});paint(n)}
 const views=['access-loading','access-missing','access-login','device-setup','device-unlock','access-connected','owner-panel'];
 function show(id,{focus=true}={}){
  if(disposed||stage===id)return;animation?.cancel();stage=id;root.dataset.accessStage=id;if(role==='owner'&&id!=='owner-panel'){stopOwnerRefresh();ownerSignature=''}for(const v of views)if($(v))$(v).hidden=v!==id;
  clearFields();if(id==='device-setup')setDevicePhase('choose',{motion:false});
  const node=$(id);if(node?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animation=node.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing:timing.ease});
  if(focus&&matchMedia('(pointer:fine)').matches)node?.querySelector('input:not([readonly])')?.focus({preventScroll:true})
 }
 function error(id,e){if($(id))text(id,e==null?'':e.message||'Bitte erneut versuchen.')}
 function status(message=''){if($('owner-status'))text('owner-status',message)}
 function updateOwnerButtons(){
  if(role!=='owner')return;
  for(const b of root.querySelectorAll('#owner-panel button[type=submit],#show-invite-form,#owner-logout,.owner-row-actions button,#edit-invite-reissue,#edit-invite-delete,#confirm-invite-delete,#cancel-invite-delete,#close-invite-edit,#cancel-device-revoke,#confirm-device-revoke'))b.disabled=busy;
 }
 async function run(id,fn){
  if(busy||disposed)return;
  busy=true;if(role==='owner'){ownerEpoch++;stopOwnerRefresh()}updateButtons();updateOwnerButtons();error(id,null);
  const active=$(stage);active?.setAttribute('aria-busy','true');clearTimeout(pendingTimer);pendingTimer=setTimeout(()=>active?.classList.add('access-pending'),timing.pending);
  if(id==='owner-error')status();
  try{await fn()}catch(e){if(!disposed){error(id,e);if(['access-error','unlock-error','device-error'].includes(id)){const field=$(stage)?.querySelector('input:not([hidden]):not([readonly])');if(field&&e.status===401){field.setAttribute('aria-invalid','true');field.value='';paint(field.closest('[data-pin-control]'));if(matchMedia('(pointer:fine)').matches)field.focus({preventScroll:true})}}}}
  finally{clearTimeout(pendingTimer);active?.classList.remove('access-pending');active?.removeAttribute('aria-busy');busy=false;if(!disposed){updateButtons();updateOwnerButtons();scheduleOwnerRefresh()}}
 }
 function clearLink(){const hash=location.hash,demoInvite=preview&&hash.startsWith('#demo-invite=');key='';if(hash.startsWith('#einladung=')||new URLSearchParams(hash.slice(1)).has('key')||demoInvite)history.replaceState(history.state,'',location.pathname+location.search+(embedded?'#works':''))}
 function connected(){if(disposed)return;clearLink();show('access-connected',{focus:false});if(onConnected)onConnected()}
 function setDevicePhase(next,{motion=true}={}){
  phaseAnimation?.cancel();devicePhase=next;const repeat=next==='repeat';
  $('device-choose').hidden=repeat;$('device-repeat').hidden=!repeat;
  $('device-confirm').required=repeat;$('device-confirm').value='';
  text('device-step-title',repeat?'PIN wiederholen':'Deine PIN wählen');text('device-step-copy',repeat?'Bestätige deine neue PIN.':'Vier Ziffern für dieses Gerät.');text('device-progress',repeat?'03 / 03':'02 / 03');$('device-progress').setAttribute('aria-label',repeat?'Schritt 3 von 3':'Schritt 2 von 3');
  text('device-action-label',repeat?'Gerät verbinden':'Weiter');$('device-back').hidden=!repeat;error('device-error',null);
  if(!repeat)$('device-pin').value='';for(const n of controls)paint(n);updateButtons();
  const target=$(repeat?'device-repeat':'device-choose');if(motion&&target?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)phaseAnimation=target.animate([{opacity:0,transform:'translateX('+(repeat?6:-6)+'px)'},{opacity:1,transform:'none'}],{duration:timing.tab,easing:timing.ease});
  if(motion)$(repeat?'device-confirm':'device-pin').focus({preventScroll:true})
 }
 function recoveryMode(){
  const field=$('access-code'),n=field.closest('[data-pin-control]');n.dataset.recovery=String(recovery);field.maxLength=field.minLength=recovery?64:4;field.inputMode=recovery?'text':'numeric';field.pattern=recovery?'[a-fA-F0-9]{64}':'[0-9]{4}';field.setAttribute('aria-label',recovery?'Bisheriger Verwaltungscode':'Verwaltungs-PIN');text('owner-login-title',recovery?'Zugang wiederherstellen':'Anmelden');text('owner-login-copy',recovery?'Gib deinen ursprünglichen Wiederherstellungscode ein.':preview?'Zum Testen: PIN 1234.':'Gib deine vierstellige PIN ein.');text('recovery-toggle',recovery?'Zurück zur PIN':'Mit Wiederherstellungscode anmelden');$('access-link-hint').hidden=Boolean(preview||key||recovery||ownerRemembered);clearFields()
 }
 $('access-login').addEventListener('submit',e=>{e.preventDefault();run('access-error',async()=>{
  const code=$('access-code').value;
  if(role==='owner'){if(!recovery&&!key&&!ownerRemembered)throw Error('Öffne deinen persönlichen Verwaltungslink. Die vierstellige PIN allein reicht auf einem neuen Browser nicht.');const result=await request('login',{role:'owner',code:code.toLowerCase(),linkKey:key,recovery});if(disposed)return;ownerRemembered=result.ownerRemembered===true;clearLink();recovery=false;if(!await onSessionChange?.('login'))await loadOwner()}
  else{await request('enrol-start',{linkKey:key,pin:code});if(disposed)return;clearLink();show('device-setup')}
 })});
 if(role==='artist'){
  $('device-setup').addEventListener('submit',e=>{e.preventDefault();if(busy)return;const pin=$('device-pin').value;if(devicePhase==='choose'){if(PIN.test(pin))setDevicePhase('repeat');return}run('device-error',async()=>{if(!PIN.test(pin)||pin!==$('device-confirm').value){$('device-confirm').value='';paint($('device-confirm').closest('[data-pin-control]'));$('device-confirm').focus({preventScroll:true});throw Error('Die PINs stimmen nicht überein.')}await request('enrol-finish',{pin,confirmPin:$('device-confirm').value});connected()})});
  $('device-back').onclick=()=>{if(!busy)setDevicePhase('choose')};
  $('device-unlock').addEventListener('submit',e=>{e.preventDefault();run('unlock-error',async()=>{await request('device-unlock',{pin:$('unlock-pin').value});connected()})});
  $('change-device').onclick=()=>{if(key)show('access-login');else show('access-missing')};
 }else $('recovery-toggle').onclick=()=>{recovery=!recovery;recoveryMode();$('access-code').focus()};
 function row(name,description,actions,key,indicator=null){const r=document.createElement('div');r.className='owner-row';r.dataset.rowKey=key;if(key?.startsWith('device:'))r.classList.add('person-device-row');r.dataset.rowSignature=JSON.stringify([name,description,actions.map(a=>a[0]),indicator]);const c=document.createElement('div');c.className='owner-row-copy';const s=document.createElement('strong'),p=document.createElement('small');s.textContent=name;p.textContent=description;c.append(s,p);if(indicator)c.append(stateChip(indicator));const a=document.createElement('div');a.className='owner-row-actions';for(const [label,fn] of actions){const b=document.createElement('button');b.type='button';b.className='access-small';b.textContent=label;b.onclick=fn;a.append(b)}r.append(c,a);return r}
 function stateChip(state){const node=document.createElement('span');node.className='owner-state';node.dataset.state=state.kind;node.textContent=state.label;return node}
 function revealPanel(node){if(node?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing:timing.ease})}
 function closeDeviceConfirmation({restore=true}={}){
  pendingDevice=null;const panel=$('owner-device-confirmation');if(panel)panel.hidden=true;
  if(restore&&deviceReturnFocus?.isConnected)deviceReturnFocus.focus({preventScroll:true});deviceReturnFocus=null;
 }
 function confirmDevice(d,op){
  if(busy||disposed)return;
  closeInviteEditor();$('invite-form').hidden=true;reissueId=null;
  pendingDevice={id:d.id,op};deviceReturnFocus=document.activeElement;
  text('device-confirm-name',d.device||'Dieses Gerät');$('owner-device-confirmation').hidden=false;
  revealPanel($('owner-device-confirmation'));$('cancel-device-revoke').focus({preventScroll:true});
  $('owner-device-confirmation').scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function personGroup(person,actions,deviceRows){
  const {invite,registered,status:indicator}=person,details=document.createElement('details');details.className='owner-person';details.dataset.rowKey='invite:'+invite.id;
  const summary=document.createElement('summary');summary.className='owner-person-summary';
  const initial=document.createElement('span');initial.className='owner-avatar';initial.setAttribute('aria-hidden','true');initial.textContent=(invite.name||'?').trim().slice(0,1).toUpperCase()||'?';
  const copy=document.createElement('span');copy.className='owner-person-copy';const name=document.createElement('strong');name.textContent=invite.name;
  const meta=document.createElement('small');meta.textContent=(invite.rank===5?'Künstler-Admin · Rang 5':'Künstler · Rang 6')+' · '+(invite.gallery_id||'eckhard-besuden')+' · Link '+(invite.invite_duration_days??7)+' Tage · Gerät '+(invite.device_duration_days??90)+' Tage · '+registered+' '+(registered===1?'registriertes Gerät':'registrierte Geräte');
  copy.append(name,meta,stateChip(indicator));const chevron=document.createElement('span');chevron.className='owner-chevron';chevron.setAttribute('aria-hidden','true');
  summary.append(initial,copy,chevron);
  const body=document.createElement('div');body.className='owner-person-body';
  const toolbar=document.createElement('div');toolbar.className='owner-person-tools';toolbar.append(row('Einladung','',actions,'person-actions:'+invite.id));
  const label=document.createElement('p');label.className='owner-device-label';label.textContent='Geräte';
  const list=document.createElement('div');list.className='owner-device-list';list.append(...deviceRows);
  if(!deviceRows.length){const empty=document.createElement('p');empty.className='owner-empty-devices';empty.textContent='Noch keine Geräte registriert.';list.append(empty)}
  body.append(toolbar,label,list);details.append(summary,body);details.dataset.rowSignature=JSON.stringify([invite.name,registered,indicator,actions.map(a=>a[0]),deviceRows.map(n=>n.dataset.rowSignature)]);
  return details;
 }
 function reconcilePeople(parent,rows){
  const previous=new Map([...parent.children].map(n=>[n.dataset.rowKey,n]));let cursor=parent.firstElementChild;
  for(const fresh of rows){
   const old=previous.get(fresh.dataset.rowKey);let node=fresh;
   if(old){previous.delete(fresh.dataset.rowKey);node=old;
    if(old.dataset.rowSignature!==fresh.dataset.rowSignature){
     if(old.matches('details')&&fresh.matches('details')){
      // Keep the native disclosure and its summary in place while device rows update.
      const summary=old.querySelector('summary');summary.replaceChildren(...fresh.querySelector('summary').childNodes);
      reconcileRows(old.querySelector('.owner-person-tools'),[...fresh.querySelector('.owner-person-tools').children]);
      const list=old.querySelector('.owner-device-list'),next=[...fresh.querySelector('.owner-device-list').children];
      if(next[0]?.classList.contains('owner-empty-devices')){if(!list.querySelector('.owner-empty-devices'))list.replaceChildren(...next)}
      else{list.querySelector('.owner-empty-devices')?.remove();reconcileRows(list,next)}
      old.dataset.rowSignature=fresh.dataset.rowSignature;
     }else{old.replaceWith(fresh);if(cursor===old)cursor=fresh;node=fresh}
    }
   }
   if(node!==cursor)parent.insertBefore(node,cursor);cursor=node.nextElementSibling;
  }
  for(const node of previous.values()){const focused=node.contains(document.activeElement);node.remove();if(focused)$('show-invite-form').focus({preventScroll:true})}
 }
 function reconcileRows(parent,rows){
  const previous=new Map([...parent.children].map(n=>[n.dataset.rowKey,n]));
  let cursor=parent.firstElementChild;
  for(const fresh of rows){
   const old=previous.get(fresh.dataset.rowKey);let node=fresh;
   if(old){previous.delete(fresh.dataset.rowKey);if(old.dataset.rowSignature===fresh.dataset.rowSignature)node=old;else{
    const focus=document.activeElement,wasFocused=old.contains(focus),label=wasFocused?focus.textContent:null;
    old.replaceWith(fresh);if(cursor===old)cursor=fresh;
    if(wasFocused)([...fresh.querySelectorAll('button')].find(b=>b.textContent===label)||fresh.closest('details')?.querySelector('summary')||$('show-invite-form'))?.focus({preventScroll:true});
   }}
   if(node!==cursor)parent.insertBefore(node,cursor);cursor=node.nextElementSibling
  }
  for(const node of previous.values()){const focus=node.contains(document.activeElement),summary=node.closest('details')?.querySelector('summary');node.remove();if(focus)(summary||$('show-invite-form'))?.focus({preventScroll:true})}
 }
 const stamp=s=>s?new Date(s).toLocaleDateString('de-DE'):'–';
 function stopOwnerRefresh(){clearTimeout(ownerTimer);ownerTimer=0}
 function scheduleOwnerRefresh(delay=refreshInterval){
  stopOwnerRefresh();
  if(role==='owner'&&!disposed&&stage==='owner-panel'&&!document.hidden)ownerTimer=setTimeout(refreshOwner,delay)
 }
 function liveStatus(message=''){
  if($('device-live-status')){$('device-live-status').textContent=message;$('device-live-status').hidden=!message}
 }
 function onOwnerVisibility(){
  if(document.hidden)stopOwnerRefresh();
  else if(stage==='owner-panel')refreshOwner()
 }
 async function refreshOwner(){
  if(disposed||role!=='owner'||stage!=='owner-panel'||document.hidden)return;
  if(busy||ownerPolling){scheduleOwnerRefresh();return}
  ownerPolling=true;const epoch=ownerEpoch;
  try{
   await loadOwner({background:true,epoch});
   if(epoch===ownerEpoch)liveStatus()
  }catch(e){
   if(disposed||epoch!==ownerEpoch||stage!=='owner-panel')return;
   if(e.status===401||e.status===403){
    ownerEpoch++;owner=null;closeInviteEditor();closeDeviceConfirmation({restore:false});
    for(const id of ['issued-link','issued-pin','existing-link','invite-pin'])$(id).value='';
    for(const id of ['issued-invite','existing-link-box','invite-form'])$(id).hidden=true;
    const current=await request('owner-session').catch(()=>null);if(disposed)return;ownerRemembered=current?.ownerRemembered===true;show('access-login');recoveryMode();error('access-error',{message:ownerRemembered?'Bitte bestätige deine Verwaltungs-PIN erneut.':'Bitte öffne deinen persönlichen Verwaltungslink erneut.'});
   }else liveStatus('Aktualisierung fehlgeschlagen. Erneuter Versuch …')
  }finally{ownerPolling=false;scheduleOwnerRefresh()}
 }
 async function loadOwner({background=false,epoch=ownerEpoch}={}){
  const next=await request('manage');
  if(disposed||epoch!==ownerEpoch||background&&(busy||stage!=='owner-panel'))return;
  const wasOpen=stage==='owner-panel';owner=next;
  if(!wasOpen)show('owner-panel',{focus:false});
  scheduleOwnerRefresh();
  const signature=JSON.stringify([owner.invitations,owner.connected_devices,owner.devices]);
  if(wasOpen&&signature===ownerSignature)return;
  ownerSignature=signature;
  const invites=$('invite-list'),devices=$('device-list');
  const overview=accessOverview(owner),inviteRows=[],deviceRows=[];
  function deviceRow(d,grouped,legacy=false){
   const indicator=registeredDeviceStatus(d),actions=[];
   if(d.active){if(!legacy&&d.attempts>=5)actions.push(['Entsperren',()=>ownerRun('device-reset',{id:d.id})]);actions.push(['Entfernen',()=>confirmDevice(d,legacy?'revoke':'device-revoke')])}
   return row(grouped?d.device:(d.person?d.person+' · ':'')+d.device,[d.browser,d.last_seen?'Zuletzt '+stamp(d.last_seen):'',d.network_prefix].filter(Boolean).join(' · '),actions,(legacy?'legacy:':'device:')+d.id,indicator);
  }
  for(const person of overview.people){
   const i=person.invite,blocked=i.attempts>=5,actions=[];
   actions.push(['Bearbeiten',()=>openInviteEditor(i)]);
   if(i.link_available&&i.enabled)actions.push(['Link kopieren',()=>copyInvitation(i)]);
   if(!i.link_available)actions.push(['Link erstellen',()=>openInviteForm(i)]);
   if(!i.enabled)actions.push(['Aktivieren',()=>ownerRun('invite-enable',{id:i.id,enabled:true})]);
   if(blocked)actions.push(['Entsperren',()=>ownerRun('invite-reset',{id:i.id})]);
   inviteRows.push(personGroup(person,actions,person.devices.map(d=>deviceRow(d,true))));
  }
  if(!inviteRows.length)inviteRows.push(row('Noch keine Personen','Mit „Neue Person“ beginnen.',[],'empty-invites'));
  text('people-count',String(overview.people.length));text('device-count',String(overview.registered));
  for(const d of overview.other)deviceRows.push(deviceRow(d,false));
  for(const d of overview.legacy)deviceRows.push(deviceRow(d,false,true));
  $('legacy-devices').hidden=!deviceRows.length;
  if(pendingDevice&&!([...overview.people.flatMap(p=>p.devices),...overview.other,...overview.legacy].some(d=>d.id===pendingDevice.id&&d.active))){closeDeviceConfirmation();status('Das Gerät ist nicht mehr registriert.')}
  reconcilePeople(invites,inviteRows);reconcileRows(devices,deviceRows)

 }
 function revealReceipt(result){
  text('issued-name',result.name);
  $('issued-link').value=invitationHref(result.linkKey);
  $('issued-pin').value=result.pin;
  $('issued-link-fallback').hidden=true;
  $('issued-invite').hidden=false;$('invite-form').hidden=true;
  $('invite-name').value='';$('invite-pin').value='';
  const receipt=[];if(result.enabled===false)receipt.push('Einladung ist noch abgeschaltet.');if(result.expiresAt)receipt.push('Link gültig bis '+new Date(result.expiresAt).toLocaleString('de-CH'));if(result.deviceDurationDays)receipt.push('Gerätezugang '+result.deviceDurationDays+' Tage ab Einlösung');text('issued-status',receipt.join(' · '));
  reissueId=null;$('invite-name').readOnly=false;
  const node=$('issued-invite');if(node.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.22,.78,.25,1)'});
 }
 async function ownerRun(op,body){await run('owner-error',async()=>{
  const result=await request(op,body);
  // Show the one-time credentials as soon as the mutation succeeds. A
  // failed list refresh must never discard them or imply creation failed.
  if(result.linkKey)revealReceipt(result);
  const edited=op==='invite-rename'||op==='invite-delete';
  if(edited)closeInviteEditor();
  if(op==='invite-delete'){
   // Do not leave copies of a deleted invitation on screen.
   $('existing-link').value='';$('existing-link-box').hidden=true;
  }
  try{await loadOwner();if(!result.linkKey)status(op==='invite-delete'?'Zugang gelöscht.':op==='invite-rename'?'Name geändert.':'Gespeichert.')}
  catch(e){status('Gespeichert. Die Übersicht konnte nicht aktualisiert werden.');}
 })}
 async function copy(id){
  const field=$(id);if(!field.value)return;
  try{await navigator.clipboard.writeText(field.value);text('issued-status',id==='issued-link'?'Link kopiert.':'PIN kopiert.')}
  catch{if(id==='issued-link')$('issued-link-fallback').hidden=false;field.focus();field.select();text('issued-status','Bitte den markierten Text kopieren.')}
 }
 async function copyInvitation(invitation){
  await run('owner-error',async()=>{
   const result=await request('invite-link',{id:invitation.id});
   const link=invitationHref(result.linkKey);
   try{await navigator.clipboard.writeText(link);status('Link kopiert.')}
   catch{
    $('existing-link').value=link;$('existing-link-box').hidden=false;
    $('existing-link').focus();$('existing-link').select();status('Bitte den markierten Link kopieren.')
   }
  })
 }
 function closeInviteEditor(){
  editingInvite=null;$('invite-edit').hidden=true;$('edit-invite-name').value='';$('invite-delete-confirmation').hidden=true;$('invite-edit-form').hidden=false;
 }
 function openInviteEditor(invitation){
  if(busy)return;closeDeviceConfirmation({restore:false});
  if(!$('issued-invite').hidden){text('issued-status','Bitte schliesse zuerst die aktuelle Einladung.');return}
  $('invite-form').hidden=true;reissueId=null;
  $('existing-link').value='';$('existing-link-box').hidden=true;
  editingInvite=invitation;
  $('edit-invite-name').value=invitation.name;
  $('invite-edit').hidden=false;$('invite-edit-form').hidden=false;$('invite-delete-confirmation').hidden=true;
  error('owner-error',null);status();
  const n=$('invite-edit');if(n.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)n.animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.22,.78,.25,1)'});
  $('edit-invite-name').focus({preventScroll:true});$('edit-invite-name').select();
  n.scrollIntoView({block:'nearest',behavior:'instant'});
 }
 function openInviteForm(invitation=null){
  closeDeviceConfirmation({restore:false});
  if(!$('issued-invite').hidden){text('issued-status','Bitte schliesse zuerst die aktuelle Einladung.');return}
  closeInviteEditor();
  reissueId=invitation?.id||null;
  $('invite-name').value=invitation?.name||'';$('invite-name').readOnly=Boolean(reissueId);
  $('invite-rank').value=String(invitation?.rank??6);$('invite-rank').disabled=Boolean(reissueId);
  $('invite-lifetime').value=String(invitation?.invite_duration_days??7);$('device-lifetime').value=String(invitation?.device_duration_days??90);
  $('invite-pin').value='';
  text('invite-form-title',reissueId?'Link neu erstellen':'Neue Person');
  text('invite-form-note',reissueId?'PIN erneut festlegen. Der alte Link wird ungültig. Ein aktives Gerät muss zuvor widerrufen werden.':'Vier Ziffern für die Einladung vergeben.');
  text('invite-form-submit',reissueId?'Link erstellen':'Einladung erstellen');
  $('invite-form').hidden=false;$('existing-link-box').hidden=true;
  error('owner-error',null);status();
  $(reissueId?'invite-pin':'invite-name').focus()
 }
 if(role==='owner'){
  $('cancel-device-revoke').onclick=()=>closeDeviceConfirmation();
  $('confirm-device-revoke').onclick=()=>{if(!pendingDevice||busy)return;const {op,id}=pendingDevice;closeDeviceConfirmation();ownerRun(op,{id})};
  $('close-invite-edit').onclick=()=>closeInviteEditor();
  $('invite-edit-form').onsubmit=e=>{e.preventDefault();if(editingInvite)ownerRun('invite-rename',{id:editingInvite.id,name:$('edit-invite-name').value})};
  $('edit-invite-reissue').onclick=()=>{if(editingInvite)openInviteForm(editingInvite)};
  $('edit-invite-delete').onclick=()=>{
   if(!editingInvite||busy)return;
   text('delete-invite-name',editingInvite.name+' endgültig löschen?');
   $('invite-edit-form').hidden=true;$('invite-delete-confirmation').hidden=false;
   $('cancel-invite-delete').focus({preventScroll:true})
  };
  $('cancel-invite-delete').onclick=()=>{$('invite-delete-confirmation').hidden=true;$('invite-edit-form').hidden=false;$('edit-invite-delete').focus({preventScroll:true})};
  $('confirm-invite-delete').onclick=()=>{if(editingInvite&&!busy)ownerRun('invite-delete',{id:editingInvite.id,confirm:true})};
  $('show-invite-form').onclick=()=>openInviteForm();
  $('cancel-invite-form').onclick=()=>{$('invite-form').hidden=true;reissueId=null;$('invite-name').readOnly=false;$('invite-rank').disabled=false;$('invite-rank').value='6';$('invite-lifetime').value='7';$('device-lifetime').value='90'};
  $('invite-form').onsubmit=e=>{e.preventDefault();const settings={inviteDurationDays:Number($('invite-lifetime').value),deviceDurationDays:Number($('device-lifetime').value)};if(reissueId)ownerRun('invite-reissue',{id:reissueId,pin:$('invite-pin').value,...settings});else ownerRun('invite-create',{name:$('invite-name').value,pin:$('invite-pin').value,rank:Number($('invite-rank').value),...settings})};
  $('existing-link-close').onclick=()=>{$('existing-link').value='';$('existing-link-box').hidden=true};
  $('copy-issued-link').onclick=()=>copy('issued-link');$('copy-issued-pin').onclick=()=>copy('issued-pin');
  $('close-issued').onclick=()=>{$('issued-link').value='';$('issued-pin').value='';$('issued-link-fallback').hidden=true;$('issued-invite').hidden=true;text('issued-status','');$('show-invite-form').focus({preventScroll:true})};
  $('owner-logout').onclick=()=>run('owner-error',async()=>{await request('logout',{role:'owner'});closeInviteEditor();closeDeviceConfirmation({restore:false});$('issued-link').value='';$('issued-pin').value='';$('issued-invite').hidden=true;$('existing-link').value='';$('existing-link-box').hidden=true;owner=null;recovery=false;show('access-login');recoveryMode();onSessionChange?.('logout')});
 }
 async function boot(){
  try{state=preview&&initialPreviewState?initialPreviewState:await request(role==='owner'?'owner-session':'session');if(disposed)return;
   if(role==='owner'){ownerRemembered=state.ownerRemembered===true;if(state.authenticated&&state.role==='owner'&&(!key||ownerRemembered))await loadOwner();else{show('access-login');recoveryMode()}return}
   const next=artistStage(state,linkKey,preview);
   if(next==='access-connected'){connected();return}
   show(next);
   if(next==='device-unlock'&&state.locked)error('unlock-error',{message:'Dieser Browser ist gesperrt. Bitte bei Ben melden.'})
  }catch(e){if(role==='owner'){show('access-login');recoveryMode();error('access-error',e)}else{show(key?'access-login':'access-missing');if(key)error('access-error',e)}}
 }
 if(role==='owner'){document.addEventListener('visibilitychange',onOwnerVisibility);window.addEventListener('focus',onOwnerVisibility);window.addEventListener('pageshow',onOwnerVisibility)}
 const controller={dispose(){disposed=true;phaseAnimation?.cancel();clearTimeout(pendingTimer);ownerEpoch++;stopOwnerRefresh();document.removeEventListener('visibilitychange',onOwnerVisibility);window.removeEventListener('focus',onOwnerVisibility);window.removeEventListener('pageshow',onOwnerVisibility);animation?.cancel();clearFields();delete root._besudenAccess},get stage(){return stage}};
 root._besudenAccess=controller;boot();return controller
}
if(typeof document!=='undefined'&&document.documentElement.dataset.accessRole){
 const role=document.documentElement.dataset.accessRole,root=document.querySelector('.access-shell');if(root)mountAccess(root,{role,onConnected:role==='artist'?()=>{/* Success stays visible until the recipient chooses the next action. */}:undefined})
}
