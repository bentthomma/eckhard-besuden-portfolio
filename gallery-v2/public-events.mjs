// The public site reads only the visible central projection.
let generation=0,events=null,unavailable=false;
const target=document.getElementById('public-exhibitions'),root=document.documentElement,locale=()=>root.lang==='en'?'en-GB':'de-DE';
const t=(de,en)=>root.lang==='en'?en:de;
const today=()=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()),v=Object.fromEntries(p.map(x=>[x.type,x.value]));return v.year+'-'+v.month+'-'+v.day};
function node(tag,content,cls){const n=document.createElement(tag);if(content!=null)n.textContent=content;if(cls)n.className=cls;return n}
function date(s){return new Intl.DateTimeFormat(locale(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'))}
function range(e){return date(e.startDate)+(e.startDate===e.endDate?'':' – '+date(e.endDate))}
function valid(e){return e&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.venue==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.startDate)&&/^\d{4}-\d{2}-\d{2}$/.test(e.endDate)&&e.startDate<=e.endDate&&Number.isFinite(Date.parse(e.startDate))&&Number.isFinite(Date.parse(e.endDate))}
function row(e){
 const r=node('article',null,'public-event-row'),when=node('div',range(e),'public-event-date'),copy=node('div',null,'public-event-copy');
 if(e.cancelled)when.append(node('span',t('Abgesagt','Cancelled'),'public-event-cancelled'));
 copy.append(node('h3',e.title),node('p',e.venue));r.append(when,copy);return r
}
function partner(latest,status){
 const templates=[document.getElementById('partner-template')?.content,...document.querySelectorAll('.partner')];
 for(const parent of templates){
  if(!parent)continue;const heading=parent.querySelector('.partner-title h2'),label=parent.querySelector('.partner-title .eyebrow'),info=parent.querySelector('.partner-info p');
  if(!heading||!label||!info)continue;
  for(const n of [heading,label,info]){n.removeAttribute('data-de');n.removeAttribute('data-en')}
  heading.textContent=latest?latest.title:t('Ausstellungen','Exhibitions');
  label.textContent=status==='current'?t('Aktuelle Ausstellung','Current exhibition'):status==='future'?t('Nächste Ausstellung','Next exhibition'):status==='past'?t('Letzte Ausstellung','Latest exhibition'):t('Termine','Exhibitions');
  info.textContent=latest?latest.venue+' · '+range(latest):t('Termine ansehen','View exhibition dates')
 }
}
function render(){
 if(!target)return;
 if(!events){target.textContent=unavailable?t('Termine derzeit nicht verfügbar.','Exhibition dates temporarily unavailable.'):t('Termine werden geladen …','Loading exhibitions …');partner(null,'');return}
 const now=today(),current=events.filter(e=>!e.cancelled&&e.startDate<=now&&e.endDate>=now),future=events.filter(e=>!e.cancelled&&e.startDate>now).sort((a,b)=>a.startDate.localeCompare(b.startDate)),past=events.filter(e=>!e.cancelled&&e.endDate<now).sort((a,b)=>b.startDate.localeCompare(a.startDate)),cancelled=events.filter(e=>e.cancelled);
 const next=current[0]||future[0]||past[0];partner(next,current.length?'current':future.length?'future':past.length?'past':'');
 const frag=document.createDocumentFragment();
 for(const [label,list] of [[t('Aktuell','Current'),current],[t('Demnächst','Upcoming'),future]]){
  if(list.length){frag.append(node('h3',label,'public-event-group'),...list.map(row))}
 }
 if(!current.length&&!future.length)frag.append(node('p',t('Derzeit keine bevorstehende Ausstellung.','No upcoming exhibitions at present.'),'public-event-empty'));
 if(past.length){const details=node('details',null,'public-event-archive');details.open=target.querySelector('.public-event-archive')?.open??false;details.append(node('summary',t('Vergangene Ausstellungen','Past exhibitions')),...past.map(row));frag.append(details)}
 if(cancelled.length){const d=node('details',null,'public-event-archive');d.append(node('summary',t('Abgesagte Termine','Cancelled exhibitions')),...cancelled.map(row));frag.append(d)}
 target.replaceChildren(frag)
}
async function refresh(){
 const seq=++generation;
 try{const r=await fetch('/api/studio-access?op=events',{cache:'no-store',credentials:'omit'});if(!r.ok)throw Error('Unavailable');const data=await r.json();if(!Array.isArray(data.events)||!data.events.every(valid))throw Error('Invalid response');if(seq!==generation)return;const changed=JSON.stringify(events)!==JSON.stringify(data.events);events=data.events;unavailable=false;if(changed)render()}
 catch{if(seq===generation&&!events){unavailable=true;render()}}
}
new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang']});
window.addEventListener('pageshow',refresh);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});refresh();
