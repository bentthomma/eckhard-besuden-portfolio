// Local, already archived images. Paintings are illustrative key visuals,
// not documentary photographs of events or actual Instagram posts.
export const BOARD_ASSETS=Object.freeze({"exhibitions":"assets/gallery-bg.webp","partner":"assets/bilder/tiere/2024-gabrielesseehasultramarinazurblau.jpg","about":"assets/bilder/portrait/Eckhard20201210.jpg"});
// Existing gallery-room artwork backdrop; this is a visual composition,
// not documentation of the event venue.
export const ROOM_ART=Object.freeze([
 {path:'assets/bilder/abstrakt/2024-dreidimensionen.jpg',x:52,y:23,width:21,ratio:500/310},
 {path:'assets/bilder/abstrakt/2023-abstraktesblumenbeet.jpg',x:75,y:26,width:13,ratio:500/246}
]);
export const CALENDAR_SOURCE="https://www.eckhard-besuden.de/deutsch/termin.php?lang=deutsch";
export const ARCHIVE_EVENT=Object.freeze({id:'konstanz-2026-11',title:'Einzelausstellung',venue:'Bürgersaal Konstanz',startDate:'2026-11-27',endDate:'2026-11-28',source:CALENDAR_SOURCE});
export function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function validEvent(e){return Boolean(e&&typeof e.id==='string'&&typeof e.title==='string'&&e.title.trim()&&typeof e.venue==='string'&&e.venue.trim()&&validDate(e.startDate)&&validDate(e.endDate)&&e.endDate>=e.startDate&&(e.cancelled===undefined||typeof e.cancelled==='boolean'));}
export function eventGroups(events,today){
 const sorted=events.filter(validEvent).slice().sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.id.localeCompare(b.id));
 return {current:sorted.filter(e=>!e.cancelled&&e.startDate<=today&&e.endDate>=today),future:sorted.filter(e=>!e.cancelled&&e.startDate>today),past:sorted.filter(e=>!e.cancelled&&e.endDate<today).reverse(),cancelled:sorted.filter(e=>e.cancelled).reverse()};
}
export function berlinToday(now=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
export function selectEvent(events,today){const g=eventGroups(events,today);for(const key of ['current','future','past'])if(g[key].length)return {event:g[key][0],status:key};return {event:null,status:'empty'};}
export function eventDateParts(event,lang='de'){
 const a=event.startDate,b=event.endDate,locale=lang==='en'?'en-GB':'de-DE';
 const month=s=>new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 const day=s=>String(Number(s.slice(8,10)));
 if(a.slice(0,7)===b.slice(0,7))return {days:day(a)+(a===b?'':'–'+day(b)),period:month(a)};
 const fmt=s=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
 return {days:day(a)+'–'+day(b),period:fmt(a)+' – '+fmt(b),extended:true};
}
