// One shared clock. Late assets join the elapsed timeline, never restart it.
export const INTRO=Object.freeze({
 canvas:{start:0,duration:2800},
 wordmark:{start:2800,duration:1100},
 art:{start:4200,duration:1000},
 dock:{start:5200,duration:600},
 end:5800,stagger:200
});
export function elapsedAt(start,now){return Math.max(0,Math.min(INTRO.end,now-start));}
export function remainingDelay(phase,elapsed,offset=0){return phase.start+offset-elapsed;}
export function phaseProgress(phase,elapsed,offset=0){return Math.max(0,Math.min(1,(elapsed-phase.start-offset)/phase.duration));}
export function entryOffset(col,row){return Math.min(INTRO.stagger,Math.round(Math.hypot(col,row)*45));}
