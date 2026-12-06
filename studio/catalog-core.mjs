// Deterministic, local-only catalog projection. Do not expose as a production API.
export const categories={abstrakt:"Abstrakt",blumen:"Blumen",frauen:"Frauen",seebilder:"Seebilder",sonstige:"Sonstige",tiere:"Tiere",schluesselwerke:"Schlüsselwerke"};
export const idOf=w=>w._studioId||w.path;
export const emptyState=()=>({version:1,revision:0,items:{},placements:null,events:{},history:[]});
export function unionCatalog(works,rooms){
 const map=new Map(works.map(w=>[idOf(w),w]));
 for(const w of rooms.flat())if(w&&!map.has(idOf(w)))map.set(idOf(w),w);
 return [...map.values()];
}
export function entry(state,base,id){
 const r=state.items[id];if(r)return r;
 const w=base.find(w=>idOf(w)===id);return w?{published:w,draft:null,hidden:false,ig:null,updated:0}:null;
}
export function catalog(state,base){
 const ids=new Set([...base.map(idOf),...Object.keys(state.items)]);
 return [...ids].map(id=>({id,...entry(state,base,id)})).filter(x=>x.published||x.draft).sort((a,b)=>b.updated-a.updated);
}
export function publicCatalog(state,base){
 return catalog(state,base).filter(r=>r.published&&!r.hidden).map(r=>{const {_igCaption,_desiredSlot,...publicWork}=r.published;return {...publicWork,_studioId:r.id}});
}
export function placementIds(state,rooms){return state.placements||rooms.map(room=>room.map(w=>w?idOf(w):null))}
export function roomProjection(state,base,rooms){
 const visible=new Map(publicCatalog(state,base).map(w=>[idOf(w),w]));
 const source=new Map(rooms.flat().filter(Boolean).map(w=>[idOf(w),w]));
 return placementIds(state,rooms).map(room=>room.map(id=>{
  const w=visible.get(id);if(!w)return null;
  const original=source.get(id);
  return {...w,variants:w.imageBlob?[]:original?.variants||[]};
 }));
}
export function setPlacement(state,rooms,id,slot){
 if(slot!==null&&(!Number.isInteger(slot)||slot<0||slot>=30))throw Error("Ungültiger Ausstellungsplatz.");
 const placements=placementIds(state,rooms).map(room=>room.map(x=>x===id?null:x));
 if(slot!==null){const i=Math.floor(slot/10),j=slot%10;placements[i][j]=id}
 return placements;
}
export function change(state,base,rooms,action){
 const next={...state,items:{...state.items},events:{...state.events},history:[...state.history],revision:state.revision+1};
 const now=action.now??Date.now(),id=action.id;
 function log(label,detail=""){next.history.unshift({id,label,detail,at:now});next.history=next.history.slice(0,200)}
 if(action.type==="saveEvent"){
  const e=action.event;
  if(!e||!e.title?.trim()||!e.venue?.trim()||!validDate(e.startDate)||!validDate(e.endDate)||e.endDate<e.startDate)throw Error("Bitte Titel, Ort und einen gültigen Zeitraum eingeben.");
  next.events[id]={...e,id};log("Ausstellung gespeichert",e.title);return next;
 }
 if(action.type==="hideEvent"){
  if(!next.events[id])throw Error("Ausstellung nicht gefunden.");
  next.events[id]={...next.events[id],visible:false};log("Ausstellung ausgeblendet",next.events[id].title);return next;
 }
 const old=entry(state,base,id);
 if(action.type==="draft"){
  const d=action.data;
  if(!d||idOf(d)!==id)throw Error("Ungültiges Werk.");
  next.items[id]={...old,published:old?.published||null,draft:{...d},hidden:old?.hidden??false,ig:old?.ig||null,updated:now};return next;
 }
 if(!old)throw Error("Werk nicht gefunden.");
 if(action.type==="publish"){
  const d=old.draft||old.published;
  if(!d||!d.title_de?.trim()||!Object.hasOwn(categories,d.category)||!(d.width>0&&d.height>0)||(!d.path&&!d.imageBlob))throw Error("Bitte Bild, Titel und Kategorie prüfen.");
  if(!action.website&&!action.instagram)throw Error("Bitte einen Veröffentlichungsort auswählen.");
  if(action.instagram&&old.ig?.state==="simulated"&&!action.repost)throw Error("Dieser Testbeitrag wurde bereits erstellt. Erneute Veröffentlichung separat bestätigen.");
  let current={...old,updated:now};
  if(action.website){current={...current,published:{...d},draft:null,hidden:false};next.placements=setPlacement(state,rooms,id,action.slot??null);log("Website-Test veröffentlicht",d.title_de)}
  if(action.instagram){current.ig={state:"simulated",caption:action.caption??"",at:now,title:d.title_de};log("Instagram-Test simuliert",d.title_de)}
  next.items[id]=current;return next;
 }
 if(action.type==="hide"){if(!old.published)throw Error("Dieses Werk ist noch nicht veröffentlicht.");next.items[id]={...old,hidden:true,updated:now};log("Werk ausgeblendet",old.published.title_de);return next}
 if(action.type==="restore"){if(!old.published)throw Error("Keine veröffentlichte Fassung vorhanden.");next.items[id]={...old,hidden:false,updated:now};log("Werk wieder angezeigt",old.published.title_de);return next}
 throw Error("Unbekannte Aktion.");
}
function validDate(x){if(typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x}
export function localToday(zone="Europe/Berlin"){const p=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const v=Object.fromEntries(p.map(x=>[x.type,x.value]));return v.year+"-"+v.month+"-"+v.day}
export function eventStatus(e,today=localToday()){return e.cancelled?"Abgesagt":today<e.startDate?"Demnächst":today>e.endDate?"Vergangen":"Aktuell"}
export const initialEvent={id:"konstanz-2026-11",title:"Einzelausstellung",venue:"Bürgersaal Konstanz",startDate:"2026-11-27",endDate:"2026-11-28",visible:true,cancelled:false,source:"https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch"};
export function eventsFor(state){return Object.values({[initialEvent.id]:initialEvent,...state.events}).sort((a,b)=>b.startDate.localeCompare(a.startDate))}
export function visibleEvents(state){return eventsFor(state).filter(e=>e.visible)}
export function captionFor(w){return [w.title_de,w.year,w.technique_de,w.dimensions,w.description_de].filter(Boolean).join("\n")}
export function dateRange(e){const f=x=>x.split("-").reverse().join(".");return f(e.startDate)+(e.startDate===e.endDate?"":" – "+f(e.endDate))}

// Quick capture only: deliberately neutral defaults, never generated facts.
export function quickWorkDefaults(w){return {...w,title_de:w.title_de?.trim()||"Ohne Titel",category:Object.hasOwn(categories,w.category)?w.category:"sonstige",year:w.year??null}}
export function quickChannelDefaults(record){return {web:true,ig:!record?.published&&!record?.ig}}
export function quickPublicationLabel(web,ig){return web&&ig?"Website & Instagram testen":web?"Auf Website testen":ig?"Instagram-Test erstellen":"Kanäle auswählen"}

// Local preview imports are proposals until explicitly accepted.
const sourceName=s=>String(s||'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('de').replace(/[^a-z0-9]+/g,' ').trim();
export function pendingSourceRows(state){
 const existing=eventsFor(state),dismissed=new Set(state.dismissedSources||[]);
 return (state.sourceScan?.rows||[]).filter(r=>!dismissed.has(r.sourceKey)&&!existing.some(e=>e.sourceKey===r.sourceKey||(r.startDate===e.startDate&&r.endDate===e.endDate&&sourceName(r.venue)===sourceName(e.venue))));
}
export function importableHistory(state,today=localToday()){return pendingSourceRows(state).filter(r=>!r.review&&r.startDate&&r.endDate&&r.endDate<today)}
export function acceptSourceRows(state,base,rooms,keys,{historicalOnly=false,today=localToday()}={}){
 const available=historicalOnly?importableHistory(state,today):pendingSourceRows(state).filter(r=>!r.review&&r.startDate&&r.endDate);
 const allowed=new Set(keys);let next=state;
 for(const r of available){
  if(!allowed.has(r.sourceKey))continue;
  next=change(next,base,rooms,{type:'saveEvent',id:'source-'+r.sourceKey,event:{title:r.title,venue:r.venue,startDate:r.startDate,endDate:r.endDate,visible:true,cancelled:false,source:r.source,sourceKey:r.sourceKey,sourceDescription:r.description}});
 }
 return next;
}
