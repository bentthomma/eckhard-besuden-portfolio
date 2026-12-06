import {ATRIUM,ENTRANCE,center,cameraYaw,wrapAngle,planPath,routeLength,dist} from './walk-core.mjs';
import {wallOverview,exhibitSlot,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';
export const DESTINATIONS=Object.freeze([{id:'center',label:'Haupthalle',short:'Halle'},{id:'random',label:'Random',short:'Random'},{id:'new',label:'New Creations',short:'New'},{id:'water',label:'Waterfall',short:'Waterfall'},{id:'collection',label:'Living Collection',short:'Collection'},{id:'search',label:'Search Wall',short:'Search'}]);
export function destinationPoint(id,fov=55,aspect=1.6){if(id==='center')return center(0);if(id==='random'||id==='new')return wallOverview(id,fov,aspect).point;if(id==='water')return{x:1.95,z:5.55};if(id==='collection')return center(1);if(id==='search'){const s=exhibitSlot(SEARCH_ROOM,SEARCH_SLOT);return{x:s.x+s.nx*3,z:s.z+s.nz*3}}return ENTRANCE}
export function bearing(position,yaw,point){return wrapAngle(cameraYaw(position,point)-yaw)*180/Math.PI}
export function compassProjection(angle){return Math.max(3,Math.min(97,50+angle/190*100))}
export function guideRoute(position,goal){const route=planPath(position,goal);if(!route.length)return null;return{next:route.find(q=>dist(position,q)>.15)||goal,distance:routeLength(position,route)}}
export function mountCompass(root,{navigate}){const marks=root.querySelector('#compass-marks'),readout=root.querySelector('#compass-target'),heading=root.querySelector('#compass-heading'),buttons=new Map();let active='random',cache=new Map(),lastP=null,lastF=0,lastA=0,lastTime=-Infinity;
 for(const d of DESTINATIONS){const b=document.createElement('button');b.type='button';b.className='compass-mark';b.dataset.destination=d.id;b.setAttribute('aria-label',d.label+' – Ziel wählen');b.innerHTML='<i aria-hidden="true"></i><span></span>';b.querySelector('span').textContent=d.short;b.addEventListener('click',()=>{active=d.id;navigate(d.id)});marks.append(b);buttons.set(d.id,b)}
 function update(position,yaw,fov,aspect,now,route=null){const refresh=!lastP||dist(position,lastP)>.24||fov!==lastF||Math.abs(aspect-lastA)>.01||now-lastTime>1500;if(refresh){lastP={...position};lastF=fov;lastA=aspect;lastTime=now;cache=new Map(DESTINATIONS.map(d=>{const point=destinationPoint(d.id,fov,aspect);return[d.id,{point,guide:guideRoute(position,point)}]}))}
  const degrees=((Math.round(yaw*180/Math.PI)%360)+360)%360;heading.textContent=String(degrees).padStart(3,'0')+'°';root.style.setProperty('--heading-offset',String(-degrees*1.2)+'px');
  let chosen=cache.get(active),target=DESTINATIONS.find(d=>d.id===active),guide=chosen?.guide;
  if(route?.length)guide={next:route[0],distance:routeLength(position,route)};
  const activeAngle=guide?bearing(position,yaw,guide.next):0;
  const positions=DESTINATIONS.map(d=>{const c=cache.get(d.id),g=d.id===active?guide:c?.guide;const angle=g?bearing(position,yaw,g.next):c?bearing(position,yaw,c.point):180;return{d,g,angle,x:compassProjection(angle)}}).sort((a,b)=>Number(b.d.id===active)-Number(a.d.id===active)||Math.abs(a.angle)-Math.abs(b.angle));
  const used=[];for(const m of positions){const b=buttons.get(m.d.id),selected=m.d.id===active;const show=selected||Math.abs(m.angle)<100;const crowded=used.some(x=>Math.abs(x-m.x)<16);b.hidden=!show||(!selected&&crowded);if(!b.hidden)used.push(m.x);b.style.left=m.x+'%';b.dataset.active=String(selected);b.setAttribute('aria-pressed',String(selected));b.title=m.d.label+(m.g?' · '+Math.round(m.g.distance)+' m':'')}
  if(target){const distance=guide?.distance;readout.textContent=(activeAngle<-95?'‹ ':activeAngle>95?'› ':'')+target.label+(distance!==undefined?' · '+(distance<.5?'Hier':Math.ceil(distance)+' m'):'');root.dataset.target=active;root.dataset.bearing=activeAngle.toFixed(2);root.dataset.distance=distance===undefined?'':distance.toFixed(2)}
 }
 function select(id){if(DESTINATIONS.some(d=>d.id===id))active=id}
 return{update,select,get active(){return active}}
}
