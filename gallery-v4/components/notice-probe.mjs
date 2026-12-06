// Temporary evidence-only scanner: JPEG luminance DC thumbnails, no asset changes.
const ref=[254,254,254,254,254,255,254,254,254,254,254,254,254,254,254,254,254,254,254,254,254,254,254,254,255,255,254,254,255,254,254,254,255,255,255,255,255,254,254,254,254,254,254,254,253,254,253,255,255,255,255,255,255,255,255,255,255,255,254,254,254,177,181,194,187,203,195,205,212,184,195,182,204,188,203,213,255,254,254,254,254,231,231,223,234,232,233,237,211,230,222,195,234,228,229,234,255,255,255,254,254,246,254,254,255,254,251,235,254,254,254,254,254,254,254,254,254,255,255,254,254,189,164,196,165,170,216,162,162,212,151,190,162,157,156,171,162,226,255,254,254,254,255,255,255,255,255,255,255,255,241,255,253,223,255,255,255,255,255,255,254,232,213,221,216,217,223,227,228,219,240,201,218,208,224,219,225,224,208,241,254,212,219,202,222,211,208,207,215,208,227,200,198,203,186,155,214,192,214,227,254,255,255,255,255,255,254,254,255,255,255,255,255,255,255,255,255,255,255,255,254,242,235,223,215,235,237,210,211,235,239,243,215,240,238,254,255,255,255,255,254,215,204,198,201,190,212,182,177,185,202,186,178,186,184,254,255,255,255,255,254,254,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,254,254,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,254,254,254,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255,255];
function ht(count,values){const tab={};let code=0,k=0;for(let n=1;n<=16;n++){for(let i=0;i<count[n-1];i++)tab[n+':'+(code++)]=values[k++];code<<=1}return tab;}
export function noticeScore(a){
 try{
 let p=2,w,h,cs=[],q={},tables={},scan=0;
 const u16=i=>a[i]*256+a[i+1];
 while(p<a.length){if(a[p++]!==255)return null;const m=a[p++],len=u16(p),end=p+len;let s=p+2;p=end;
  if(m===219){while(s<end){const id=a[s++];if(id>15)return null;q[id]=a[s];s+=64;}}
  else if(m===192){h=u16(s+1);w=u16(s+3);for(let i=0;i<a[s+5];i++){const k=s+6+3*i;cs.push({id:a[k],h:a[k+1]>>4,v:a[k+1]&15,q:a[k+2],dc:0});}}
  else if(m===196){while(s<end){const id=a[s++],count=Array.from(a.subarray(s,s+16));s+=16;const n=count.reduce((a,b)=>a+b,0);tables[id]=ht(count,Array.from(a.subarray(s,s+n)));s+=n;}}
  else if(m===218){for(let i=0;i<a[s];i++){const c=cs.find(x=>x.id===a[s+1+i*2]);if(!c)return null;c.d=a[s+2+i*2]>>4;c.ac=a[s+2+i*2]&15;}scan=end;break;}
 }
 if(!scan||!w||!h||Math.abs(w/h-1.24)>.12||!cs.length||w*h>8e6)return null;
 const hm=Math.max(...cs.map(c=>c.h)),vm=Math.max(...cs.map(c=>c.v)),mw=Math.ceil(w/(8*hm)),mh=Math.ceil(h/(8*vm)),Y=cs[0],stride=mw*Y.h,grid=new Float64Array(stride*mh*Y.v);
 let pos=scan,bits=0,b=0;
 function bit(){if(!bits){b=a[pos++];if(b===255&&a[pos++]!==0)throw Error('marker');if(b===undefined)throw Error('eof');bits=8;}return(b>>--bits)&1}
 function huff(t){let c=0;for(let n=1;n<=16;n++){c=c*2+bit();let v=t[n+':'+c];if(v!==undefined)return v;}throw Error('huff')}
 function val(n){if(!n)return 0;let v=0;for(let i=0;i<n;i++)v=v*2+bit();return v<2**(n-1)?v-2**n+1:v;}
 for(let my=0;my<mh;my++)for(let mx=0;mx<mw;mx++)for(const c of cs)for(let y=0;y<c.v;y++)for(let x=0;x<c.h;x++){
  c.dc+=val(huff(tables[c.d]));
  if(c===Y)grid[(my*c.v+y)*stride+mx*c.h+x]=Math.max(0,Math.min(255,128+c.dc*q[c.q]/8));
  let k=1;while(k<64){const rs=huff(tables[16+c.ac]);if(!rs)break;if(rs===240){k+=16;continue;}k+=(rs>>4)+1;val(rs&15);}
 }
 const scores=[];for(let oy of [-.018,0,.018])for(let ox of [-.018,0,.018]){
  let err=0,avg=0;
  for(let y=0;y<16;y++)for(let x=0;x<20;x++){let sum=0;for(let i=0;i<5;i++)for(let k=0;k<5;k++){
   const xx=Math.max(0,Math.min(w-1,((x+(i+.5)/5)/20+ox)*w)),yy=Math.max(0,Math.min(h-1,((y+(k+.5)/5)/16+oy)*h));
   sum+=grid[Math.floor(yy*Y.v/(vm*8))*stride+Math.floor(xx*Y.h/(hm*8))];
  }const v=sum/25;err+=Math.abs(v-ref[y*20+x]);avg+=v;}
  scores.push({error:err/320,mean:avg/320});
 }
 return scores.sort((a,b)=>a.error-b.error)[0];
 }catch{return null;}
}
