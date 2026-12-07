import {MOTION} from '../gallery-core.mjs';
export const EDITORIAL_JOURNEY=Object.freeze({cover:1380,hold:110,reveal:2400});
export function arrivalTiming(index){return {duration:1180,delay:380+Math.min(620,index*145),easing:MOTION.ease,fill:'both'};}
export function animateEditorialArrival(section,reduced){
 if(!section||reduced.matches)return [];
 const nodes=[...section.querySelectorAll('.calendar-hero,.public-event-group,.public-event-row,.public-event-archive,.calendar-note,.calendar-source')].filter(el=>!el.closest('details:not([open])')||el.matches('details')).slice(0,8);
 // One composited reveal per visible row, no height animation or scroll jump.
 return nodes.filter(el=>el.animate).map((el,i)=>el.animate([{opacity:0,transform:'translate3d(0,9px,0)'},{opacity:1,transform:'none'}],arrivalTiming(i)));
}
