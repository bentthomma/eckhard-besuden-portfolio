import {inlineMetadata,inlineFields} from '/studio/inline-work-core.mjs';
import {baseData,readState,mutate} from '/studio/data.mjs';
import {change,idOf,entry} from '/studio/catalog-core.mjs';
export function mountInlineEditor({root,getLanguage,onSaved}){
 const form=root.querySelector('form'),open=root.querySelector('#inline-edit-open'),cancel=root.querySelector('#inline-edit-cancel'),status=root.querySelector('#inline-edit-status'),error=root.querySelector('#inline-edit-error'),save=root.querySelector('#inline-edit-save');
 let work=null,editingWork=null,version=0,busy=false;
 const allowed=()=>document.documentElement.dataset.editMode==='true'&&document.documentElement.dataset.accessPreview==='true';
 function reset(){version++;editingWork=null;form.hidden=true;open.hidden=false;error.textContent='';status.textContent='';root.hidden=!allowed()||!work}
 function setWork(next){if(work!==next){work=next;reset()}else root.hidden=!allowed()||!work}
 function setMode(){reset()}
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
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!allowed()||!editingWork||busy)return;
  const current=editingWork,token=version;busy=true;save.disabled=cancel.disabled=true;error.textContent='';
  try{const patch=inlineMetadata(Object.fromEntries(new FormData(form))),base=await baseData();
   if(token!==version||!allowed())return;
   await mutate(state=>{if(!allowed()||token!==version)throw Error('Bearbeitung beendet.');return change(state,base.works,base.rooms,{type:'editPublishedMetadata',id:idOf(current.work),data:patch,expectedUpdated:current.updated})});
   onSaved(current.work,patch);if(token===version){reset();status.textContent=getLanguage()==='en'?'Saved locally.':'Lokal gespeichert.';open.focus({preventScroll:true})}
  }catch(e){if(token===version)error.textContent=e.message}finally{busy=false;save.disabled=cancel.disabled=false}
 });
 return {setWork,reset};
}
