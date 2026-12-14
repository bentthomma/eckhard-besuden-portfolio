import {mountBrush} from '../../components/brush-v1.mjs';
const stage=document.getElementById('brush-stage'),wordmark=document.getElementById('brush-wordmark');
const slider=document.getElementById('brush-progress'),output=document.getElementById('brush-output'),buttons=[...document.querySelectorAll('[data-progress]')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const brush=mountBrush({host:stage,wordmarkRect:()=>wordmark.getBoundingClientRect(),reducedMotion:reduced});
brush.prepare();
function setProgress(value){
 const progress=Math.max(0,Math.min(1,Number(value)/100));
 brush.seek(progress);slider.value=String(Math.round(progress*100));output.textContent=slider.value+'%';
 for(const button of buttons)button.setAttribute('aria-pressed',String(Number(button.dataset.progress)===Number(slider.value)));
}
slider.addEventListener('input',()=>setProgress(slider.value));
for(const button of buttons)button.addEventListener('click',()=>setProgress(button.dataset.progress));
document.getElementById('brush-reset').addEventListener('click',()=>setProgress(0));
window.addEventListener('resize',()=>brush.resize(null,()=>wordmark.getBoundingClientRect()),{passive:true});
window.addEventListener('pagehide',()=>brush.dispose(),{once:true});
setProgress(0);
