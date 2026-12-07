import {baseData,readState,mutate,projectImage} from '/studio/data.mjs';
import {categoryRegistry,change} from '/studio/catalog-core.mjs';
import {MAX_UPLOAD_BYTES,validateImageBounds,imageMime,previewWork} from '/studio/inline-work-core.mjs';
import {timing} from '/studio/design-motion.mjs';

export function mountWorkIntake({dialog,trigger,onOpen,onClose,onAdded,onView}){
 const $=s=>dialog.querySelector(s),form=$('#intake-form'),file=$('#intake-file'),image=$('#intake-image'),fields=$('#intake-fields'),error=$('#intake-error'),pending=$('#intake-pending'),save=$('#intake-save'),success=$('#intake-success'),closeButton=$('#intake-close');
 let selection=null,objectUrl=null,version=0,busy=false,decoding=false,closing=false,saved=null,nextView=null;
 const allowed=()=>document.documentElement.dataset.editMode==='true'&&document.documentElement.dataset.accessPreview==='true';
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function sync(){trigger.hidden=!allowed();save.disabled=!allowed()||!selection||busy||decoding;closeButton.disabled=busy;file.disabled=busy}
 function release(){if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=null;image.removeAttribute('src')}
 function reset(){version++;busy=decoding=closing=false;delete dialog.dataset.closing;form.inert=false;selection=saved=nextView=null;release();form.reset();form.hidden=false;success.hidden=true;fields.hidden=true;image.hidden=true;$('#intake-picture-copy').hidden=false;error.textContent=pending.textContent='';sync()}
 async function open(){
  if(!allowed()||dialog.open||document.querySelector('dialog[open]'))return;
  reset();dialog.showModal();onOpen?.();closeButton.focus({preventScroll:true});
  try{const token=version,state=await readState();if(token!==version||!dialog.open)return;
   const select=form.elements.namedItem('category');select.replaceChildren(new Option('Bitte auswählen',''));
   for(const [id,label] of Object.entries(categoryRegistry(state)))select.add(new Option(label,id));
  }catch(e){error.textContent=e.message}
 }
 function close({force=false,view=null}={}){
  if(!dialog.open||closing||busy&&!force)return;
  closing=true;version++;nextView=view;form.inert=true;dialog.dataset.closing='true';
  if(reduced()||!dialog.animate){dialog.close();return}
  const style=getComputedStyle(dialog),from={opacity:style.opacity,transform:style.transform};
  dialog.getAnimations?.().forEach(a=>a.cancel());
  const a=dialog.animate([from,{opacity:0,transform:'translateY(8px) scale(.985)'}],{duration:timing.dialogClose,easing:timing.ease,fill:'both'});
  a.finished.catch(()=>{}).then(()=>{if(dialog.open)dialog.close();a.cancel()});
 }
 dialog.addEventListener('close',()=>{const view=nextView;reset();onClose?.();if(view)onView?.(view)});
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});closeButton.addEventListener('click',()=>close());
 $('#intake-done').addEventListener('click',()=>close());
 $('#intake-view').addEventListener('click',()=>{if(saved)close({view:saved})});
 trigger.addEventListener('click',open);
 document.addEventListener('besuden:edit-mode',()=>{sync();if(!allowed()&&dialog.open)close({force:true})});
 file.addEventListener('change',async()=>{
  if(!allowed()||busy)return;const f=file.files?.[0],token=++version;release();selection=null;fields.hidden=true;image.hidden=true;$('#intake-picture-copy').hidden=false;error.textContent='';decoding=Boolean(f);pending.textContent=f?'Bild wird geprüft …':'';sync();if(!f)return;
  let candidate=null;
  try{
   if(!f.size||f.size>MAX_UPLOAD_BYTES)throw Error('Bitte ein Bild bis 15 MB wählen.');
   const mime=imageMime(await f.slice(0,12).arrayBuffer());if(!mime||f.type&&f.type!==mime)throw Error('Bitte ein gültiges JPG-, PNG- oder WebP-Bild wählen.');
   if(token!==version||!allowed())return;const blob=new Blob([f],{type:mime});candidate=URL.createObjectURL(blob);
   const decoded=new Image();decoded.src=candidate;await decoded.decode();validateImageBounds(decoded.naturalWidth,decoded.naturalHeight);
   if(token!==version||!allowed()||!dialog.open)return;
   objectUrl=candidate;candidate=null;selection={imageBlob:blob,width:decoded.naturalWidth,height:decoded.naturalHeight};image.src=objectUrl;image.hidden=false;$('#intake-picture-copy').hidden=true;fields.hidden=false;
   if(!reduced())fields.animate?.([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing:timing.ease});
   if(matchMedia('(pointer:fine)').matches)form.elements.namedItem('title_de').focus({preventScroll:true});
  }catch(e){if(token===version){error.textContent=e.message||'Bild konnte nicht gelesen werden.';file.value=''}}
  finally{if(candidate)URL.revokeObjectURL(candidate);if(token===version){decoding=false;pending.textContent='';sync()}}
 });
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!allowed()||!selection||busy||decoding)return;
  const token=version;busy=true;sync();error.textContent='';pending.textContent='Werk wird gespeichert …';
  try{const values=Object.fromEntries(new FormData(form)),id='local-'+crypto.randomUUID(),work=previewWork({id,...selection,category:values.category,fields:values}),base=await baseData();
   if(token!==version||!allowed())return;
   const state=await mutate(current=>{if(!allowed()||version!==token)throw Error('Bearbeitung beendet.');return change(current,base.works,base.rooms,{type:'createPreviewWork',id,data:work})});
   const published=projectImage(state.items[id].published);onAdded?.(published);
   if(token!==version||!dialog.open)return;saved=published;form.hidden=true;success.hidden=false;$('#intake-view').focus({preventScroll:true});
   if(!reduced())success.animate?.([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:timing.sheetContent,easing:timing.ease});
  }catch(e){if(token===version)error.textContent=e.message||'Speichern fehlgeschlagen.'}
  finally{if(token===version){busy=false;pending.textContent='';sync()}}
 });
 sync();return {open};
}
