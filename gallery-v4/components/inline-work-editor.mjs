import {inlineMetadata,inlineFields,imageMime,MAX_UPLOAD_BYTES,validateImageBounds} from '/studio/inline-work-core.mjs';
import {baseData,readState,mutate,replaceImageUrl} from '/studio/data.mjs';
import {change,idOf,entry} from '/studio/catalog-core.mjs';

export function mountInlineEditor({root,getLanguage,onSaved,onHidden,onImageReplaced}){
 const form=root.querySelector('form'),open=root.querySelector('#inline-edit-open'),cancel=root.querySelector('#inline-edit-cancel'),status=root.querySelector('#inline-edit-status'),error=root.querySelector('#inline-edit-error'),save=root.querySelector('#inline-edit-save');
 const replace=root.querySelector('#inline-replace-image'),file=root.querySelector('#inline-image-file'),hide=root.querySelector('#inline-hide-work'),historyButton=root.querySelector('#inline-history-open'),historyPanel=root.querySelector('#inline-work-history'),historyList=root.querySelector('#inline-work-history-list');
 let work=null,editingWork=null,version=0,busy=false;
 const allowed=()=>document.documentElement.dataset.editMode==='true'&&document.documentElement.dataset.accessPreview==='true';
 function reset(){version++;editingWork=null;form.hidden=true;open.hidden=false;error.textContent='';status.textContent='';root.hidden=!allowed()||!work;replace.hidden=hide.hidden=historyButton.hidden=!allowed()||!work;historyPanel.hidden=true;historyButton.setAttribute('aria-expanded','false')}
 function setWork(next){if(work!==next){work=next;reset()}else root.hidden=!allowed()||!work}
 function setMode(){reset()}
 historyButton.addEventListener('click',async()=>{if(!allowed()||!work||busy)return;if(!historyPanel.hidden){historyPanel.hidden=true;historyButton.setAttribute('aria-expanded','false');return}historyButton.disabled=true;historyList.replaceChildren();try{const state=await readState(),id=idOf(work),events=(state.history||[]).filter(item=>item.id===id);if(!events.length){const empty=document.createElement('li');empty.textContent=getLanguage()==='en'?'No local history yet.':'Noch keine lokalen Änderungen.';historyList.append(empty)}for(const item of events){const li=document.createElement('li'),heading=document.createElement('strong'),detail=document.createElement('span'),time=document.createElement('time');heading.textContent=item.label||'Änderung';detail.textContent=item.detail||'';time.textContent=item.at?new Date(item.at).toLocaleString(getLanguage()==='en'?'en-GB':'de-CH'):'';li.append(heading,detail,time);historyList.append(li)}historyPanel.hidden=false;historyButton.setAttribute('aria-expanded','true')}catch(e){error.textContent=e.message||'Verlauf konnte nicht geladen werden.'}finally{historyButton.disabled=false}});
 document.addEventListener('besuden:edit-mode',setMode);
 open.addEventListener('click',async()=>{
  if(!allowed()||!work||busy)return;const token=++version,current=work;open.disabled=true;error.textContent='';status.textContent='';
  try{const [state,base]=await Promise.all([readState(),baseData()]);if(token!==version||!allowed()||current!==work)return;
   const record=entry(state,base.works,idOf(current));if(!record?.published)throw Error('Werk nicht verfügbar.');
   editingWork={work:current,updated:record.updated};for(const k of inlineFields){const v=k==='title_de'?(record.published.title_de||record.published.title_en||record.published.file||''):record.published[k];form.elements.namedItem(k).value=v??''}
   form.hidden=false;open.hidden=true;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)form.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.22,.78,.25,1)'});
   form.elements.namedItem('title_de').focus({preventScroll:true})
  }catch(e){if(token===version)status.textContent=e.message}finally{open.disabled=false}
 });
 cancel.addEventListener('click',()=>{if(busy)return;reset();open.focus({preventScroll:true})});
 replace.addEventListener('click',()=>{if(allowed()&&!busy)file.click()});
 file.addEventListener('change',async()=>{
  if(!allowed()||!work||busy)return;const selected=file.files?.[0];file.value='';if(!selected)return;
  const current=work,token=version;busy=true;replace.disabled=hide.disabled=true;error.textContent='';status.textContent='Bild wird geprüft …';
  let objectUrl=null;
  try{
   if(!selected.size||selected.size>MAX_UPLOAD_BYTES)throw Error('Bitte ein Bild bis 15 MB wählen.');
   const bytes=await selected.slice(0,12).arrayBuffer(),mime=imageMime(new Uint8Array(bytes));
   if(!mime||selected.type&&selected.type!==mime)throw Error('Bitte ein gültiges JPG-, PNG- oder WebP-Bild wählen.');
   const blob=new Blob([selected],{type:mime});objectUrl=URL.createObjectURL(blob);
   const image=new Image();image.src=objectUrl;await image.decode();validateImageBounds(image.naturalWidth,image.naturalHeight);
   const [state,base]=await Promise.all([readState(),baseData()]);if(token!==version||!allowed()||current!==work)return;
   const record=entry(state,base.works,idOf(current));if(!record?.published)throw Error('Werk nicht verfügbar.');
   await mutate(state=>{if(!allowed()||token!==version)throw Error('Bearbeitung beendet.');return change(state,base.works,base.rooms,{type:'replacePreviewImage',id:idOf(current),imageBlob:blob,width:image.naturalWidth,height:image.naturalHeight,expectedUpdated:record.updated})});
   const replacement={imageBlob:blob,imageKey:idOf(current),width:image.naturalWidth,height:image.naturalHeight,variants:[],_studioUrl:replaceImageUrl({imageBlob:blob,imageKey:idOf(current)})};
   onImageReplaced?.(current,replacement);status.textContent=getLanguage()==='en'?'Image replaced locally.':'Bild lokal ersetzt.';
  }catch(e){if(token===version)error.textContent=e.message||'Bild konnte nicht ersetzt werden.'}
  finally{if(objectUrl)URL.revokeObjectURL(objectUrl);busy=false;replace.disabled=hide.disabled=false}
 });
 hide.addEventListener('click',async()=>{
  if(!allowed()||!work||busy)return;const current=work;busy=true;replace.disabled=hide.disabled=true;error.textContent='';status.textContent='';
  try{const [state,base]=await Promise.all([readState(),baseData()]);const record=entry(state,base.works,idOf(current));if(!record?.published)throw Error('Werk nicht verfügbar.');
   await mutate(s=>change(s,base.works,base.rooms,{type:'hide',id:idOf(current)}));onHidden?.(current);
  }catch(e){error.textContent=e.message||'Werk konnte nicht ausgeblendet werden.'}
  finally{busy=false;replace.disabled=hide.disabled=false}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!allowed()||!editingWork||busy)return;
  const current=editingWork,token=version;busy=true;save.disabled=cancel.disabled=true;error.textContent='';
  try{const patch=inlineMetadata(Object.fromEntries(new FormData(form))),base=await baseData();
   if(token!==version||!allowed())return;
   await mutate(state=>{if(!allowed()||token!==version)throw Error('Bearbeitung beendet.');return change(state,base.works,base.rooms,{type:'editPublishedMetadata',id:idOf(current.work),data:patch,expectedUpdated:current.updated})});
   onSaved(current.work,patch);if(token===version){reset();status.textContent=getLanguage()==='en'?'Saved locally.':'Lokal gespeichert.';open.focus({preventScroll:true})}
  }catch(e){if(token===version)error.textContent=e.message}finally{busy=false;save.disabled=cancel.disabled=false}
 });
 syncControls();
 function syncControls(){replace.hidden=hide.hidden=historyButton.hidden=!allowed()||!work}
 reset();return {setWork,reset};
}
