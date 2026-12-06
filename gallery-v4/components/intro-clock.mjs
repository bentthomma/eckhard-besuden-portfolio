// One shared clock. Late assets join the elapsed timeline, never restart it.
export const INTRO=Object.freeze({
 canvas:{start:0,duration:950},
 wordmark:{start:800,duration:700},
 art:{start:1700,duration:570},
 dock:{start:2200,duration:400},
 end:2600,stagger:180
});
export function elapsedAt(start,now){return Math.max(0,Math.min(INTRO.end,now-start));}
export function remainingDelay(phase,elapsed,offset=0){return phase.start+offset-elapsed;}
export function phaseProgress(phase,elapsed,offset=0){return Math.max(0,Math.min(1,(elapsed-phase.start-offset)/phase.duration));}
export function entryOffset(col,row){return Math.min(INTRO.stagger,Math.round(Math.hypot(col,row)*45));}
