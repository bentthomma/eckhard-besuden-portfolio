import {createHash,createHmac,randomBytes,randomInt,scrypt} from 'node:crypto';
import {isIP} from 'node:net';
export const COOKIE='__Host-besuden-session';
export const CODE=/^[0-9a-f]{64}$/;
export const TOKEN=/^[A-Za-z0-9_-]{43}$/;
export const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const digest=v=>createHash('sha256').update(v,'utf8').digest('hex');
export const newCode=()=>randomBytes(32).toString('hex');
export const PIN=/^[0-9]{4}$/;
export const newPin=()=>String(randomInt(10000)).padStart(4,'0');
export function pinDigest(role,key,pin){if(!allowedRole(role)||!CODE.test(key)||!PIN.test(pin))throw Error('Invalid PIN credential');return digest('besuden:'+role+':'+key+':'+pin)}
export const newToken=()=>randomBytes(32).toString('base64url');
export function cookie(token,maxAge){
 if(token&&!TOKEN.test(token))throw Error('Invalid session token');
 if(!Number.isSafeInteger(maxAge)||maxAge<0)throw Error('Invalid cookie lifetime');
 return COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;
}
export function getToken(raw){
 if(typeof raw!=='string'||raw.length>8192)return '';
 const values=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'=')).map(x=>x.slice(COOKIE.length+1));
 return values.length===1&&TOKEN.test(values[0])?values[0]:'';
}
export function originOK(headers,origin){
 return typeof origin==='string'&&origin.startsWith('https://')&&headers.origin===origin&&
  (!headers['sec-fetch-site']||headers['sec-fetch-site']==='same-origin')&&
  /^application\/json(?:;|$)/i.test(String(headers['content-type']||''));
}
export function networkPrefix(raw){
 let ip=typeof raw==='string'?raw.trim():'';
 if(ip.startsWith('::ffff:')&&isIP(ip.slice(7))===4)ip=ip.slice(7);
 if(isIP(ip)===4)return ip.split('.').slice(0,3).join('.')+'.0/24';
 if(isIP(ip)===6&&!ip.includes('.')){
  const parts=ip.split('::'),left=parts[0]?parts[0].split(':'):[],right=parts.length>1&&parts[1]?parts[1].split(':'):[];
  const all=parts.length===2?[...left,...Array(8-left.length-right.length).fill('0'),...right]:left;
  if(all.length===8)return all.slice(0,4).map(x=>parseInt(x,16).toString(16)).join(':')+'::/64';
 }
 return null;
}
export function clientInfo(headers,name){
 const ua=String(headers['user-agent']||'').slice(0,512);
 const os=/iPhone|iPad/i.test(ua)?'iPhone / iPad':/Android/i.test(ua)?'Android':/Windows/i.test(ua)?'Windows':/Macintosh|Mac OS/i.test(ua)?'Mac':/Linux/i.test(ua)?'Linux':'Unbekanntes Gerät';
 const browser=/Edg(?:A|iOS)?\//.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Browser';
 const device=typeof name==='string'?name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim().slice(0,60):'';
 return {device:device?device+' · '+os:os,browser,network:networkPrefix(headers['x-vercel-forwarded-for'])};
}
export function publicSession(row){return row?{authenticated:true,role:row.role,rank:row.rank??(row.role==='owner'?1:null),galleryId:row.gallery_id??null,expiresAt:row.expires_at}:{authenticated:false}}
export const allowedRole=x=>x==='owner'||x==='artist';

export const DEVICE_COOKIE='__Host-besuden-device';
export const ENROL_COOKIE='__Host-besuden-enrol';
export function namedToken(raw,name){
 if(typeof raw!=='string'||raw.length>8192||![DEVICE_COOKIE,ENROL_COOKIE].includes(name))return '';
 const values=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'=')).map(x=>x.slice(name.length+1));
 return values.length===1&&TOKEN.test(values[0])?values[0]:'';
}
export function namedCookie(name,token,maxAge){
 if(![DEVICE_COOKIE,ENROL_COOKIE].includes(name)||token&&!TOKEN.test(token)||!Number.isSafeInteger(maxAge)||maxAge<0)throw Error('Invalid device cookie');
 return name+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+maxAge;
}
export function invitationPinHash(key,pin){return pinDigest('artist',key,pin)}
export function devicePinHash(key,pin){
 if(!TOKEN.test(key)||!PIN.test(pin))throw Error('Invalid device PIN');
 return digest('besuden:device:'+key+':'+pin);
}
export function personName(name){
 const s=typeof name==='string'?name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}]/gu,'').trim():'';
 if(!s||s.length>100)throw Error('Bitte einen Namen eingeben.');return s;
}

export function deriveInvitationKey(seed,secret=process.env.STUDIO_INVITATION_SECRET){
 if(typeof seed!=='string'||!CODE.test(seed)||typeof secret!=='string'||!CODE.test(secret))throw Error('Einladungsverwaltung nicht verfügbar.');
 return createHmac('sha256',Buffer.from(secret,'hex')).update('besuden-invitation-v1:'+seed).digest('hex')
}

// PIN version 2: keyed pre-hash plus memory-hard KDF. The legacy digest
// already binds the PIN to an independent high-entropy invitation/device key.
export async function hardenPin(legacy,secret=process.env.STUDIO_PIN_PEPPER){
 if(typeof legacy!=='string'||!CODE.test(legacy)||typeof secret!=='string'||!CODE.test(secret))throw Error('PIN verification unavailable.');
 const input=createHmac('sha256',Buffer.from(secret,'hex')).update('besuden-pin-v2:'+legacy).digest();
 return await new Promise((resolve,reject)=>scrypt(input,Buffer.from(legacy,'hex'),32,{N:32768,r:8,p:3,maxmem:64*1024*1024},(e,key)=>e?reject(e):resolve(key.toString('hex'))))
}
export async function pinCandidates(legacy){return {legacy,strong:await hardenPin(legacy)}}

// Separate administrator authentication from an enrolled artist's browser.
export const OWNER_COOKIE='__Host-besuden-owner-session';
export const OWNER_KEY_COOKIE='__Host-besuden-owner-key';
function readPrivateCookie(raw,name,pattern){
 if(typeof raw!=='string'||raw.length>8192)return '';
 const matches=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'=')).map(x=>x.slice(name.length+1));
 return matches.length===1&&pattern.test(matches[0])?matches[0]:''
}
export const getOwnerToken=raw=>readPrivateCookie(raw,OWNER_COOKIE,TOKEN);
export const getOwnerKey=raw=>readPrivateCookie(raw,OWNER_KEY_COOKIE,CODE);
function privateCookie(name,value,age,pattern){
 if(value&&!pattern.test(value)||!Number.isSafeInteger(age)||age<0)throw Error('Invalid private cookie');
 return name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age
}
export const ownerCookie=(token,age)=>privateCookie(OWNER_COOKIE,token,age,TOKEN);
export const ownerKeyCookie=(key,age)=>privateCookie(OWNER_KEY_COOKIE,key,age,CODE);
export function appendCookies(res,...values){
 const existing=res.getHeader('Set-Cookie');
 const all=Array.isArray(existing)?existing:existing?[existing]:[];
 res.setHeader('Set-Cookie',[...all,...values])
}
// The session's actual database role, never its cookie name alone, grants access.
export async function resolveBrowserSession(raw,lookup,{ownerOnly=false}={}){
 const dedicated=getOwnerToken(raw),ordinary=getToken(raw);
 if(dedicated){
  const row=await lookup(dedicated);
  if(row?.role==='owner')return {row,token:dedicated,migrate:false}
 }
 if(ordinary&&ordinary!==dedicated){
  const row=await lookup(ordinary);
  if(row?.role==='owner')return {row,token:ordinary,migrate:true};
  if(!ownerOnly&&row?.role==='artist')return {row,token:ordinary,migrate:false}
 }
 return {row:null,token:'',migrate:false}
}

export function approvedOrigin(host,origins){
 if(typeof host!=='string')return undefined;
 for(const value of origins){
  if(typeof value!=='string')continue;
  try{const u=new URL(value);if(u.protocol==='https:'&&u.origin===value&&u.host===host)return value}catch{}
 }
 return undefined
}
