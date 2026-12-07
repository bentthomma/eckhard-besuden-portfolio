import {ARCHIVE_EVENT,CALENDAR_SOURCE,validEvent,eventGroups,berlinToday,selectEvent,eventDateParts} from './editorial-data.mjs';
export {eventGroups};
let snapshot=null,failed=false,pending=null,started=false;
const words=(lang,de,en)=>lang==='en'?en:de;
function n(tag,text,cls){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el;}
function link(text,url){const a=n('a',text,'board-link');a.href=url;if(url.startsWith('https:')){a.target='_blank';a.rel='noopener noreferrer';}return a;}
function badge(status,lang){return status==='current'?words(lang,'Laufende Ausstellung','Current exhibition'):status==='future'?words(lang,'Kommende Ausstellung','Upcoming exhibition'):words(lang,'Rückblick','Past exhibition');}
function dateLabel(e,lang){const f=s=>new Intl.DateTimeFormat(lang==='en'?'en-GB':'de-DE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));return f(e.startDate)+(e.startDate===e.endDate?'':' – '+f(e.endDate));}
function chosen(){if(snapshot)return selectEvent(snapshot,berlinToday());return {event:ARCHIVE_EVENT,status:'past'};}
export function updateWorldCalendar(el,lang='de'){
 const {event,status}=chosen(),fragment=document.createDocumentFragment();
 const head=n('p',event?badge(status,lang):words(lang,'Ausstellungen','Exhibitions'),'board-kicker');fragment.append(head);
 if(event){const dates=eventDateParts(event,lang),d=n('div',null,'board-date');if(dates.extended)d.dataset.extended='true';d.append(n('span',dates.days,'board-days'),n('span',dates.period,'board-period'));fragment.append(d,n('h2',event.venue,'board-venue'),n('p',event.title,'board-event-title'));}
 else fragment.append(n('h2',words(lang,'Ausstellungen','Exhibitions'),'board-venue'),n('p',words(lang,'Keine bestätigten Termine.','No confirmed dates.'),'board-event-title'));
 fragment.append(link(words(lang,'Alle Termine ↗','All dates ↗'),'#termine'));
 el.replaceChildren(fragment);el.dataset.calendarState=snapshot?'live':failed?'archive':'loading';
}
function row(e,lang){const el=n('article',null,'public-event-row');el.append(n('p',dateLabel(e,lang),'public-event-date'),n('h3',e.venue),n('p',e.title));if(e.cancelled)el.append(n('p',words(lang,'Abgesagt','Cancelled'),'public-event-cancelled'));return el;}
function render(){
 const lang=document.documentElement.lang==='en'?'en':'de',target=document.getElementById('public-exhibitions');
 if(target){const f=document.createDocumentFragment();
  if(!snapshot){f.append(n('p',words(lang,failed?'Live-Termine derzeit nicht verfügbar. Letzter dokumentierter Termin:':'Termine werden geladen. Letzter dokumentierter Termin:',failed?'Live calendar temporarily unavailable. Last documented event:':'Loading dates. Last documented event:'),'calendar-note'),row(ARCHIVE_EVENT,lang));}
  else{const g=eventGroups(snapshot,berlinToday()),open=new Set([...target.querySelectorAll('details[open]')].map(x=>x.dataset.group));for(const [key,label] of [['current',words(lang,'Aktuell','Current')],['future',words(lang,'Demnächst','Upcoming')]])if(g[key].length)f.append(n('h3',label,'public-event-group'),...g[key].map(e=>row(e,lang)));if(!g.current.length&&!g.future.length)f.append(n('p',words(lang,'Keine bevorstehende Ausstellung im Kalender.','No upcoming exhibition in the calendar.'),'calendar-note'));for(const [key,label] of [['past',words(lang,'Vergangene Ausstellungen','Past exhibitions')],['cancelled',words(lang,'Abgesagte Termine','Cancelled exhibitions')]])if(g[key].length){const d=n('details',null,'public-event-archive');d.dataset.group=key;d.open=open.has(key);d.append(n('summary',label),...g[key].map(e=>row(e,lang)));f.append(d);}}
  target.replaceChildren(f);
 }
 for(const el of document.querySelectorAll('[data-world-events]'))updateWorldCalendar(el,lang);
}
export function refreshPublicEvents(){
 if(pending)return pending;
 pending=(async()=>{try{const r=await fetch('/api/studio-access?op=events',{credentials:'omit',cache:'no-store'});if(!r.ok)throw Error('unavailable');const data=await r.json();if(!Array.isArray(data.events)||!data.events.every(validEvent))throw Error('invalid');const changed=JSON.stringify(snapshot)!==JSON.stringify(data.events)||failed;snapshot=data.events;failed=false;if(changed)render();}
 catch{if(!failed||snapshot!==null){snapshot=null;failed=true;render();}}finally{pending=null;}})();return pending;
}
export function startPublicEvents(){if(started)return;started=true;new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});window.addEventListener('pageshow',refreshPublicEvents);window.addEventListener('focus',refreshPublicEvents);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPublicEvents();});refreshPublicEvents();}
