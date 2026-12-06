import {timing} from './design-motion.mjs';
// FullCalendar Standard 6.1.22, locally vendored during build.
let instance=null,loading=null,latest=null,lastEvents='',currentView='',resizeBound=false,eventSource=null,lastMonth='',calendarReveal=null;
const small=matchMedia('(max-width:600px)');
function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('Kalender konnte nicht geladen werden.'))};document.head.append(s)})}
async function library(){if(!loading)loading=(async()=>{if(!globalThis.FullCalendar?.Calendar)await loadScript('/studio/vendor/fullcalendar.js');await loadScript('/studio/vendor/fullcalendar-de.js');return globalThis.FullCalendar})().catch(e=>{loading=null;throw e});return loading}
function view(){return small.matches?'listMonth':'dayGridMonth'}
function years(events,year){const out=new Set([year,new Date().getFullYear()]);for(const e of events){out.add(Number(e.start.slice(0,4)));out.add(Number(e.end.slice(0,4)))}const min=Math.min(...out),max=Math.max(...out);return Array.from({length:Math.min(250,max-min+1)},(_,i)=>min+i).reverse()}
function labels(info){
 const key=info.view.currentStart.toISOString().slice(0,7);if(key!==lastMonth){lastMonth=key;const body=latest?.host?.querySelector('.fc-view-harness');calendarReveal?.cancel();if(body?.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)calendarReveal=body.animate([{opacity:.55,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:timing.confirm,easing:timing.ease})}
 if(!latest)return;const d=instance?.getDate()||info.view.currentStart;
 latest.opts.month.textContent=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(d);
 const y=d.getFullYear(),select=latest.opts.year,vals=years(latest.events,y);
 if(select.dataset.years!==vals.join(',')){select.replaceChildren(...vals.map(v=>new Option(String(v),String(v))));select.dataset.years=vals.join(',')}
 select.value=String(y)
}
function apply(){
 if(!instance||!latest?.opts.active())return;
 const next=view();if(next!==currentView){currentView=next;instance.changeView(next)}
 const signature=JSON.stringify(latest.events);if(signature!==lastEvents){lastEvents=signature;instance.batchRendering(()=>{eventSource?.remove();eventSource=instance.addEventSource(latest.events)})}
 instance.updateSize();labels({view:instance.view})
}
export async function renderCalendar(host,events,opts){
 latest={host,events,opts};
 try{
  const FC=await library();if(!latest?.opts.active())return;
  if(!instance){currentView=view();lastEvents=JSON.stringify(latest.events);
   instance=new FC.Calendar(host,{locale:'de',firstDay:1,initialView:currentView,headerToolbar:false,height:'auto',fixedWeekCount:false,dayMaxEvents:3,navLinks:false,editable:false,selectable:false,displayEventTime:false,dateClick:info=>latest?.opts.onDate(info.dateStr.slice(0,10)),eventClick:info=>latest?.opts.onEvent(info.event.id),datesSet:labels,noEventsText:'Keine Ausstellungen in diesem Monat',eventDidMount:info=>{info.el.tabIndex=0;info.el.setAttribute('aria-label',info.event.title+(info.event.extendedProps.cancelled?' · Abgesagt':''));info.el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();latest?.opts.onEvent(info.event.id)}})}});
   eventSource=instance.addEventSource(latest.events);instance.render();
  }else apply();
  opts.error.hidden=true;if(!resizeBound){resizeBound=true;small.addEventListener('change',apply)}
 }catch(e){if(!opts.active())return;opts.error.hidden=false;opts.error.textContent='Kalender nicht verfügbar. Die gespeicherten Termine bleiben erreichbar.';host.replaceChildren();for(const item of events){const b=document.createElement('button');b.type='button';b.className='calendar-fallback-event';b.textContent=item.start+' · '+item.title+(item.extendedProps.cancelled?' · Abgesagt':'');b.onclick=()=>opts.onEvent(item.id);host.append(b)}}
}
export function calendarCommand(command,value){if(!instance)return;if(command==='year'){const y=Number(value),d=instance.getDate();if(Number.isInteger(y)&&y>=1900&&y<=2199)instance.gotoDate(new Date(y,d.getMonth(),1))}else if(['prev','next','today'].includes(command))instance[command]()}
