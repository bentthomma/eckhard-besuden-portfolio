// Keyboard panning is independent of native key repeat and uses the camera's
// existing animation clock. Opposite directions cancel and diagonals normalize.
const directions=Object.freeze({w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],arrowup:[0,-1],arrowleft:[-1,0],arrowdown:[0,1],arrowright:[1,0]});
export function panKey(value){const k=String(value||'').toLowerCase();return Object.hasOwn(directions,k)?k:null;}
export function panVector(keys){
 let left=false,right=false,up=false,down=false;
 for(const k of keys){const v=directions[k];if(!v)continue;if(v[0]<0)left=true;if(v[0]>0)right=true;if(v[1]<0)up=true;if(v[1]>0)down=true;}
 const x=Number(right)-Number(left),y=Number(down)-Number(up),length=Math.hypot(x,y)||1;return {x:x/length,y:y/length};
}
export function keyboardDelta(vector,g,dt){
 const speed=Math.max(260,Math.min(900,Math.min(g.w,g.h)*.95)),seconds=Math.max(0,Math.min(50,dt))/1000;
 return {x:vector.x*speed*seconds,y:vector.y*speed*seconds};
}
export function isEditableTarget(target){
 return Boolean(target?.isContentEditable||target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"]'));
}
export function createKeyboardPan(){
 const keys=new Map();let pulse=null;
 function press(key,id=key){if(keys.has(id))return false;keys.set(id,key);pulse=panVector(keys.values());return true;}
 function release(key,id=key){return keys.delete(id);}
 function step(g,dt){const v=keys.size?panVector(keys.values()):pulse; pulse=null;return v?keyboardDelta(v,g,dt):{x:0,y:0};}
 return {press,release,step,has:id=>keys.has(id),held:()=>keys.size>0,active:()=>keys.size>0||pulse!==null,clear(){keys.clear();pulse=null;}};
}
