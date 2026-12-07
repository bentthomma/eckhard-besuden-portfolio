import {timing} from './design-motion.mjs';
const PIN=/^[0-9]{4}$/,KEY=/^[a-f0-9]{64}$/;
const V1='https://eckhard-besuden-v1.vercel.app';
const roles=['artist','owner'];
// An explicit invitation is never satisfied by an unrelated existing session.
export function artistStage(state,invitation=''){
 if(invitation)return KEY.test(invitation)?'access-login':'access-missing';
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
export function mountAccess(root,{role='artist',linkKey=parseKey(),embedded=false,onConnected,onClose,unlock=false,request=accessRequest,preview=false,invitationHref=key=>V1+'/#einladung='+key,onSessionChange}={}){
 if(!roles.includes(role))throw Error('Invalid access role');
 if(root._besudenAccess)return root._besudenAccess;
 const $=id=>root.querySelector('#'+id),text=(id,v)=>{$(id).textContent=v??''};
 let busy=false,stage='',recovery=false,animation=null,state=null,owner=null,disposed=false,reissueId=null,editingInvite=null;
 let key=KEY.test(linkKey)?linkKey:'',ownerRemembered=false,devicePhase='choose',pendingTimer=0,phaseAnimation=null;
 let ownerTimer=0,ownerEpoch=0,ownerSignature='',ownerPolling=false;
 const refreshInterval=5000;
 if(preview){root.dataset.accessPreview='true';const notice=document.createElement('p');notice.className='access-demo-notice';notice.textContent='Design-Test · keine echten Zugänge';root.prepend(notice);if($('recovery-toggle'))$('recovery-toggle').hidden=true;const studio=root.querySelector('.owner-links a[href="/atelier/"]');if(studio)studio.remove();const back=root.querySelector('.owner-links a[href="/"]');if(back)back.textContent='Fertig';}
 const controls=[...root.querySelectorAll('[data-pin-control]')];
 const fields=controls.map(n=>n.querySelector('input'));
 function paint(n){const input=n.querySelector('input'),slots=[...n.querySelectorAll('.pin-slots span')];slots.forEach((s,i)=>{s.dataset.filled=String(i<input.value.length);s.dataset.active=String(i===Math.min(3,input.value.length))})}
 function updateButtons(){
  if($('access-submit'))$('access-submit').disabled=busy||!(recovery?KEY.test($('access-code').value.toLowerCase()):PIN.test($('access-code').value))||(role==='artist'&&!key);
  if($('device-submit'))$('device-submit').disabled=busy||!PIN.test($('device-pin').value)||(devicePhase==='repeat'&&!PIN.test($('device-confirm').value));
  if($('unlock-submit'))$('unlock-submit').disabled=busy||!PIN.test($('unlock-pin').value)
 }
 function clearFields(){for(const field of fields)field.value='';for(const n of controls)paint(n);updateButtons()}
 for(const n of controls){const field=n.querySelector('input');field.addEventListener('input',()=>{if(!(role==='owner'&&recovery&&field.id==='access-code'))field.value=field.value.replace(/\D/g,'').slice(0,4);paint(n);updateButtons()});paint(n)}
 const views=['access-loading','access-missing','access-login','device-setup','device-unlock','access-connected','owner-panel'];
 function show(id,{focus=true}={}){
  if(disposed||stage===id)return;animation?.cancel();stage=id;if(role==='owner'&&id!=='owner-panel'){stopOwnerRefresh();ownerSignature=''}for(const v of views)if($(v))$(v).hidden=v!==id;
  clearFields();if(id==='device-setup')setDevicePhase('choose',{motion:false});
  const node=$(id);if(node?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animation=node.animate([{opacity:.45,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing:timing.ease});
  if(focus&&matchMedia('(pointer:fine)').matches)node?.querySelector('input:not([readonly])')?.focus({preventScroll:true})
 }
 function error(id,e){if($(id))text(id,e==null?'':e.message||'Bitte erneut versuchen.')}
 function status(message=''){if($('owner-status'))text('owner-status',message)}
 function updateOwnerButtons(){
  if(role!=='owner')return;
  for(const b of root.querySelectorAll('#owner-panel button[type=submit],#show-invite-form,#owner-logout,.owner-row-actions button,#edit-invite-reissue,#edit-invite-delete,#confirm-invite-delete,#cancel-invite-delete,#close-invite-edit'))b.disabled=busy;
 }
 async function run(id,fn){
  if(busy||disposed)return;
  busy=true;if(role==='owner'){ownerEpoch++;stopOwnerRefresh()}updateButtons();updateOwnerButtons();error(id,null);
  const active=$(stage);active?.setAttribute('aria-busy','true');clearTimeout(pendingTimer);pendingTimer=setTimeout(()=>active?.classList.add('access-pending'),timing.pending);
  if(id==='owner-error')status();
  try{await fn()}catch(e){if(!disposed)error(id,e)}
  finally{clearTimeout(pendingTimer);active?.classList.remove('access-pending');active?.removeAttribute('aria-busy');busy=false;if(!disposed){updateButtons();updateOwnerButtons();scheduleOwnerRefresh()}}
 }
 function clearLink(){key='';if(location.hash.startsWith('#einladung=')||new URLSearchParams(location.hash.slice(1)).has('key'))history.replaceState(history.state,'',location.pathname+location.search+(embedded?'#works':''))}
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
  const field=$('access-code'),n=field.closest('[data-pin-control]');n.dataset.recovery=String(recovery);field.maxLength=field.minLength=recovery?64:4;field.inputMode=recovery?'text':'numeric';field.pattern=recovery?'[a-fA-F0-9]{64}':'[0-9]{4}';field.setAttribute('aria-label',recovery?'Bisheriger Verwaltungscode':'Verwaltungs-PIN');text('owner-login-title',recovery?'Zugang wiederherstellen':'Dein Zugang');text('owner-login-copy',recovery?'Der ursprüngliche 64-stellige Wiederherstellungscode.':preview?'Entwicklungs-PIN 1234.':'Deine vierstellige Verwaltungs-PIN.');text('recovery-toggle',recovery?'Zurück zur PIN':'Mit Wiederherstellungscode anmelden');$('access-link-hint').hidden=Boolean(preview||key||recovery||ownerRemembered);clearFields()
 }
 $('access-login').addEventListener('submit',e=>{e.preventDefault();run('access-error',async()=>{
  const code=$('access-code').value;
  if(role==='owner'){if(!recovery&&!key&&!ownerRemembered)throw Error('Öffne deinen persönlichen Verwaltungslink. Die vierstellige PIN allein reicht auf einem neuen Browser nicht.');const result=await request('login',{role:'owner',code:code.toLowerCase(),linkKey:key,recovery});ownerRemembered=result.ownerRemembered===true;clearLink();recovery=false;if(!await onSessionChange?.('login'))await loadOwner()}
  else{await request('enrol-start',{linkKey:key,pin:code});if(disposed)return;clearLink();show('device-setup')}
 })});
 if(role==='artist'){
  $('device-setup').addEventListener('submit',e=>{e.preventDefault();if(busy)return;const pin=$('device-pin').value;if(devicePhase==='choose'){if(PIN.test(pin))setDevicePhase('repeat');return}run('device-error',async()=>{if(!PIN.test(pin)||pin!==$('device-confirm').value){$('device-confirm').value='';paint($('device-confirm').closest('[data-pin-control]'));$('device-confirm').focus({preventScroll:true});throw Error('Die PINs stimmen nicht überein.')}await request('enrol-finish',{pin,confirmPin:$('device-confirm').value});connected()})});
  $('device-back').onclick=()=>{if(!busy)setDevicePhase('choose')};
  $('device-unlock').addEventListener('submit',e=>{e.preventDefault();run('unlock-error',async()=>{await request('device-unlock',{pin:$('unlock-pin').value});connected()})});
  $('change-device').onclick=()=>{if(key)show('access-login');else show('access-missing')};
 }else $('recovery-toggle').onclick=()=>{recovery=!recovery;recoveryMode();$('access-code').focus()};
 function row(name,description,actions,key){const r=document.createElement('div');r.className='owner-row';r.dataset.rowKey=key;if(key?.startsWith('device:'))r.classList.add('person-device-row');r.dataset.rowSignature=JSON.stringify([name,description,actions.map(a=>a[0])]);const c=document.createElement('div');c.className='owner-row-copy';const s=document.createElement('strong'),p=document.createElement('small');s.textContent=name;p.textContent=description;c.append(s,p);const a=document.createElement('div');a.className='owner-row-actions';for(const [label,fn] of actions){const b=document.createElement('button');b.type='button';b.className='access-small';b.textContent=label;b.onclick=fn;a.append(b)}r.append(c,a);return r}
 function reconcileRows(parent,rows){
  const previous=new Map([...parent.children].map(n=>[n.dataset.rowKey,n]));
  let cursor=parent.firstElementChild;
  for(const fresh of rows){
   const old=previous.get(fresh.dataset.rowKey);let node=fresh;
   if(old){previous.delete(fresh.dataset.rowKey);if(old.dataset.rowSignature===fresh.dataset.rowSignature)node=old;else{
    const focus=document.activeElement,wasFocused=old.contains(focus),label=wasFocused?focus.textContent:null;
    old.replaceWith(fresh);if(cursor===old)cursor=fresh;
    if(wasFocused)[...fresh.querySelectorAll('button')].find(b=>b.textContent===label)?.focus({preventScroll:true});
   }}
   if(node!==cursor)parent.insertBefore(node,cursor);cursor=node.nextElementSibling
  }
  for(const node of previous.values())node.remove()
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
    ownerEpoch++;owner=null;closeInviteEditor();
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
  const inviteRows=[],deviceRows=[],all=owner.connected_devices||[],legacy=owner.devices||[];
  const linked=new Set((owner.invitations||[]).map(i=>i.id));
  function deviceRow(d,grouped){return row(grouped?d.device:d.person+' · '+d.device,d.browser+' · '+(!d.active?'Abgemeldet':d.attempts>=5?'PIN gesperrt':'Zuletzt '+stamp(d.last_seen))+(d.network_prefix?' · '+d.network_prefix:''),d.active?[[d.attempts>=5?'Entsperren':'Sperren',()=>{if(d.attempts>=5)ownerRun('device-reset',{id:d.id});else if(confirm(d.device+' abmelden?'))ownerRun('device-revoke',{id:d.id})}]]:[],'device:'+d.id)}
  for(const i of owner.invitations||[]){
   const blocked=i.attempts>=5,actions=[];
   if(i.link_available&&i.enabled)actions.push(['Link kopieren',()=>copyInvitation(i)]);
   if(!i.link_available)actions.push(['Link erstellen',()=>openInviteForm(i)]);
   actions.push(['Bearbeiten',()=>openInviteEditor(i)]);
   if(!i.enabled)actions.push(['Aktivieren',()=>ownerRun('invite-enable',{id:i.id,enabled:true})]);
   if(blocked)actions.push(['Entsperren',()=>ownerRun('invite-reset',{id:i.id})]);
   const children=all.filter(d=>d.invite_id===i.id),activeCount=children.filter(d=>d.active).length;
   inviteRows.push(row(i.name,(blocked?'PIN gesperrt':i.enabled?'Einladung aktiv':'Einladung aus')+' · '+activeCount+(activeCount===1?' Gerät':' Geräte'),actions,'invite:'+i.id));
   for(const d of children)inviteRows.push(deviceRow(d,true))
  }
  if(!inviteRows.length)inviteRows.push(row('Noch keine Einladungen','Mit „Neue Person“ beginnen.',[],'empty-invites'));
  text('device-count',String(all.filter(d=>d.active).length+legacy.filter(d=>d.active).length)+' verbunden');
  for(const d of all.filter(d=>!linked.has(d.invite_id)))deviceRows.push(deviceRow(d,false));
  for(const d of legacy)deviceRows.push(row(d.device,d.browser+' · '+(d.active?'Verbunden':'Abgemeldet'),d.active?[['Sperren',()=>{if(confirm(d.device+' abmelden?'))ownerRun('revoke',{id:d.id})}]]:[],'legacy:'+d.id));
  $('legacy-devices').hidden=!deviceRows.length;
  reconcileRows(invites,inviteRows);reconcileRows(devices,deviceRows)
 }
 function revealReceipt(result){
  text('issued-name',result.name);
  $('issued-link').value=invitationHref(result.linkKey);
  $('issued-pin').value=result.pin;
  $('issued-link-fallback').hidden=true;
  $('issued-invite').hidden=false;$('invite-form').hidden=true;
  $('invite-name').value='';$('invite-pin').value='';
  text('issued-status',result.enabled===false?'Einladung ist noch abgeschaltet.':'');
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
  if(busy)return;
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
  if(!$('issued-invite').hidden){text('issued-status','Bitte schliesse zuerst die aktuelle Einladung.');return}
  closeInviteEditor();
  reissueId=invitation?.id||null;
  $('invite-name').value=invitation?.name||'';$('invite-name').readOnly=Boolean(reissueId);
  $('invite-pin').value='';
  text('invite-form-title',reissueId?'Link neu erstellen':'Neue Person');
  text('invite-form-note',reissueId?'PIN erneut festlegen. Der alte Link wird ungültig; verbundene Geräte bleiben erhalten.':'Vier Ziffern für die Einladung vergeben.');
  text('invite-form-submit',reissueId?'Link erstellen':'Einladung erstellen');
  $('invite-form').hidden=false;$('existing-link-box').hidden=true;
  error('owner-error',null);status();
  $(reissueId?'invite-pin':'invite-name').focus()
 }
 if(role==='owner'){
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
  $('cancel-invite-form').onclick=()=>{$('invite-form').hidden=true;reissueId=null;$('invite-name').readOnly=false};
  $('invite-form').onsubmit=e=>{e.preventDefault();if(reissueId)ownerRun('invite-reissue',{id:reissueId,pin:$('invite-pin').value});else ownerRun('invite-create',{name:$('invite-name').value,pin:$('invite-pin').value})};
  $('existing-link-close').onclick=()=>{$('existing-link').value='';$('existing-link-box').hidden=true};
  $('copy-issued-link').onclick=()=>copy('issued-link');$('copy-issued-pin').onclick=()=>copy('issued-pin');
  $('close-issued').onclick=()=>{$('issued-link').value='';$('issued-pin').value='';$('issued-link-fallback').hidden=true;$('issued-invite').hidden=true;text('issued-status','');$('show-invite-form').focus({preventScroll:true})};
  $('owner-logout').onclick=()=>run('owner-error',async()=>{await request('logout',{role:'owner'});closeInviteEditor();$('issued-link').value='';$('issued-pin').value='';$('issued-invite').hidden=true;$('existing-link').value='';$('existing-link-box').hidden=true;owner=null;recovery=false;show('access-login');recoveryMode();onSessionChange?.('logout')});
 }
 async function boot(){
  try{state=await request(role==='owner'?'owner-session':'session');if(disposed)return;
   if(role==='owner'){ownerRemembered=state.ownerRemembered===true;if(state.authenticated&&state.role==='owner'&&(!key||ownerRemembered))await loadOwner();else{show('access-login');recoveryMode()}return}
   const next=artistStage(state,linkKey);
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
