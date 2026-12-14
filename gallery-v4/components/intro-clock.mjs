import {MOTION} from '../gallery-core.mjs';
// One shared clock. Late assets join the elapsed timeline, never restart it.
export const INTRO=Object.freeze({
 dark:{start:100,duration:1500},
 canvas:{start:3200,duration:2800},
 caption:{start:6080,duration:1180},
 art:{start:7400,duration:6000},
 dock:{start:13600,duration:780},
 language:{start:17700,duration:780},
 end:18480,stagger:200
});
export function elapsedAt(start,now){return Math.max(0,Math.min(INTRO.end,now-start));}
export function remainingDelay(phase,elapsed,offset=0){return phase.start+offset-elapsed;}
export function phaseProgress(phase,elapsed,offset=0){return Math.max(0,Math.min(1,(elapsed-phase.start-offset)/phase.duration));}
export function entryOffset(col,row){return Math.min(INTRO.stagger,Math.round(Math.hypot(col,row)*45));}

// Overlapping text phases create a single quiet entrance, on one absolute clock.
export const IDENTITY_EASE=MOTION.ease;
export function identityRevealPhase(part,index=0){
 if(part==='name')return {start:INTRO.dark.start+Math.min(1,index)*110,duration:INTRO.dark.duration,travel:5};
 if(part==='medium')return {start:INTRO.caption.start,duration:INTRO.caption.duration,travel:3};
 if(part==='description')return {start:INTRO.caption.start+120+Math.min(1,index)*100,duration:1050,travel:3};
 throw new Error('Unknown identity part: '+part);
}
export function identityFrames(travel){return [{opacity:0,transform:`translate3d(0,${travel}px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}];}

// A slow, distributed pigment reveal on the shared clock.
export const ART_REVEAL_EASE=MOTION.ease;
