// Genesis V4.2. Every page load reconstructs the actual color-managed scene.
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const phase=(t,a,b)=>ease((t-a)/(b-a));
export const GENESIS_END=6400, REDUCED_GENESIS_END=1350;
// Leave headroom below the framebuffer-copy hard limit for rounding and GPU memory.
export const GENESIS_RENDER_PIXELS=8000000;
export function genesisRenderRatio(width,height,requested,maxTextureSize=8192){
 if(!(width>0&&height>0&&requested>0))return 1;
 const edge=Math.max(1,maxTextureSize-2);
 return Math.min(requested,edge/width,edge/height,Math.sqrt(GENESIS_RENDER_PIXELS/(width*height)));
}
export function genesisState(elapsed,reduced=false){
 if(reduced){const t=clamp(elapsed,0,REDUCED_GENESIS_END);return{coverage:0,fine:0,micro:0,exact:phase(t,300,900),title:1-phase(t,300,760),subtitle:1-phase(t,300,650),dock:phase(t,900,1100),top:phase(t,960,1220),hint:phase(t,1100,1350),phase:t<300?'seed':t<900?'resolve':t<1350?'interface':'done',done:t>=REDUCED_GENESIS_END}}
 const t=clamp(elapsed,0,GENESIS_END);
 return {coverage:.012+1.058*phase(t,800,3720),fine:phase(t,3450,4510),micro:phase(t,4250,5100),exact:phase(t,4950,5600),
 title:1-phase(t,1400,2450),subtitle:1-phase(t,800,1750),dock:phase(t,5600,6040),top:phase(t,5680,6230),hint:phase(t,6040,6400),
 phase:t<1000?'seed':t<3720?'construct':t<5600?'resolve':t<6400?'interface':'done',done:t>=GENESIS_END};
}
export function galleryIntro({stage,request,reduced,audio,onFinish=()=>{}}){
 const root=document.getElementById('gallery-intro'),title=document.getElementById('intro-title'),subtitle=document.getElementById('genesis-caption'),body=document.documentElement,status=document.getElementById('genesis-status'),progress=document.getElementById('genesis-progress'),skip=document.getElementById('genesis-skip');
 let active=true,start=null,pausedAt=null,state=genesisState(0,reduced.matches),lastPhase='',fallback=false,blocked=[];
 function themeReady(){document.querySelector('meta[name="theme-color"]')?.setAttribute('content','#f0efeb')}
 function finish(){if(!active)return;active=false;themeReady();root.hidden=true;delete root.dataset.renderMode;root.style.removeProperty('--genesis-black');for(const [element,wasInert] of blocked)element.inert=wasInert;blocked=[];body.classList.remove('gallery-intro-running');for(const key of ['dock','top','hint']){body.style.removeProperty('--intro-'+key);delete body.dataset['genesis'+key[0].toUpperCase()+key.slice(1)]}
 body.dataset.intro='done';body.dataset.introProgress='1.0000';skip.hidden=true;document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motionChange);skip.removeEventListener('click',finish);audio?.finish(!state.done);onFinish();request()}
 function visibility(){if(document.hidden){pausedAt=performance.now();audio?.pause()}else{if(pausedAt!==null&&start!==null)start+=performance.now()-pausedAt;pausedAt=null;audio?.resume();request()}}
 function motionChange(){if(start!==null&&active){start=performance.now();state=genesisState(0,reduced.matches);request()}}
 function begin(now){if(!active||start!==null)return;start=now;audio?.begin();root.hidden=false;skip.hidden=false;blocked=[stage,document.querySelector('.top'),document.getElementById('gallery-pill')].filter(Boolean).map(element=>[element,element.inert]);for(const [element] of blocked)element.inert=true;body.classList.add('gallery-intro-running');skip.addEventListener('click',finish);document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',motionChange)}
 function frame(now){if(!active||start===null)return false;state=genesisState(now-start,reduced.matches);if(state.done){finish();return false}
 if(fallback)root.style.setProperty('--genesis-black',String(1-state.exact));title.style.opacity=String(state.title);subtitle.style.opacity=String(state.subtitle);for(const key of ['dock','top','hint']){body.style.setProperty('--intro-'+key,String(state[key]));body.dataset['genesis'+key[0].toUpperCase()+key.slice(1)]=state[key]>0?'visible':'hidden'}
 if(lastPhase!==state.phase){lastPhase=state.phase;const labels={seed:'INITIALIZING ENVIRONMENT',construct:'CONSTRUCTING GALLERY',resolve:'RESOLVING ENVIRONMENT',interface:'CALIBRATING INTERFACE'};status.textContent=labels[state.phase];if(state.phase==='construct'||state.phase==='interface')audio?.setPhase(state.phase)}
 const q=Math.min(1,(now-start)/(reduced.matches?REDUCED_GENESIS_END:GENESIS_END));progress.style.transform='scaleX('+q+')';document.getElementById('genesis-percent').textContent=String(Math.floor(q*100)).padStart(2,'0')+'%';root.dataset.phase=state.phase;body.dataset.intro=state.phase;body.dataset.introProgress=q.toFixed(4);return true}
 function enableFallback(){fallback=true;root.dataset.renderMode='fade';root.style.setProperty('--genesis-black',String(1-state.exact));request()}
 return{begin,frame,finish,enableFallback,get active(){return active},get state(){return state}};
}
// Material reveal is no longer needed. Keep the identity wrapper for the
// artwork crossfade/material construction API; no persistent shader overhead.
export function revealMaterial(material){return material}

// Temporary screen-space GPU pass. Copy the already color-managed default
// framebuffer; do not apply a second tone mapping or sRGB conversion.
// The snapshot is recaptured only when the real scene changes or resizes.
export function createGenesisPass({T,renderer}){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),geometry=new T.PlaneGeometry(2,2),size=new T.Vector2();
 let texture=null,disposed=false,captures=0;
 const u={snapshot:{value:null},resolution:{value:new T.Vector2()},density:{value:1},coverage:{value:.012},fine:{value:0},micro:{value:0},exact:{value:0}};
 const material=new T.ShaderMaterial({uniforms:u,toneMapped:false,depthTest:false,depthWrite:false,vertexShader:`
 void main(){gl_Position=vec4(position.xy,0.0,1.0);}
 `,fragmentShader:`
 uniform sampler2D snapshot;
 uniform vec2 resolution;
 uniform float density,coverage,fine,micro,exact;
 float rank(vec2 p){vec3 p3=fract(vec3(p.xyx)*0.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 vec2 centerOf(vec2 p,float cell){return clamp((floor(p/cell)+0.5)*cell,vec2(0.5),resolution-0.5);}
 vec3 samplePixel(vec2 p,float cell){return texture2D(snapshot,centerOf(p,cell)/resolution).rgb;}
 void main(){
  vec2 p=gl_FragCoord.xy;float cell=max(8.0,26.0*density);vec2 index=floor(p/cell);float r=rank(index+vec2(17.0,39.0));
  float open=smoothstep(r-0.014,r+0.085,coverage);
  float visible=smoothstep(r-0.006,r+0.004,coverage);
  vec2 delta=abs(mod(p,cell)-cell*0.5);
  float radius=mix(max(0.75,density*0.7),cell*0.5+0.75,open);
  float square=1.0-smoothstep(radius-0.5,radius+0.5,max(delta.x,delta.y));
  vec3 coarse=samplePixel(p,cell)*visible*square;
  vec3 result=mix(coarse,samplePixel(p,max(2.0,8.0*density)),fine);
  result=mix(result,samplePixel(p,max(1.0,2.0*density)),micro);
  result=mix(result,texture2D(snapshot,p/resolution).rgb,exact);
  gl_FragColor=vec4(result,1.0);
 }`});
 const quad=new T.Mesh(geometry,material);quad.frustumCulled=false;scene.add(quad);
 function draw(renderScene,state,refresh=false){
  if(disposed)throw Error('Genesis pass disposed');
  renderer.getDrawingBufferSize(size);const w=size.x,h=size.y;
  if(w<1||h<1||w*h>12000000)throw Error('Genesis framebuffer outside temporary texture budget');
  if(!texture||texture.image.width!==w||texture.image.height!==h){
   texture?.dispose();texture=new T.FramebufferTexture(w,h);texture.colorSpace=T.NoColorSpace;texture.minFilter=T.NearestFilter;texture.magFilter=T.NearestFilter;texture.generateMipmaps=false;u.snapshot.value=texture;refresh=true;
  }
  if(refresh){renderScene();renderer.copyFramebufferToTexture(texture);captures++}
  u.resolution.value.set(w,h);u.density.value=renderer.getPixelRatio();u.coverage.value=state.coverage;u.fine.value=state.fine;u.micro.value=state.micro;u.exact.value=state.exact;
  renderer.render(scene,camera);
 }
 function dispose(){if(disposed)return;disposed=true;texture?.dispose();texture=null;u.snapshot.value=null;geometry.dispose();material.dispose()}
 return{draw,dispose,get captures(){return captures}};
}
