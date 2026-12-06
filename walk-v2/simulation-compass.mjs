import {ENTRANCE,center,cameraYaw,wrapAngle,safeRoute,routeLength,dist,segmentClear,alongRoute,waterView} from './walk-core.mjs';
import {wallOverview,exhibitSlot,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';
import {exhibitionView,roomView} from './view-v44.mjs';

export const DESTINATIONS=Object.freeze([
  {id:'center',label:'Haupthalle',short:'Halle'},
  {id:'random',label:'Random',short:'Random'},
  {id:'new',label:'New Creations',short:'New'},
  {id:'water',label:'Waterfall',short:'Waterfall'},
  {id:'collection',label:'Living Collection',short:'Collection'},
  {id:'search',label:'Search Wall',short:'Search'}
]);
export function destinationPoint(id,fov=55,aspect=1.6){
  if(id==='center')return roomView(0,fov,aspect).point;
  if(id==='random'||id==='new'||id==='water')return exhibitionView(id,fov,aspect).point;
  if(id==='collection')return roomView(1,fov,aspect).point;
  if(id==='search'){const s=exhibitSlot(SEARCH_ROOM,SEARCH_SLOT);return{x:s.x+s.nx*3,z:s.z+s.nz*3}}
  return ENTRANCE;
}
export function bearing(position,yaw,point){return wrapAngle(cameraYaw(position,point)-yaw)*180/Math.PI}
export function compassProjection(angle){return Math.max(3,Math.min(97,50+angle/190*100))}

function guideAlong(position,route){
  if(!route.length)return null;
  const distance=routeLength(position,route);
  // Follow the same rounded, collision-checked path as WalkMotion. A short
  // look-ahead steadies the arrow on curved sections, but never cuts a wall.
  const first=route.find(q=>dist(position,q)>1e-7)||route.at(-1);
  const ahead=alongRoute(position,route,Math.min(.60,distance));
  return{next:segmentClear(position,ahead)?ahead:first,distance,route};
}
export function guideRoute(position,goal){return guideAlong(position,safeRoute(position,goal))}

function routeStale(position,c){
  const moved=dist(position,c.origin);
  if(moved>.20)return true;
  if(moved<.001)return false;
  if(!c.route.length)return moved>.04;
  const first=c.route[0];
  if(!segmentClear(position,first))return true;
  // Replan before/after passing a corner, not merely after a time interval.
  return c.route.length>1&&moved>.025&&(
    dist(position,first)<.16||
    (position.x-first.x)*(first.x-c.origin.x)+(position.z-first.z)*(first.z-c.origin.z)>=0
  );
}

/** Pack actual button intervals (including touch area), without moving the
 * spatial pin to an invented bearing. Selection wins; a stable visible label
 * gets a small priority advantage, never permission to overlap another. */
export function layoutMarks(items,width){
  const sorted=items.slice().sort((a,b)=>
    Number(!!b.selected)-Number(!!a.selected)||Number(!!b.focused)-Number(!!a.focused)||
    (Math.abs(a.angle)-(a.wasVisible?8:0))-(Math.abs(b.angle)-(b.wasVisible?8:0)));
  const used=[],out=new Map();
  for(const m of sorted){
    const valid=Number.isFinite(m.angle),angle=valid?m.angle:0;
    const pin=compassProjection(angle)*width/100;
    const size=Math.min(width,Math.max(44,m.width));
    const x=Math.max(size/2,Math.min(width-size/2,pin));
    const left=x-size/2,right=x+size/2;
    const edge=angle<-95?'left':angle>95?'right':'';
    const visible=valid&&(m.selected||Math.abs(angle)<=95)&&
      !used.some(u=>left<u.right+6&&right>u.left-6);
    if(visible)used.push({left,right});
    out.set(m.id,{visible,x,pinOffset:pin-x,edge,left,right});
  }
  return out;
}

export function mountCompass(root,{navigate,request=()=>{}}){
  const doc=root.ownerDocument,marks=root.querySelector('#compass-marks'),
    readout=root.querySelector('#compass-target'),heading=root.querySelector('#compass-heading'),
    buttons=new Map(),metrics=new Map();
  let active='random',cache=new Map(),lastF=0,lastA=0,lastWidth=-1,metricsDirty=true;

  function select(id){if(DESTINATIONS.some(d=>d.id===id)){active=id;request()}}
  function cycle(offset){
    const index=DESTINATIONS.findIndex(d=>d.id===active);
    select(DESTINATIONS[(index+offset+DESTINATIONS.length)%DESTINATIONS.length].id);
  }
  root.querySelector('#compass-prev').addEventListener('click',()=>cycle(-1));
  root.querySelector('#compass-next').addEventListener('click',()=>cycle(1));
  readout.addEventListener('click',()=>navigate(active));
  for(const d of DESTINATIONS){
    const b=doc.createElement('button');b.type='button';b.className='compass-mark';
    b.dataset.destination=d.id;b.setAttribute('aria-label',d.label+' – Ziel wählen');
    b.innerHTML='<i aria-hidden="true"></i><span></span>';
    b.querySelector('span').textContent=d.short;
    b.addEventListener('click',()=>{select(d.id);navigate(d.id)});
    marks.append(b);buttons.set(d.id,b);
  }
  doc.fonts?.ready.then(()=>{metricsDirty=true;request()});

  function measure(width){
    if(width===lastWidth&&!metricsDirty)return;
    const hidden=[];
    for(const b of buttons.values()){if(b.hidden){hidden.push(b);b.hidden=false}}
    for(const [id,b] of buttons)metrics.set(id,b.getBoundingClientRect().width||44);
    for(const b of hidden)b.hidden=true;
    lastWidth=width;metricsDirty=false;
  }
  function update(position,yaw,fov,aspect,now){
    // Genesis disables keyboard as well as pointer navigation while it builds.
    root.inert=doc.documentElement.classList.contains('gallery-intro-running');
    const width=marks.clientWidth||360;
    measure(width);
    const optics=fov!==lastF||Math.abs(aspect-lastA)>.0001;
    lastF=fov;lastA=aspect;
    const degrees=((yaw*180/Math.PI%360)+360)%360;
    const degreeLabel=String(Math.round(degrees)%360).padStart(3,'0')+'°';
    if(heading.textContent!==degreeLabel)heading.textContent=degreeLabel;
    root.style.setProperty('--tick-step',(width*10/190)+'px');
    root.style.setProperty('--major-step',(width*30/190)+'px');
    root.style.setProperty('--heading-offset',(width/2-(degrees%30)*width/190)+'px');
    const positions=DESTINATIONS.map(d=>{
      let c=cache.get(d.id);
      if(!c||optics||routeStale(position,c)){
        const point=destinationPoint(d.id,fov,aspect);
        c={point,origin:{...position},route:safeRoute(position,point)};
        cache.set(d.id,c);
      }
      const g=guideAlong(position,c.route);
      const angle=g?(g.distance<.45?0:bearing(position,yaw,g.next)):null;
      const b=buttons.get(d.id);
      return{d,g,angle,id:d.id,width:metrics.get(d.id)||44,selected:d.id===active,
        focused:doc.activeElement===b,wasVisible:!b.hidden};
    });
    const packed=layoutMarks(positions,width);
    for(const m of positions){
      const b=buttons.get(m.id),p=packed.get(m.id);
      if(!p.visible&&m.focused&&!root.inert)readout.focus({preventScroll:true});
      b.hidden=!p.visible;
      b.style.left=p.x+'px';b.style.setProperty('--pin-offset',p.pinOffset+'px');
      b.dataset.edge=p.edge;b.dataset.active=String(m.selected);
      b.setAttribute('aria-pressed',String(m.selected));
      b.title=m.d.label+(m.g?' · '+Math.ceil(m.g.distance)+' m':' · Kein Laufweg');
    }
    const {d,g,angle}=positions.find(m=>m.id===active);
    const distance=g?.distance;
    const label=(angle!==null&&angle<-95?'‹ ':angle!==null&&angle>95?'› ':'')+
      d.label+' · '+(distance===undefined?'Kein Laufweg':distance<.45?'Hier':Math.ceil(distance)+' m');
    if(readout.textContent!==label)readout.textContent=label;
    readout.setAttribute('aria-label',label+' – Zu '+d.label+' gehen');
    root.dataset.target=active;
    root.dataset.bearing=angle===null?'':angle.toFixed(2);
    root.dataset.distance=distance===undefined?'':distance.toFixed(2);
  }
  return{update,select,get active(){return active}};
}
