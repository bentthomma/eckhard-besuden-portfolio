import {ENTRANCE,center,cameraYaw,wrapAngle,safeRoute,routeLength,dist,segmentClear,alongRoute,lineOfSight,walkable,ATRIUM,EYE_HEIGHT} from './walk-core.mjs';
import {exhibitSlot,SEARCH_ROOM,SEARCH_SLOT} from './wall-model.mjs';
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
  if(id==='random'||id==='new'||id==='water'||id==='search')return exhibitionView(id,fov,aspect).point;
  if(id==='collection')return roomView(1,fov,aspect).point;
  return ENTRANCE;
}
// The physical subject is independent of the viewing-point preset. The
// integrator owns destinationPoint() and may retain its shared view adapter.
export function destinationSubject(id){
  if(id==='random')return exhibitSlot(0,3);
  if(id==='new')return exhibitSlot(0,1);
  if(id==='search')return exhibitSlot(SEARCH_ROOM,SEARCH_SLOT);
  if(id==='water'){const p=ATRIUM.pool;return{x:p.x+p.w/2-.20,z:p.z,y:2.25}}
  return null;
}
const finiteXZ=p=>!!p&&Number.isFinite(p.x)&&Number.isFinite(p.z);
export function subjectInView(position,yaw,fov,aspect,subject,pitch=0,margin=.94){
  if(!finiteXZ(position)||!finiteXZ(subject)||!Number.isFinite(subject.y))return false;
  if(!lineOfSight(position,subject))return false;
  const dx=subject.x-position.x,dz=subject.z-position.z;
  if(Number.isFinite(subject.nx)&&Number.isFinite(subject.nz)&&
    -(dx*subject.nx+dz*subject.nz)<=.10)return false;
  const dy=subject.y-(Number.isFinite(position.y)?position.y:EYE_HEIGHT);
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const forward=dx*sy-dz*cy,depth=forward*cp+dy*sp;
  const v=Math.tan(fov*Math.PI/360),h=v*aspect;
  return depth>.10&&v>0&&h>0&&Math.abs(dx*cy+dz*sy)<=depth*h*margin&&
    Math.abs(dy*cp-forward*sp)<=depth*v*margin;
}
// A route diamond always means the next walkable segment. A frame is the
// physical exhibit, not the viewpoint. Neither changes the measured route.
export function guidanceCue(position,yaw,fov,aspect,guide,subject,context={},wasExhibit=false){
  if(!guide)return{mode:'unavailable',angle:null,routeBearing:null};
  const arrived=guide.distance<.45;
  const routeBearing=guide.distance>.02?bearing(position,yaw,guide.next):null;
  const eye=finiteXZ(context.viewPosition)?context.viewPosition:position;
  const visible=subjectInView(eye,yaw,Number.isFinite(context.viewFov)?context.viewFov:fov,aspect,subject,Number.isFinite(context.pitch)?context.pitch:0,wasExhibit?.98:.90);
  const near=guide.distance<=(wasExhibit?3:2.5);
  if(visible&&(arrived||(near&&Math.abs(routeBearing)>=(wasExhibit?45:60)))){
    return{mode:'exhibit',angle:bearing(eye,yaw,subject),routeBearing};
  }
  if(arrived)return{mode:'arrival',angle:0,routeBearing};
  return{mode:'route',angle:routeBearing,routeBearing};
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
  let active='random',cache=new Map(),lastF=0,lastA=0,lastWidth=-1,metricsDirty=true,clearanceDirty=true,rearSide=0,previousMode='route';
  const header=root.parentElement,brand=header?.querySelector('.brand'),help=header?.querySelector('#help');
  const view=doc.defaultView,stage=doc.getElementById?.('stage');
  let lookActive=false;
  // Read the integrator's existing input state; never acquire/release pointer lock.
  const looking=()=>lookActive||!!doc.pointerLockElement||['locked','relative'].includes(stage?.dataset.mouseLook);
  const actionable=()=>!root.inert&&!looking();
  const invalidate=()=>{clearanceDirty=true;metricsDirty=true;request()};
  if(view?.ResizeObserver){
    // Header ownership remains with the integrator; observe, never restyle it.
    const observer=new view.ResizeObserver(invalidate);if(brand)observer.observe(brand);if(help)observer.observe(help);observer.observe(marks);
  }
  view?.addEventListener('resize',invalidate);

  function select(id){if(DESTINATIONS.some(d=>d.id===id)){if(id!==active){rearSide=0;previousMode='route'}active=id;request()}}
  function cycle(offset){
    const index=DESTINATIONS.findIndex(d=>d.id===active);
    select(DESTINATIONS[(index+offset+DESTINATIONS.length)%DESTINATIONS.length].id);
  }
  const prev=root.querySelector('#compass-prev'),next=root.querySelector('#compass-next');
  prev.addEventListener('click',()=>{if(actionable())cycle(-1)});
  next.addEventListener('click',()=>{if(actionable())cycle(1)});
  readout.addEventListener('click',()=>{if(actionable())navigate(active)});
  // Left/right on a focused HUD control select destinations rather than
  // propagating into the gallery's global arrow-key camera controls.
  root.addEventListener('keydown',event=>{
    if(!actionable()||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
    event.preventDefault();event.stopPropagation();
    cycle(event.key==='ArrowLeft'?-1:1);
  });
  for(const d of DESTINATIONS){
    const b=doc.createElement('button');b.type='button';b.className='compass-mark';
    b.dataset.destination=d.id;b.setAttribute('aria-label',d.label+' – Ziel wählen');
    b.innerHTML='<i aria-hidden="true"></i><span></span>';
    b.querySelector('span').textContent=d.short;
    b.addEventListener('click',()=>{if(actionable()){select(d.id);navigate(d.id)}});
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
    const restore=[];
    for(const b of buttons.values()){
      restore.push([b,b.hidden,b.dataset.active]);
      b.hidden=false;b.dataset.active='false';
    }
    for(const [id,b] of buttons)metrics.set(id,b.getBoundingClientRect().width||44);
    for(const [b,hidden,active] of restore){
      b.hidden=hidden;
      if(active===undefined)delete b.dataset.active;else b.dataset.active=active;
    }
    lastWidth=width;metricsDirty=false;
  }
  // Avoid writing identical styles/attributes on each RAF: camera motion is
  // already damped by the consumer, so the compass must track it directly.
  const styles=new WeakMap(),attributes=new WeakMap();
  function write(map,el,key,value,apply){
    let last=map.get(el);if(!last){last=new Map();map.set(el,last)}
    if(last.get(key)===value)return;
    last.set(key,value);apply();
  }
  const style=(el,key,value)=>write(styles,el,key,value,()=>el.style.setProperty(key,value));
  const attr=(el,key,value)=>write(attributes,el,key,value,()=>el.setAttribute(key,value));
  const data=(el,key,value)=>{if(el.dataset[key]!==value)el.dataset[key]=value};
  // Optional sixth argument: {pitch, viewPosition:{x,y,z}, lookActive,
  // target:{id,point:{x,z},subject:{x,y,z,nx?,nz?}}}. Use the consumer's
  // resolved dynamic viewpoint (e.g. Search Wall) without changing navigate().
  function update(position,yaw,fov,aspect,now,context={}){
    // Genesis disables keyboard as well as pointer navigation while it builds.
    lookActive=context.lookActive===true;
    const initializing=doc.documentElement.classList.contains('gallery-intro-running');
    if(root.inert!==initializing)root.inert=initializing;
    const unavailable=looking();
    data(root,'lookActive',String(unavailable));
    for(const button of [prev,readout,next,...buttons.values()])attr(button,'aria-disabled',String(unavailable));
    fitHeader();
    // ResizeObserver/window resize/font readiness invalidates measured bounds.
    // Do not force a layout read after the previous frame's DOM mutations.
    const width=metricsDirty||lastWidth<0?(marks.clientWidth||360):lastWidth;
    measure(width);
    const optics=fov!==lastF||Math.abs(aspect-lastA)>.0001;
    lastF=fov;lastA=aspect;
    const {degrees,minor,major,offset}=compassScale(width,yaw);
    const degreeLabel=String(Math.round(degrees)%360).padStart(3,'0')+'°';
    if(heading.textContent!==degreeLabel)heading.textContent=degreeLabel;
    style(root,'--tick-step',minor.toFixed(3)+'px');
    style(root,'--major-step',major.toFixed(3)+'px');
    style(root,'--heading-offset',offset.toFixed(3)+'px');
    const positions=DESTINATIONS.map(d=>{
      let c=cache.get(d.id);
      const target=context.target?.id===d.id&&finiteXZ(context.target.point)&&walkable(context.target.point)?context.target:null;
      // Resolve expensive shared camera presets only when optics/override change,
      // not every 20 cm of walking. Replan the route independently.
      const changed=!c||optics||!!target!==c.overridden||
        (target&&dist(target.point,c.point)>.001);
      if(changed){
        const point=target?{...target.point}:destinationPoint(d.id,fov,aspect);
        c={point,overridden:!!target,origin:{...position},route:safeRoute(position,point)};
        cache.set(d.id,c);
      }else if((!c.sample||c.sample.x!==position.x||c.sample.z!==position.z)&&routeStale(position,c)){
        c.origin={...position};c.route=safeRoute(position,c.point);c.sample=null;
      }
      // During pure mouse look reuse the collision-checked guide. A new floor
      // position invalidates it, even below the route replanning threshold.
      if(!c.sample||c.sample.x!==position.x||c.sample.z!==position.z){
        c.sample={x:position.x,z:position.z};c.guide=guideAlong(position,c.route);
      }
      const g=c.guide,selected=d.id===active;
      const subject=target?.subject||destinationSubject(d.id);
      const cue=guidanceCue(position,yaw,fov,aspect,g,selected?subject:null,context,selected&&previousMode==='exhibit');
      const rear=selected&&cue.mode==='route'?rearBearing(cue.angle,rearSide):{angle:cue.angle,side:0};
      if(selected){rearSide=rear.side;previousMode=cue.mode}
      const b=buttons.get(d.id);
      return{d,g,angle:rear.angle,rawAngle:cue.routeBearing,mode:cue.mode,id:d.id,
        width:selected?44:metrics.get(d.id)||44,selected,
        focused:doc.activeElement===b,wasVisible:!b.hidden};
    });
    const packed=layoutMarks(positions,width);
    for(const m of positions){
      const b=buttons.get(m.id),p=packed.get(m.id);
      // Preserve keyboard focus even when a fast free-look rotation hides a
      // previously focused marker. The stable readout remains non-actionable
      // until the shared input controller has released mouse look.
      if(!p.visible&&m.focused&&!root.inert)readout.focus({preventScroll:true});
      const returning=b.hidden&&p.visible;
      if(b.hidden===p.visible)b.hidden=!p.visible;
      if(returning&&!m.selected&&!root.inert&&view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches===false){
        b.animate?.([{opacity:0},{opacity:1}],{duration:130,easing:'ease-out'});
      }
      style(b,'left',p.x.toFixed(3)+'px');style(b,'--pin-offset',p.pinOffset.toFixed(3)+'px');
      data(b,'edge',p.edge);data(b,'active',String(m.selected));data(b,'mode',m.mode);
      attr(b,'aria-pressed',String(m.selected));
      const title=m.d.label+(m.mode==='exhibit'?' · Werkrichtung':'')+
        (m.g?' · '+Math.ceil(m.g.distance)+' m zum Blickpunkt':' · Kein Laufweg');
      if(b.title!==title)b.title=title;
    }

    const {d,g,angle,rawAngle,mode}=positions.find(m=>m.id===active);
    const distance=g?.distance;
    const cue=mode!=='route'||angle===null?'':Math.abs(angle)>170?(angle<0?'↶ ':'↷ '):angle<=-95?'← ':angle>=95?'→ ':'';
    const status=distance===undefined?'Kein Laufweg':distance<.45?'Hier':
      (mode==='exhibit'?'Blickpunkt ':'')+Math.ceil(distance)+' m';
    const label=cue+d.label+' · '+status;
    if(readout.textContent!==label)readout.textContent=label;
    const explanation=mode==='exhibit'?' · Rahmen markiert die Werkrichtung. Entfernung zum vorgesehenen Blickpunkt.':'';
    attr(readout,'aria-label',label+explanation+' – Zu '+d.label+' gehen');
    if(readout.title!==label+explanation)readout.title=label+explanation;
    data(root,'target',active);
    data(root,'bearing',rawAngle===null?'':rawAngle.toFixed(2));
    data(root,'displayBearing',angle===null?'':angle.toFixed(2));
    data(root,'guideMode',mode);
    data(root,'distance',distance===undefined?'':distance.toFixed(2));
  }
  return{update,select,get active(){return active}};
}
