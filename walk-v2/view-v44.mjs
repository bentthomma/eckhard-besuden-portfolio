// Camera composition seam. All positions remain subject to the existing
// WalkMotion collision model. Pure functions: no DOM, Three.js, or frame loop.
import {ENTRANCE,center,benchApproach,bestViewingPoint,waterView} from './walk-core.mjs';
import {wallOverview,exhibitSlot,RANDOM_ROOM,RANDOM_SLOT} from './wall-model.mjs';
export function cameraFov(width,height){return width<700?67:55}
export function entranceView(fov,aspect){return{point:{...ENTRANCE},slot:exhibitSlot(RANDOM_ROOM,RANDOM_SLOT),yaw:.16,pitch:.035}}
export function exhibitionView(kind,fov,aspect){return kind==='water'?waterView(fov,aspect):wallOverview(kind,fov,aspect)}
export function roomView(room,fov,aspect){return{point:center(room),slot:null}}
export function seatView(bench,fov,aspect){return{point:benchApproach(bench),slot:bench.room===RANDOM_ROOM?exhibitSlot(RANDOM_ROOM,RANDOM_SLOT):{x:bench.x,z:bench.z-3.8,y:1.65}}}
export function artworkView(start,slot,size,fov,aspect){return bestViewingPoint(start,slot,size,fov,aspect)}
