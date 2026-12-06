// Original, browser-local synthetic voice and restrained electronic cues.
// No character imitation and no external audio request. Autoplay is best-effort.
export function createSimulationAudio({root,button,caption}){
 let enabled=false,ctx=null,phase='initializing',last='',utterance=null;
 try{enabled=localStorage.getItem('besuden-simulation-audio')==='on'}catch{}
 const synth=window.speechSynthesis,Audio=window.AudioContext||window.webkitAudioContext;
 function ui(){button.setAttribute('aria-pressed',String(enabled));button.textContent=enabled?'Ton aus':'Ton aktivieren'}
 function tone(freq,time,length=.12,volume=.04){if(!ctx||ctx.state!=='running')return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(freq,time);g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(volume,time+.025);g.gain.exponentialRampToValueAtTime(.0001,time+length);o.connect(g);g.connect(ctx.destination);o.start(time);o.stop(time+length+.02);o.onended=()=>{o.disconnect();g.disconnect()}}
 const lines={initializing:'Gallery simulation initializing.',construct:'Constructing environment.',interface:'Interface online.',ready:'Environment ready.'};
 function play(force=false){if(!enabled||document.hidden||!lines[phase]||(!force&&last===phase))return;last=phase;
  if(ctx?.state==='running'){const t=ctx.currentTime+.035;const notes=phase==='ready'?[440,660]:phase==='construct'?[220,294,370]:[196,247,330];notes.forEach((f,i)=>tone(f,t+i*.11,.16,.032))}
  if(synth&&typeof SpeechSynthesisUtterance==='function'){try{synth.cancel();utterance=new SpeechSynthesisUtterance(lines[phase]);utterance.lang='en-US';utterance.rate=.88;utterance.pitch=.78;utterance.volume=.77;const voices=synth.getVoices();const voice=voices.find(v=>v.localService&&/^en[-_]/i.test(v.lang))||voices.find(v=>/^en[-_]/i.test(v.lang));if(voice)utterance.voice=voice;synth.speak(utterance)}catch{}}
 }
 function activate(){if(!enabled)return;try{if(Audio){ctx??=new Audio();if(ctx.state!=='running')ctx.resume().then(()=>{if(enabled&&ctx?.state==='running')play(true)}).catch(()=>{})}}catch{}play(true)}
 function toggle(){enabled=!enabled;try{localStorage.setItem('besuden-simulation-audio',enabled?'on':'off')}catch{}ui();if(enabled)activate();else{try{synth?.cancel();ctx?.suspend()?.catch(()=>{})}catch{}}}
 button.addEventListener('click',toggle);ui();
 function setPhase(next){if(next===phase)return;phase=next;if(caption)caption.textContent=lines[next]||'Resolving scene.';play()}
 function pause(){try{synth?.cancel();ctx?.suspend()?.catch(()=>{})}catch{}}
 function resume(){if(enabled){try{ctx?.resume()?.catch(()=>{})}catch{}}}
 function finish(){setPhase('ready');root.dataset.ready='true'}
 // Saved preference permits an attempt, not a promise that the browser plays it.
 if(enabled)activate();
 return{setPhase,finish,pause,resume,get enabled(){return enabled}};
}
