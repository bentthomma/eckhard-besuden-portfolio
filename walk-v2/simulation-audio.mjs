// V4.3 Signal — checked-in, reproducible original system announcements.
// Audio never controls scene readiness. One Web Audio context, one voice at a time.
const LINES=Object.freeze({initializing:'Gallery simulation. Initializing.',construct:'Constructing gallery.',interface:'Interface online.',ready:'Environment ready.'});
const CLIPS=['initializing','construct','ready'];
const NOTES={initializing:[196,247,330],construct:[220,294,370],interface:[392,523],ready:[440,660]};
export function createSimulationAudio({root,button,menuButton,caption}){
 let enabled=false,ctx=null,loadPromise=null,phase='initializing',begun=false,finished=false,failed=false,aborted=false,voice=null,queue=[],paused=false;
 const buffers=new Map(),spoken=new Set(),tones=new Set();
 try{enabled=localStorage.getItem('besuden-simulation-audio')==='on'}catch{}
 const Audio=window.AudioContext||window.webkitAudioContext;
 const running=()=>!!ctx&&ctx.state==='running';
 const mustBeQuiet=()=>failed||!enabled||paused||document.hidden;
 function ui(){const state=failed?'unavailable':!enabled?'muted':!running()?'blocked':buffers.size!==CLIPS.length?'loading':'ready';root.dataset.audio=state;const label=state==='unavailable'?'Ton nicht verfügbar':!enabled||state==='blocked'?'Ton aktivieren':'Ton aus';for(const b of [button,menuButton])if(b){b.setAttribute('aria-pressed',String(enabled&&running()&&!failed));b.setAttribute('aria-disabled',String(failed));const text=b.querySelector('.sound-menu-label');if(text)text.textContent=label;else b.textContent=label}}
 function stop(){queue=[];if(voice){const source=voice;voice=null;source.onended=null;try{source.stop()}catch{}try{source.disconnect()}catch{}}for(const o of tones){try{o.stop()}catch{}}tones.clear()}
 // An unavailable audio controller must stay silent, including later Genesis cues.
 function quietContext(){try{if(running())ctx.suspend()?.catch(()=>{})}catch{}}
 function fail(){failed=true;stop();delete root.dataset.voice;quietContext();ui()}
 function tone(freq,time,length=.14,volume=.028){if(!running()||!enabled||paused||failed||document.hidden)return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(freq,time);g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(volume,time+.024);g.gain.exponentialRampToValueAtTime(.0001,time+length);o.connect(g);g.connect(ctx.destination);tones.add(o);o.start(time);o.stop(time+length+.02);o.onended=()=>{tones.delete(o);o.disconnect();g.disconnect()}}
 function cue(name){if(!running()||!enabled||paused||failed||document.hidden)return;const t=ctx.currentTime+.025;(NOTES[name]||[]).forEach((f,i)=>tone(f,t+i*.10))}
 function drain(){if(!enabled||paused||document.hidden||!running()||failed||voice||buffers.size!==CLIPS.length)return;const name=queue.shift();if(!name)return;if(spoken.has(name)){drain();return}const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffers.get(name);gain.gain.value=.72;source.connect(gain);gain.connect(ctx.destination);voice=source;spoken.add(name);root.dataset.voice=name;source.onended=()=>{if(voice===source){voice=null;delete root.dataset.voice}source.disconnect();gain.disconnect();drain()};source.start()}
 function enqueue(name){if(failed||!CLIPS.includes(name)||spoken.has(name)||queue.includes(name))return;if(name==='ready')queue=queue.filter(n=>n==='ready');queue.push(name);drain()}
 function warm(){if(loadPromise||!ctx)return loadPromise;loadPromise=Promise.all(CLIPS.map(async name=>{const response=await fetch('/audio/'+name+'.mp3',{cache:'force-cache'});if(!response.ok)throw Error('Voice asset missing');const buffer=await ctx.decodeAudioData(await response.arrayBuffer());if(!Number.isFinite(buffer.duration)||buffer.duration<.2||buffer.duration>8)throw Error('Invalid voice duration');buffers.set(name,buffer)})).then(()=>{ui();drain()}).catch(fail);return loadPromise}
 function current(){if(!enabled||failed||paused||!running())return;if(finished)return;const name=phase==='interface'?null:phase;if(name)enqueue(name);cue(phase)}
 function activate(){if(!enabled||failed)return;if(!Audio){fail();return}try{if(!ctx){ctx=new Audio();ctx.onstatechange=()=>{ui();if(running()){if(mustBeQuiet())quietContext();else drain()}}}warm();if(!running())ctx.resume().then(()=>{if(mustBeQuiet()){quietContext();return}ui();current();drain()}).catch(()=>ui());else{ui();current();drain()}}catch{fail()}}
 function toggle(){if(failed)return;if(enabled&&!running()){activate();return}enabled=!enabled;try{localStorage.setItem('besuden-simulation-audio',enabled?'on':'off')}catch{}if(enabled)activate();else{stop();delete root.dataset.voice;try{ctx?.suspend()?.catch(()=>{})}catch{}ui()}}
 for(const b of [button,menuButton])b?.addEventListener('click',toggle);ui();
 function begin(){if(begun)return;begun=true;if(enabled)activate()}
 function setPhase(next){if(aborted||next===phase)return;phase=next;if(caption)caption.textContent=LINES[next]||'Resolving scene.';if(enabled&&!failed){cue(next);if(running())enqueue(next)}}
 function pause(){if(paused)return;paused=true;try{ctx?.suspend()?.catch(()=>{})}catch{}}
 function resume(){paused=false;if(enabled&&!failed){try{ctx?.resume()?.then(()=>{if(mustBeQuiet()){quietContext();return}ui();drain()}).catch(()=>{})}catch{}}}
 function finish(skipped=false){if(finished)return;finished=true;if(skipped){stop();delete root.dataset.voice;phase='ready';if(caption)caption.textContent=LINES.ready}else setPhase('ready');root.dataset.ready='true';ui()}
 function abort(){if(aborted)return;aborted=true;finished=true;fail();root.dataset.ready='true';if(caption)caption.textContent='Simulation unavailable.'}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else resume()});
 // Preference is remembered, but playback needs browser permission or a user gesture.
 return{begin,setPhase,finish,abort,pause,resume,get enabled(){return enabled}};
}
