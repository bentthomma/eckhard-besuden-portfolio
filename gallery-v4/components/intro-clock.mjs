import {MOTION} from '../gallery-core.mjs';
// One shared clock. Late assets join the elapsed timeline, never restart it.
export const INTRO=Object.freeze({
 dark:{start:180,duration:1320},
 canvas:{start:3200,duration:2800},
 wordmark:{start:5480,duration:1720},
 art:{start:7400,duration:3000},
 dock:{start:10400,duration:600},
 end:11000,stagger:200
});
export function elapsedAt(start,now){return Math.max(0,Math.min(INTRO.end,now-start));}
export function remainingDelay(phase,elapsed,offset=0){return phase.start+offset-elapsed;}
export function phaseProgress(phase,elapsed,offset=0){return Math.max(0,Math.min(1,(elapsed-phase.start-offset)/phase.duration));}
export function entryOffset(col,row){return Math.min(INTRO.stagger,Math.round(Math.hypot(col,row)*45));}

// Overlapping text phases create a single quiet entrance, on one absolute clock.
export const IDENTITY_EASE=MOTION.ease;
export function identityRevealPhase(part,index=0){
 if(part==='name')return {start:INTRO.wordmark.start+Math.min(1,index)*100,duration:INTRO.wordmark.duration,travel:4};
 if(part==='medium')return {start:INTRO.wordmark.start+780,duration:1180,travel:3};
 if(part==='description')return {start:INTRO.wordmark.start+900+Math.min(1,index)*100,duration:1050,travel:3};
 throw new Error('Unknown identity part: '+part);
}
export function identityFrames(travel){return [{opacity:0,transform:`translate3d(0,${travel}px,0)`},{opacity:1,transform:'translate3d(0,0,0)'}];}

// A slow, continuous outward front, without the previous steep acceleration.
export const ART_REVEAL_EASE=MOTION.ease;
