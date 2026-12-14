import {baseData,readState,mutate} from '/studio/data.mjs';
import {change,eventsFor,eventStatus,dateRange,localToday} from '/studio/catalog-core.mjs';

export function mountPreviewExhibitions({dialog,trigger,onOpen=()=>{},onClose=()=>{},onUpdated=()=>{},getLanguage=()=>document.documentElement.lang}){
 const list=dialog.querySelector('#preview-event-list'),form=dialog.querySelector('#preview-event-form'),title=dialog.querySelector('#preview-event-title'),venue=dialog.querySelector('#preview-event-venue'),start=dialog.querySelector('#preview-event-start'),end=dialog.querySelector('#preview-event-end'),error=dialog.querySelector('#preview-event-error'),submit=dialog.querySelector('#preview-event-save'),newButton=dialog.querySelector('#preview-event-new'),close=dialog.querySelector('#preview-events-close'),formCancel=dialog.querySelector('#preview-event-cancel');
 let editing=null,original=null,busy=false;
 const lang=()=>getLanguage()==='en'?'en':'de';
 const words=(de,en)=>lang()==='en'?en:de;
 const text=(node,value)=>{node.textContent=value??''};
 async function render(){
  const state=await readState(),rows=eventsFor(state);list.replaceChildren();
  for(const event of rows){
   const row=document.createElement('article');row.className='preview-event-admin-row';
   const copy=document.createElement('div'),heading=document.createElement('strong'),meta=document.createElement('small'),status=document.createElement('small');
   text(heading,event.title);text(meta,event.venue+' · '+dateRange(event));
   const rawStatus=eventStatus(event,localToday()),translatedStatus=rawStatus==='Aktuell'?words('Aktuell','Current'):rawStatus==='Demnächst'?words('Demnächst','Upcoming'):rawStatus==='Vergangen'?words('Vergangen','Past'):rawStatus;
   const stateLabel=event.cancelled?words('Abgesagt','Cancelled'):!event.visible?words('Ausgeblendet','Hidden'):translatedStatus;
   text(status,stateLabel);status.className='preview-event-status';copy.append(heading,meta,status);
   const actions=document.createElement('div');actions.className='preview-event-actions';
   const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);actions.append(b)};
   button(words('Bearbeiten','Edit'),()=>openForm(event));
   button(event.cancelled?words('Absage zurücknehmen','Restore cancellation'):words('Absagen','Cancel'),()=>mutateEvent({type:event.cancelled?'restoreEvent':'cancelEvent',id:event.id}));
   button(event.visible?words('Ausblenden','Hide'):words('Wieder anzeigen','Show'),()=>mutateEvent({type:'setEventVisibility',id:event.id,expectedEvent:event,visible:!event.visible}));
   row.append(copy,actions);list.append(row);
  }
 }
 async function mutateEvent(action){
  if(busy)return;busy=true;
  try{const base=await baseData();await mutate(state=>change(state,base.works,base.rooms,action));await render();onUpdated()}
  catch(e){error.textContent=e.message||words('Änderung fehlgeschlagen.','Could not update event.')}
  finally{busy=false}
 }
 function openForm(event=null){
  editing=event?.id||'event-'+crypto.randomUUID();original=event;
  text(dialog.querySelector('#preview-event-form-title'),event?words('Ausstellung bearbeiten','Edit exhibition'):words('Neue Ausstellung','New exhibition'));
  title.value=event?.title||'';venue.value=event?.venue||'';start.value=event?.startDate||'';end.value=event?.endDate||'';
  form.hidden=false;newButton.hidden=true;error.textContent='';submit.disabled=false;title.focus({preventScroll:true});
 }
 function closeForm(){form.hidden=true;newButton.hidden=false;editing=null;original=null;error.textContent=''}
 async function save(event){
  event.preventDefault();if(busy)return;busy=true;submit.disabled=true;error.textContent='';
  const value={title:title.value.trim(),venue:venue.value.trim(),startDate:start.value,endDate:end.value,visible:original?.visible??true,cancelled:original?.cancelled??false,...(original?.source?{source:original.source}:{})};
  try{
   const base=await baseData(),expected=original?{title:original.title,venue:original.venue,startDate:original.startDate,endDate:original.endDate,visible:original.visible,cancelled:original.cancelled,_revision:original._revision||0}:undefined;
   await mutate(state=>change(state,base.works,base.rooms,{type:'saveEvent',id:editing,event:value,expectedEvent:expected,preserveStatus:Boolean(original)}));
   closeForm();await render();onUpdated()
  }catch(e){error.textContent=e.message||words('Termin konnte nicht gespeichert werden.','Could not save exhibition.')}
  finally{busy=false;submit.disabled=false}
 }
 trigger.addEventListener('click',async()=>{if(!dialog.open){await render();dialog.showModal();onOpen()}});
 close.addEventListener('click',()=>dialog.close());newButton.addEventListener('click',()=>openForm());form.addEventListener('submit',save);formCancel.addEventListener('click',closeForm);
 dialog.addEventListener('close',()=>{closeForm();onClose()});
 document.addEventListener('besuden:edit-mode',e=>{if(!e.detail?.editing&&dialog.open)dialog.close()});
 return {refresh:render};
}
