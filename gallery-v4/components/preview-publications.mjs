import {baseData,readState,mutate,imageUrl} from '/studio/data.mjs';
import {catalog,entry,idOf,change,placementIds,captionFor} from '/studio/catalog-core.mjs';

export function mountPreviewPublications({dialog,trigger,workTrigger=null,getCurrentWork=()=>null,onOpen=()=>{},onClose=()=>{},onUpdated=()=>{},getLanguage=()=>document.documentElement.lang}){
 const list=dialog.querySelector('#preview-publication-list'),picker=dialog.querySelector('#preview-publication-picker'),editor=dialog.querySelector('#preview-publication-editor'),reviewPanel=dialog.querySelector('#preview-publication-review-panel');
 const image=dialog.querySelector('#preview-publication-image'),title=dialog.querySelector('#preview-publication-work-title'),meta=dialog.querySelector('#preview-publication-work-meta'),status=dialog.querySelector('#preview-publication-work-status');
 const web=dialog.querySelector('#preview-publication-web'),ig=dialog.querySelector('#preview-publication-ig'),caption=dialog.querySelector('#preview-publication-caption'),count=dialog.querySelector('#preview-publication-caption-count'),repostLine=dialog.querySelector('#preview-publication-repost-line'),repost=dialog.querySelector('#preview-publication-repost');
 const error=dialog.querySelector('#preview-publication-error'),reviewError=dialog.querySelector('#preview-publication-review-error'),summary=dialog.querySelector('#preview-publication-review-summary'),reviewCaption=dialog.querySelector('#preview-publication-review-caption'),stateText=dialog.querySelector('#preview-publication-status');
 const busyLabel=dialog.querySelector('#preview-publication-confirm');
 let selectedId=null,selectedRecord=null,selectedWork=null,busy=false,confirmed=null;
 const lang=()=>getLanguage()==='en'?'en':'de';
 const words=(de,en)=>lang()==='en'?en:de;
 const set=(node,value)=>{node.textContent=value??''};
 function stage(value){picker.hidden=value!=='list';editor.hidden=value!=='edit';reviewPanel.hidden=value!=='review'}
 function updateCaption(){set(count,caption.value.length+' / 2200');count.classList.toggle('error',caption.value.length>2200)}
 function resetReview(){confirmed=null;reviewError.textContent='';stage('edit')}
 async function renderList(){
  const [state,base]=await Promise.all([readState(),baseData()]);
  const rows=catalog(state,base.works);list.replaceChildren();
  for(const record of rows){
   const w=record.draft||record.published;if(!w)continue;
   const row=document.createElement('article');row.className='preview-publication-row';
   const copy=document.createElement('div'),heading=document.createElement('strong'),details=document.createElement('small'),flags=document.createElement('small');
   set(heading,w.title_de||w.file||words('Ohne Titel','Untitled'));
   set(details,[w.year,w.category_de||w.category].filter(Boolean).join(' · '));
   const tags=[record.draft?words('Entwurf','Draft'):words('Website','Website'),record.hidden?words('Ausgeblendet','Hidden'):'',record.ig?.state==='simulated'?'Instagram · '+words('simuliert','simulated'):''].filter(Boolean);
   set(flags,tags.join(' · '));copy.append(heading,details,flags);
   const action=document.createElement('button');action.type='button';action.textContent=words('Verwalten','Manage');
   action.addEventListener('click',()=>openWork(record.id));
   row.append(copy,action);list.append(row);
  }
  if(!rows.length){const empty=document.createElement('p');set(empty,words('Noch keine Werke im Katalog.','No artworks in the catalogue yet.'));list.append(empty)}
 }
 async function openWork(id){
  const [state,base]=await Promise.all([readState(),baseData()]);
  const record=entry(state,base.works,id);if(!record)throw Error(words('Werk nicht gefunden.','Artwork not found.'));
  selectedId=id;selectedRecord=record;selectedWork=record.draft||record.published;
  if(!selectedWork)throw Error(words('Kein veröffentlichbarer Entwurf vorhanden.','No publishable artwork version.'));
  image.src=imageUrl(selectedWork);image.alt=selectedWork.title_de||'';
  set(title,selectedWork.title_de||selectedWork.file||words('Ohne Titel','Untitled'));
  set(meta,[selectedWork.year,selectedWork.category_de||selectedWork.category,selectedWork.technique_de,selectedWork.dimensions].filter(Boolean).join(' · '));
  const flags=[record.draft?words('Entwurf vorhanden','Draft available'):words('Website-Fassung vorhanden','Website version exists'),record.hidden?words('Derzeit ausgeblendet','Currently hidden'):'',record.ig?.state==='simulated'?words('Instagram wurde bereits simuliert','Instagram was already simulated'):''].filter(Boolean);
  set(status,flags.join(' · '));
  web.checked=true;ig.checked=false;caption.value=record.ig?.caption||selectedWork._igCaption||captionFor(selectedWork);
  repost.checked=false;repostLine.hidden=true;error.textContent='';updateCaption();resetReview();stage('edit');
 }
 function prepareReview(){
  error.textContent='';reviewError.textContent='';
  if(!web.checked&&!ig.checked){error.textContent=words('Bitte mindestens einen Kanal auswählen.','Choose at least one channel.');return}
  if(ig.checked&&caption.value.length>2200){error.textContent=words('Der Bildtext darf maximal 2200 Zeichen enthalten.','Caption must be 2200 characters or fewer.');return}
  if(ig.checked&&selectedRecord?.ig?.state==='simulated'&&!repost.checked){error.textContent=words('Eine erneute Instagram-Simulation muss ausdrücklich bestätigt werden.','Confirm the repeated Instagram simulation.');return}
  const choices=[web.checked?words('Website-Vorschau aktualisieren','Update website preview'):'',ig.checked?words('Instagram-Beitrag simulieren','Simulate Instagram post'):''].filter(Boolean);
  set(summary,choices.join(' + ')+' · '+(selectedWork.title_de||selectedWork.file));
  set(reviewCaption,ig.checked?caption.value:words('Kein Instagram-Bildtext ausgewählt.','No Instagram caption selected.'));
  confirmed={web:web.checked,ig:ig.checked,caption:caption.value,repost:repost.checked,updated:selectedRecord.updated||0};
  stage('review');
 }
 async function commit(){
  if(busy||!confirmed||!selectedId)return;busy=true;busyLabel.disabled=true;reviewError.textContent='';
  try{
   const [state,base]=await Promise.all([readState(),baseData()]);
   const live=entry(state,base.works,selectedId);
   if(!live||((live.updated||0)!==confirmed.updated))throw Error(words('Der Werkstand wurde inzwischen geändert. Bitte erneut prüfen.','Artwork changed meanwhile. Review it again.'));
   const slotValue=placementIds(state,base.rooms).flat().indexOf(selectedId),slot=slotValue>=0?slotValue:null;
   const action={type:'publish',id:selectedId,website:confirmed.web,instagram:confirmed.ig,slot,caption:confirmed.caption,repost:confirmed.repost,now:Math.max(Date.now(),(live.updated||0)+1)};
   await mutate(latest=>{
    const current=entry(latest,base.works,selectedId);
    if(!current||((current.updated||0)!==confirmed.updated))throw Error(words('Der Werkstand wurde inzwischen geändert. Bitte erneut prüfen.','Artwork changed meanwhile. Review it again.'));
    return change(latest,base.works,base.rooms,action);
   });
   const completed={web:confirmed.web,ig:confirmed.ig};
   confirmed=null;
   let projectionWarning='';
   try{await onUpdated({id:selectedId,...completed})}catch(projectionError){console.warn('Local publication saved; gallery projection refresh failed',projectionError);projectionWarning=words(' Die Freigabe ist gespeichert; bitte die Galerie neu laden.',' The release is saved; reload the gallery to refresh the view.')}
   await renderList();await openWork(selectedId);
   const receipt=completed.ig?words('Instagram-Beitrag lokal simuliert. Es wurde nichts hochgeladen.','Instagram post simulated locally. Nothing was uploaded.'):words('Website-Vorschau lokal aktualisiert.','Website preview updated locally.');
   set(stateText,receipt+projectionWarning);stage('edit');
  }catch(e){reviewError.textContent=e.message||words('Freigabe fehlgeschlagen.','Release failed.')}
  finally{busy=false;busyLabel.disabled=false}
 }
 async function open(id=null){
  if(busy)return;
  try{await renderList();dialog.showModal();onOpen();set(stateText,'');
   if(id)await openWork(id);else{selectedId=null;selectedRecord=null;selectedWork=null;stage('list')}
  }catch(e){set(stateText,e.message||words('Veröffentlichungen konnten nicht geladen werden.','Could not load publishing manager.'))}
 }
 trigger?.addEventListener('click',()=>open());
 workTrigger?.addEventListener('click',()=>{const w=getCurrentWork();if(w)open(idOf(w))});
 dialog.querySelector('#preview-publications-close').addEventListener('click',()=>dialog.close());
 dialog.querySelector('#preview-publication-back').addEventListener('click',()=>{renderList().then(()=>stage('list')).catch(e=>{error.textContent=e.message})});
 dialog.querySelector('#preview-publication-review-back').addEventListener('click',resetReview);
 dialog.querySelector('#preview-publication-review').addEventListener('click',prepareReview);
 dialog.querySelector('#preview-publication-confirm').addEventListener('click',commit);
 caption.addEventListener('input',updateCaption);
 ig.addEventListener('change',()=>{repostLine.hidden=!(ig.checked&&selectedRecord?.ig?.state==='simulated');repost.checked=false;});
 dialog.addEventListener('close',()=>{confirmed=null;onClose()});
 document.addEventListener('besuden:edit-mode',e=>{if(!e.detail?.editing&&dialog.open)dialog.close()});
 return {open,openFor:work=>open(work?idOf(work):null),refresh:renderList};
}
