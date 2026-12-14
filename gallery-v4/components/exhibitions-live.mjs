// One same-origin public projection feeds the gallery and its calendar.
let snapshot=null,failed=false,pending=null,previewMode=false,previewStore=null;
const words=(lang,de,en)=>lang==='en'?en:de;
const valid=e=>e&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.venue==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.startDate)&&/^\d{4}-\d{2}-\d{2}$/.test(e.endDate)&&e.startDate<=e.endDate&&Number.isFinite(Date.parse(e.startDate))&&Number.isFinite(Date.parse(e.endDate));
export function eventGroups(events,today){
 const sorted=[...events].sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.id.localeCompare(b.id));
 return {current:sorted.filter(e=>!e.cancelled&&e.startDate<=today&&e.endDate>=today),future:sorted.filter(e=>!e.cancelled&&e.startDate>today),past:sorted.filter(e=>!e.cancelled&&e.endDate<today).reverse(),cancelled:sorted.filter(e=>e.cancelled).reverse()}
}
function today(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
function date(s,lang){return new Intl.DateTimeFormat(lang==='en'?'en-GB':'de-DE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'))}
function range(e,lang){return date(e.startDate,lang)+(e.startDate===e.endDate?'':' – '+date(e.endDate,lang))}
function n(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el}
function empty(lang){return failed?words(lang,'Termine derzeit nicht verfügbar.','Dates temporarily unavailable.'):words(lang,'Termine werden geladen …','Loading dates …')}
export function updateWorldCalendar(el,lang='de'){
 if(!snapshot){el.textContent=empty(lang);return}
 const groups=eventGroups(snapshot,today()),active=[...groups.current,...groups.future];
 const next=active[0]||groups.past[0],frag=document.createDocumentFragment();
 if(!active.length)frag.append(n('p',words(lang,'Keine bevorstehende Ausstellung.','No upcoming exhibitions.'),'world-event-empty'));
 if(next){
  const status=groups.current.includes(next)?words(lang,'Aktuell','Current'):groups.future.includes(next)?words(lang,'Demnächst','Upcoming'):words(lang,'Zuletzt','Most recent');
  const feature=n('article',null,'world-event-feature');
  feature.append(n('p',status,'world-event-status'),n('p',range(next,lang),'world-event-date'),n('h3',next.title,'world-event-title'),n('p',next.venue,'world-event-venue'));
  feature.dataset.eventId=next.id;frag.append(feature);
 }
 const a=n('a',words(lang,'Alle Termine ↗','All dates ↗'),'world-event-all');a.href='#termine';frag.append(a);
 el.replaceChildren(frag)
}
function row(e,lang){
 const a=n('article',null,'public-event-row');
 a.append(n('p',range(e,lang),'public-event-date'),n('h3',e.title),n('p',e.venue));
 if(e.cancelled)a.append(n('p',words(lang,'Abgesagt','Cancelled'),'public-event-cancelled'));
 return a
}
function render(){
 const lang=document.documentElement.lang==='en'?'en':'de',target=document.getElementById('public-exhibitions');
 if(target){
  if(!snapshot)target.textContent=empty(lang);
  else{
   const groups=eventGroups(snapshot,today()),frag=document.createDocumentFragment(),open=new Set([...target.querySelectorAll('details[open]')].map(x=>x.dataset.group));
   for(const [key,title] of [['current',words(lang,'Aktuell','Current')],['future',words(lang,'Demnächst','Upcoming')]])if(groups[key].length)frag.append(n('h3',title,'public-event-group'),...groups[key].map(e=>row(e,lang)));
   if(!groups.current.length&&!groups.future.length)frag.append(n('p',words(lang,'Keine bevorstehende Ausstellung.','No upcoming exhibitions.')));
   for(const [key,title] of [['past',words(lang,'Vergangene Ausstellungen','Past exhibitions')],['cancelled',words(lang,'Abgesagte Termine','Cancelled exhibitions')]])if(groups[key].length){const d=n('details',null,'public-event-archive');d.dataset.group=key;d.open=open.has(key);d.append(n('summary',title),...groups[key].map(e=>row(e,lang)));frag.append(d)}
   target.replaceChildren(frag)
  }
 }
 for(const node of document.querySelectorAll('[data-world-events]'))updateWorldCalendar(node,lang)
}
export async function refreshPublicEvents(){
 if(pending)return pending;
 pending=(async()=>{try{
  let events;
  if(previewMode){const store=previewStore||await import('/studio/data.mjs');previewStore=store;events=await store.publicEvents()}
  else{const r=await fetch('/api/studio-access?op=events',{credentials:'omit',cache:'no-store'});if(!r.ok)throw Error('unavailable');const data=await r.json();events=data.events}
  if(!Array.isArray(events)||!events.every(valid))throw Error('invalid');
  const changed=JSON.stringify(snapshot)!==JSON.stringify(events)||failed;snapshot=events;failed=false;if(changed)render()
 }catch{if(!snapshot&&!failed){failed=true;render()}}finally{pending=null}})();return pending
}
export function startPublicEvents({preview=false}={}){
 previewMode=Boolean(preview);
 new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 window.addEventListener('pageshow',refreshPublicEvents);window.addEventListener('focus',refreshPublicEvents);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublicEvents()});
 if(previewMode){import('/studio/data.mjs').then(store=>{previewStore=store;store.onChange(refreshPublicEvents);return refreshPublicEvents()}).catch(()=>refreshPublicEvents())}
 else refreshPublicEvents()
}
