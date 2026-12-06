import {ENTRANCE,center,cameraYaw,wrapAngle,safeRoute,routeLength,dist,segmentClear,alongRoute} from './walk-core.mjs';
import {wallOverview,exhibitSlot,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';

export const DESTINATIONS=Object.freeze([
  {id:'center',label:'Haupthalle',short:'Halle'},
  {id:'random',label:'Random',short:'Random'},
  {id:'new',label:'New Creations',short:'New'},
  {id:'water',label:'Waterfall',short:'Waterfall'},
  {id:'collection',label:'Living Collection',short:'Collection'},
  {id:'search',label:'Search Wall',short:'Search'}
]);
export function destinationPoint(id,fov=55,aspect=1.6){
  if(id==='center')return center(0);
  if(id==='random'||id==='new')return wallOverview(id,fov,aspect).point;
  if(id==='water')return{x:1.95,z:5.55};
  if(id==='collection')return center(1);
  if(id==='search'){const s=exhibitSlot(SEARCH_ROOM,SEARCH_SLOT);return{x:s.x+s.nx*3,z:s.z+s.nz*3}}
  return ENTRANCE;
}
export function bearing(position,yaw,point){return wrapAngle(cameraYaw(position,point)-yaw)*180/Math.PI}
export function compassProjection(angle){return 50+Math.max(-95,Math.min(95,angle))*94/190}
// The visible rail occupies 3–97% of the HUD. Marks and 10°/30° ticks
// share that exact scale; CSS starts its tick texture at the rail's left edge.
export function compassScale(width,yaw){
  const degrees=((yaw*180/Math.PI%360)+360)%360,unit=width*.94/190;
  return{degrees,minor:unit*10,major:unit*30,offset:width*.47-(degrees%30)*unit};
}
// At the antipode either turn is equivalent. Keep the last turn side within
// a narrow two-degree dead band so a tiny camera oscillation does not throw
// the selected arrow across the entire HUD. Raw bearings remain unmodified.
export function rearBearing(angle,side=0){
  if(!Number.isFinite(angle))return{angle,side:0};
  if(Math.abs(angle)>=178&&side)return{angle:side*Math.abs(angle),side};
  return{angle,side:Math.sign(angle)};
}

function guideAlong(position,route){
  if(!route.length||!segmentClear(position,route[0]))return null;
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
  if(!c.route.length)return moved>.04;
  const first=c.route[0];
  if(moved>0&&!segmentClear(position,first))return true;
  if(moved<.001)return false;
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
    const edge=angle<=-95?'left':angle>=95?'right':'';
    const gap=m.wasVisible||m.selected?6:10;
    const visible=valid&&(m.selected||Math.abs(angle)<=95)&&
      !used.some(u=>left<u.right+gap&&right>u.left-gap);
    if(visible)used.push({left,right});
    out.set(m.id,{visible,x,pinOffset:pin-x,edge,left,right});
  }
  return out;
}

export function mountCompass(root,{navigate,request=()=>{}}){
  const doc=root.ownerDocument,marks=root.querySelector('#compass-marks'),
    readout=root.querySelector('#compass-target'),heading=root.querySelector('#compass-heading'),
    buttons=new Map(),metrics=new Map();
  let active='random',cache=new Map(),lastF=0,lastA=0,lastWidth=-1,metricsDirty=true,clearanceDirty=true,rearSide=0;
  const header=root.parentElement,brand=header?.querySelector('.brand'),help=header?.querySelector('#help');
  const view=doc.defaultView;
  const invalidate=()=>{clearanceDirty=true;metricsDirty=true;request()};
  if(view?.ResizeObserver&&brand&&help){
    // Header ownership remains with the integrator; observe, never restyle it.
    const observer=new view.ResizeObserver(invalidate);observer.observe(brand);observer.observe(help);
  }
  view?.addEventListener('resize',invalidate);

  function select(id){if(DESTINATIONS.some(d=>d.id===id)){if(id!==active)rearSide=0;active=id;request()}}
  function cycle(offset){
    const index=DESTINATIONS.findIndex(d=>d.id===active);
    select(DESTINATIONS[(index+offset+DESTINATIONS.length)%DESTINATIONS.length].id);
  }
  root.querySelector('#compass-prev').addEventListener('click',()=>cycle(-1));
  root.querySelector('#compass-next').addEventListener('click',()=>cycle(1));
  readout.addEventListener('click',()=>navigate(active));
  // Left/right on a focused HUD control select destinations rather than
  // propagating into the gallery's global arrow-key camera controls.
  root.addEventListener('keydown',event=>{
    if(root.inert||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();event.stopPropagation();
    cycle(event.key==='ArrowLeft'?-1:1);
  });
  for(const d of DESTINATIONS){
    const b=doc.createElement('button');b.type='button';b.className='compass-mark';
    b.dataset.destination=d.id;b.setAttribute('aria-label',d.label+' – Ziel wählen');
    b.innerHTML='<i aria-hidden="true"></i><span></span>';
    b.querySelector('span').textContent=d.short;
    b.addEventListener('click',()=>{select(d.id);navigate(d.id)});
    marks.append(b);buttons.set(d.id,b);
  }
  doc.fonts?.ready.then(invalidate);

  function fitHeader(){
    if(!clearanceDirty||!brand||!help||!view)return;
    clearanceDirty=false;
    const a=brand.getBoundingClientRect(),b=help.getBoundingClientRect();
    const side=Math.ceil(Math.max(a.right,view.innerWidth-b.left,72)+20);
    root.style.setProperty('--hud-side',side+'px');
    root.style.setProperty('--hud-mobile-top',Math.ceil(Math.max(a.bottom,b.bottom)+12)+'px');
  }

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
    const initializing=doc.documentElement.classList.contains('gallery-intro-running');
    if(root.inert!==initializing)root.inert=initializing;
    fitHeader();
    const width=marks.clientWidth||360;
    measure(width);
    const optics=fov!==lastF||Math.abs(aspect-lastA)>.0001;
    lastF=fov;lastA=aspect;
    const {degrees,minor,major,offset}=compassScale(width,yaw);
    const degreeLabel=String(Math.round(degrees)%360).padStart(3,'0')+'°';
    if(heading.textContent!==degreeLabel)heading.textContent=degreeLabel;
    root.style.setProperty('--tick-step',minor+'px');
    root.style.setProperty('--major-step',major+'px');
    root.style.setProperty('--heading-offset',offset+'px');
    const positions=DESTINATIONS.map(d=>{
      let c=cache.get(d.id);
      if(!c||optics||routeStale(position,c)){
        const point=destinationPoint(d.id,fov,aspect);
        c={point,origin:{...position},route:safeRoute(position,point)};
        cache.set(d.id,c);
      }
      const g=guideAlong(position,c.route);
      const rawAngle=g?(g.distance<.45?0:bearing(position,yaw,g.next)):null;
      const selected=d.id===active;
      const rear=selected?rearBearing(rawAngle,rearSide):{angle:rawAngle};
      if(selected)rearSide=rear.side;
      const angle=rear.angle,b=buttons.get(d.id);
      return{d,g,angle,rawAngle,id:d.id,width:metrics.get(d.id)||44,selected,
        focused:doc.activeElement===b,wasVisible:!b.hidden};
    });
    const packed=layoutMarks(positions,width);
    for(const m of positions){
      const b=buttons.get(m.id),p=packed.get(m.id);
      if(!p.visible&&m.focused&&!root.inert)readout.focus({preventScroll:true});
      const returning=b.hidden&&p.visible;
      b.hidden=!p.visible;
      if(returning&&!m.selected&&!root.inert&&view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches===false){
        b.animate?.([{opacity:0},{opacity:1}],{duration:130,easing:'ease-out'});
      }
      b.style.left=p.x+'px';b.style.setProperty('--pin-offset',p.pinOffset+'px');
      b.dataset.edge=p.edge;b.dataset.active=String(m.selected);
      b.setAttribute('aria-pressed',String(m.selected));
      b.title=m.d.label+(m.g?' · '+Math.ceil(m.g.distance)+' m':' · Kein Laufweg');
    }
    const {d,g,angle,rawAngle}=positions.find(m=>m.id===active);
    const distance=g?.distance;
    const cue=angle===null?'':Math.abs(angle)>170?(angle<0?'↶ ':'↷ '):angle<=-95?'← ':angle>=95?'→ ':'';
    const label=cue+
      d.label+' · '+(distance===undefined?'Kein Laufweg':distance<.45?'Hier':Math.ceil(distance)+' m');
    if(readout.textContent!==label)readout.textContent=label;
    readout.setAttribute('aria-label',label+' – Zu '+d.label+' gehen');
    root.dataset.target=active;
    root.dataset.bearing=rawAngle===null?'':rawAngle.toFixed(2);
    root.dataset.distance=distance===undefined?'':distance.toFixed(2);
  }
  return{update,select,get active(){return active}};
}
