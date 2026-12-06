import {timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
export const V1_ORIGIN='https://eckhard-besuden-v1.vercel.app';
export const BACKEND_ORIGIN='https://eckhard-besuden.vercel.app';
export function proxySecretOK(received,expected){
 if(typeof received!=='string'||typeof expected!=='string'||!/^[0-9a-f]{64}$/.test(received)||!/^[0-9a-f]{64}$/.test(expected))return false;
 return timingSafeEqual(Buffer.from(received,'hex'),Buffer.from(expected,'hex'))
}
export function trustedV1Proxy(headers,secret){
 return headers.host===new URL(BACKEND_ORIGIN).host&&headers['x-studio-proxy-origin']===V1_ORIGIN&&proxySecretOK(headers['x-studio-proxy-secret'],secret)
}
export function proxyClientHeaders(headers){
 const ip=headers['x-studio-proxy-client-ip'];return {...headers,'x-vercel-forwarded-for':typeof ip==='string'&&isIP(ip)?ip:''}
}
export const PROXY_GET=new Set(['session','owner-session','manage','atelier','events','events-admin']);
export const PROXY_POST=new Set(['login','logout','enrol-start','enrol-finish','device-unlock','event-write','invite-create','invite-rename','invite-delete','invite-link','invite-reissue','invite-enable','invite-reset','device-revoke','device-reset','devices-revoke-all','revoke','revoke_all']);
const allowedCookies=new Set(['__Host-besuden-session','__Host-besuden-owner-session','__Host-besuden-owner-key','__Host-besuden-device','__Host-besuden-enrol']);
export function proxyCookies(raw){
 if(typeof raw!=='string'||raw.length>8192)return '';
 return raw.split(';').map(s=>s.trim()).filter(s=>allowedCookies.has(s.split('=')[0])&&/^[A-Za-z0-9_-]+=[A-Za-z0-9_-]{1,128}$/.test(s)).join('; ')
}
