import {neon} from '@neondatabase/serverless';
import {readExhibitions,writeExhibition} from './event-service.mjs';
import {deviceState,enrollmentState,deviceAction,listDevices,ownerDeviceAction,disconnectDevice} from './device-access.mjs';
import {DEVICE_COOKIE,ENROL_COOKIE,namedCookie,getOwnerToken,getOwnerKey,ownerCookie,ownerKeyCookie,appendCookies,resolveBrowserSession} from './access-core.mjs';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {COOKIE,CODE,PIN,UUID,digest,newCode,newPin,pinDigest,pinCandidates,newToken,cookie,getToken,originOK,clientInfo,publicSession,allowedRole,approvedOrigin} from './access-core.mjs';
import {mayReadPrivateExhibitions,mayWriteSharedExhibition} from './event-core.mjs';
const DAY=86400,ORIGIN=process.env.STUDIO_ACCESS_ORIGIN;
const origins=new Set([ORIGIN,...String(process.env.STUDIO_ACCESS_ALIASES||'').split(',').map(x=>x.trim()).filter(Boolean)]);
const sessionCondition="revoked_at IS NULL AND expires_at>now() AND last_seen>now()-CASE WHEN role='owner' THEN interval '2 hours' ELSE interval '90 days' END AND (device_id IS NULL OR EXISTS(SELECT 1 FROM studio_access.connected_devices d WHERE d.id=studio_access.sessions.device_id AND d.revoked_at IS NULL AND d.expires_at>now()))";
const activeOwner="SELECT id FROM studio_access.sessions WHERE token_hash=$1 AND role='owner' AND "+sessionCondition+" FOR UPDATE";
function safeHeaders(res){res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY')}
function reply(res,status,data){return res.status(status).json(data)}
function redirect(res,url){res.statusCode=303;res.setHeader('Location',url);return res.end()}
function error(res,status,message){return reply(res,status,{error:message})}
function bodyOf(req){
 if(Number(req.headers['content-length']||0)>4096)return null;
 let b=req.body;try{if(typeof b==='string')b=JSON.parse(b)}catch{return null}
 return b&&typeof b==='object'&&!Array.isArray(b)?b:null;
}
async function session(sql,hash,info){
 if(!hash)return null;
 const rows=await sql.query('SELECT id,role,rank,gallery_id,expires_at,last_seen,device_id FROM studio_access.sessions WHERE token_hash=$1 AND '+sessionCondition,[hash]);
 const row=rows[0];if(!row)return null;
 if(Date.now()-new Date(row.last_seen).getTime()>600000){
  const touch=await sql.query('UPDATE studio_access.sessions SET last_seen=now(),network_prefix=$2,network_seen_at=now() WHERE token_hash=$1 AND '+sessionCondition+' RETURNING id',[hash,info.network]);
  if(!touch.length)return null;
  if(row.device_id)await sql.query('UPDATE studio_access.connected_devices SET last_seen=now(),network_prefix=$2,network_seen_at=now() WHERE id=$1 AND revoked_at IS NULL',[row.device_id,info.network]);
 }
 return row;
}
async function rememberedOwner(req,sql){
 const key=getOwnerKey(req.headers.cookie);
 if(!key)return false;
 const rows=await sql.query("SELECT 1 FROM studio_access.config WHERE singleton AND owner_link_hash=$1 AND owner_pin_hash IS NOT NULL",[digest(key)]);
 return rows.length>0
}
async function browserSession(req,res,sql,info,ownerOnly=false){
 const found=await resolveBrowserSession(req.headers.cookie,token=>session(sql,digest(token),info),{ownerOnly});
 if(found.migrate){
  const remaining=Math.max(0,Math.min(8*3600,Math.floor((Date.parse(found.row.expires_at)-Date.now())/1000)));
  // Do not clear the original cookie here: a simultaneous enrollment may
  // already be replacing it with an artist session.
  if(remaining>0)appendCookies(res,ownerCookie(found.token,remaining))
 }
 return {...found,hash:found.token?digest(found.token):''}
}
async function login(req,res,sql,b,info){
 const recovery=b.role==='owner'&&b.recovery===true&&typeof b.code==='string'&&CODE.test(b.code);
 const explicit=typeof b.linkKey==='string'&&b.linkKey!=='';
 const link=explicit?b.linkKey:getOwnerKey(req.headers.cookie);
 const pinMode=b.role==='owner'&&typeof link==='string'&&CODE.test(link)&&typeof b.code==='string'&&PIN.test(b.code)&&!b.recovery;
 if(!recovery&&!pinMode){
  return error(res,401,b.recovery?'Bitte den ursprünglichen 64-stelligen Wiederherstellungscode eingeben.':'Öffne deinen persönlichen Verwaltungslink und gib deine vierstellige PIN ein.')
 }
 const subject=digest(info.network||'unknown'),scope=recovery?'owner-recovery':'owner-login';
 const rate=await sql.query("INSERT INTO studio_access.rate_limits(scope,subject,window_no,attempts) VALUES($1,$2,floor(extract(epoch from now())/600)::bigint,1) ON CONFLICT(scope,subject,window_no) DO UPDATE SET attempts=studio_access.rate_limits.attempts+1 WHERE studio_access.rate_limits.attempts<15 RETURNING attempts",[scope,subject]);
 if(!rate.length){res.setHeader('Retry-After','600');return error(res,429,'Zu viele Versuche. Bitte in zehn Minuten erneut versuchen.')}
 const token=newToken(),maxAge=8*3600;
 let row,remembered=false;
 if(recovery){
  const rows=await sql.query("WITH cfg AS MATERIALIZED (SELECT * FROM studio_access.config WHERE singleton FOR UPDATE), issued AS (INSERT INTO studio_access.sessions(token_hash,role,rank,gallery_id,device,browser,network_prefix,network_seen_at,expires_at) SELECT $2,'owner',1,NULL,$3,$4,$5,now(),now()+($6::bigint * interval '1 second') FROM cfg WHERE owner_hash=$1 RETURNING id,role,rank,expires_at), audit AS (INSERT INTO studio_access.audit(event,target_session) SELECT 'session_created',id FROM issued) SELECT * FROM issued",[digest(b.code),digest(token),info.device,info.browser,info.network,maxAge]);
  row=rows[0];
  if(!row)return error(res,401,'Wiederherstellungscode ungültig. Verwende den ursprünglichen persönlichen Verwaltungslink mit deiner PIN.');
  remembered=await rememberedOwner(req,sql)
 }else{
  // A correct login must not consume one of the five daily PIN failure slots.
  // The config lock serializes checks and upgrades across V1 and Studio.
  const p=await pinCandidates(pinDigest('owner',link,b.code));
  const rows=await sql.query("WITH cfg AS MATERIALIZED (SELECT owner_link_hash,owner_pin_hash,owner_pin_version FROM studio_access.config WHERE singleton FOR UPDATE), candidate AS MATERIALIZED (SELECT ((owner_pin_version=1 AND owner_pin_hash=$2) OR (owner_pin_version=2 AND owner_pin_hash=$3)) AS matched FROM cfg WHERE owner_link_hash=$1 AND owner_pin_hash IS NOT NULL), admitted AS MATERIALIZED (SELECT matched FROM candidate WHERE COALESCE((SELECT attempts FROM studio_access.rate_limits WHERE scope='pin-owner-fail-v2' AND subject=$1 AND window_no=floor(extract(epoch from now())/86400)::bigint),0)<5), failed AS (INSERT INTO studio_access.rate_limits(scope,subject,window_no,attempts) SELECT 'pin-owner-fail-v2',$1,floor(extract(epoch from now())/86400)::bigint,1 FROM admitted WHERE NOT matched ON CONFLICT(scope,subject,window_no) DO UPDATE SET attempts=studio_access.rate_limits.attempts+1 WHERE studio_access.rate_limits.attempts<5 RETURNING attempts), upgraded AS (UPDATE studio_access.config SET owner_pin_hash=$3,owner_pin_version=2 WHERE singleton AND EXISTS(SELECT 1 FROM admitted WHERE matched) RETURNING singleton), issued AS (INSERT INTO studio_access.sessions(token_hash,role,rank,gallery_id,device,browser,network_prefix,network_seen_at,expires_at) SELECT $4,'owner',1,NULL,$5,$6,$7,now(),now()+($8::bigint * interval '1 second') FROM upgraded RETURNING id,role,rank,expires_at), audit AS (INSERT INTO studio_access.audit(event,target_session) SELECT 'session_created',id FROM issued) SELECT (SELECT jsonb_build_object('role',role,'expires_at',expires_at) FROM issued) AS session,EXISTS(SELECT 1 FROM candidate) AS valid_link,EXISTS(SELECT 1 FROM admitted) AS allowed",[digest(link),p.legacy,p.strong,digest(token),info.device,info.browser,info.network,maxAge]);
  const result=rows[0];
  if(result?.valid_link&&!result.allowed)return error(res,429,'Zu viele falsche PINs. Verwende deinen Wiederherstellungscode oder versuche es morgen erneut.');
  row=result?.session;
  if(!row)return error(res,401,'PIN oder persönlicher Verwaltungslink ungültig.');
  remembered=true;appendCookies(res,ownerKeyCookie(link,365*DAY))
 }
 appendCookies(res,ownerCookie(token,maxAge));
 return reply(res,200,{...publicSession(row),ownerRemembered:remembered})
}
async function ownerState(sql,hash,origin){
 // Only owner sessions can read device metadata.
 const valid=await sql.query('SELECT id FROM studio_access.sessions WHERE token_hash=$1 AND role=\'owner\' AND '+sessionCondition,[hash]);
 if(!valid.length)return null;
 const rows=await sql.query('SELECT enabled,(artist_hash IS NOT NULL AND artist_pin_hash IS NOT NULL) AS has_code,revision::text,updated_at FROM studio_access.config WHERE singleton');
 const devices=await sql.query("SELECT id,device_id,gallery_id,rank,device,browser,created_at,last_seen,expires_at,revoked_at,CASE WHEN network_seen_at>now()-interval '30 days' THEN network_prefix ELSE NULL END AS network_prefix,revoked_at IS NULL AND expires_at>now() AND last_seen>now()-interval '90 days' AS active FROM studio_access.sessions WHERE role='artist' ORDER BY (revoked_at IS NULL AND expires_at>now() AND last_seen>now()-interval '90 days') DESC,last_seen DESC LIMIT 100");
 return {...rows[0],devices:devices.filter(d=>!d.device_id),...await listDevices(sql),invite:'https://eckhard-besuden-v1.vercel.app/'};
}
async function ownerChange(sql,hash,op,b,res){
 if(!hash)return error(res,401,'Bitte anmelden.');
 if(['invite-create','invite-rename','invite-delete','invite-link','invite-reissue','invite-enable','invite-reset','device-revoke','device-reset','devices-revoke-all'].includes(op))return await ownerDeviceAction(sql,hash,activeOwner,op,b,res);
 if(op==='revoke'||op==='revoke_all'){
  if(op==='revoke'&&(typeof b.id!=='string'||!UUID.test(b.id)))return error(res,400,'Ungültiges Gerät.');
  const rows=await sql.query('WITH actor AS MATERIALIZED ('+activeOwner+"), changed AS (UPDATE studio_access.sessions SET revoked_at=now() WHERE role='artist' AND revoked_at IS NULL AND ($2::uuid IS NULL OR id=$2) AND EXISTS(SELECT 1 FROM actor) RETURNING id), audit AS (INSERT INTO studio_access.audit(event,actor_session,target_session) SELECT 'session_revoked',actor.id,changed.id FROM actor CROSS JOIN changed) SELECT count(*)::int AS count FROM changed",[hash,op==='revoke'?b.id:null]);
  return reply(res,200,{count:rows[0]?.count||0});
 }
 return error(res,404,'Unbekannte Aktion.');
}
export async function handle(req,res){
 safeHeaders(res);
 if(!ORIGIN||!process.env.STUDIO_ACCESS_DATABASE_URL)return error(res,503,'Zugang noch nicht eingerichtet.');
 // A single fixed production origin; deployment aliases are not enrolment origins.
 const origin=approvedOrigin(req.headers.host,origins);
 if(!origin)return error(res,403,'Bitte die offizielle Studio-Adresse verwenden.');
 const sql=neon(process.env.STUDIO_ACCESS_DATABASE_URL);
 const op=typeof req.query?.op==='string'?req.query.op:'';
 const info=clientInfo(req.headers);
 try{
  if(req.method==='GET'){
   if(!['session','owner-session','manage','atelier','events','events-admin'].includes(op))return error(res,404,'Unbekannte Aktion.');
   if(op==='events')return reply(res,200,{events:await readExhibitions(sql,false)});
   const {row,hash}=await browserSession(req,res,sql,info,op==='manage'||op==='owner-session'||op==='events-admin');
   if(op==='owner-session')return reply(res,200,{...publicSession(row),ownerRemembered:await rememberedOwner(req,sql)});
   if(op==='session')return reply(res,200,{...publicSession(row),...(!row?{...await deviceState(req,sql),ownerRemembered:await rememberedOwner(req,sql)}:{}),enrolling:await enrollmentState(req,sql)});
   if(op==='events-admin'){if(!row)return error(res,401,'Bitte anmelden.');if(!mayReadPrivateExhibitions(row))return error(res,403,'Nur der Verwalter darf private Ausstellungstermine ansehen.');return reply(res,200,{events:await readExhibitions(sql,true)})}
   if(op==='manage'){
    if(row?.role!=='owner')return error(res,401,'Bitte als Verwalter anmelden.');
    const state=await ownerState(sql,hash,origin);return state?reply(res,200,state):error(res,401,'Bitte erneut anmelden.');
   }
   if(!row){if(await rememberedOwner(req,sql))return redirect(res,'/zugang/');return redirect(res,origin==='https://eckhard-besuden.vercel.app'||origin==='https://eckhard-besuden-v1.vercel.app'?'/#studio-verbinden':'/einladung/')}
   const page=await readFile(join(process.cwd(),'studio/index.html'),'utf8');
   res.setHeader('Content-Type','text/html; charset=utf-8');
   res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; object-src 'none'; base-uri 'self'");
   return res.status(200).send(page.replace('<html lang="de">','<html lang="de" data-access-pilot="true">'));
  }
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return error(res,405,'Methode nicht erlaubt.')}
  if(!originOK(req.headers,origin))return error(res,403,'Unzulässige Anfrage.');
  const b=bodyOf(req);if(!b)return error(res,400,'Ungültige Anfrage.');
  if(op==='login')return await login(req,res,sql,b,clientInfo(req.headers,b.device));
  if(['enrol-start','enrol-finish','device-unlock'].includes(op)){
   // Migrate a legacy owner cookie before a test device overwrites the artist slot.
   await browserSession(req,res,sql,info,true);
   return await deviceAction(req,res,sql,op,b,clientInfo(req.headers,b.device))
  }
  if(op==='logout'){
   const raw=req.headers.cookie,dedicated=getOwnerToken(raw),ordinary=getToken(raw);
   const role=allowedRole(b.role)?b.role:(await browserSession(req,res,sql,info)).row?.role||'artist';
   if(role==='owner'){
    const tokens=[...new Set([dedicated,ordinary].filter(Boolean).map(digest))];
    if(tokens.length)await sql.query("UPDATE studio_access.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE role='owner' AND token_hash=ANY($1::text[])",[tokens]);
    // Retain the trusted browser's key for the next PIN unlock, unless
    // explicitly asked to forget it. Artist credentials are independent.
    appendCookies(res,ownerCookie('',0));
    if(b.disconnect===true)appendCookies(res,ownerKeyCookie('',0));
    if(ordinary){const legacy=await sql.query("SELECT 1 FROM studio_access.sessions WHERE token_hash=$1 AND role='owner'",[digest(ordinary)]);if(legacy.length)appendCookies(res,cookie('',0))}
   }else{
    if(ordinary)await sql.query("UPDATE studio_access.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE role='artist' AND token_hash=$1",[digest(ordinary)]);
    if(b.disconnect===true){await disconnectDevice(req,sql);appendCookies(res,namedCookie(DEVICE_COOKIE,'',0),namedCookie(ENROL_COOKIE,'',0))}
    appendCookies(res,cookie('',0))
   }
   return reply(res,200,{ok:true});
  }
  const {row,hash}=await browserSession(req,res,sql,info,op!=='event-write');
  if(op==='event-write'){
   if(!row)return error(res,401,'Bitte erneut anmelden.');
   if(!mayWriteSharedExhibition(row))return error(res,403,'Nur der Verwalter darf gemeinsame Ausstellungstermine ändern.');
   const result=await writeExhibition(sql,hash,sessionCondition,b);return reply(res,result.status,result.error?{error:result.error}:{event:result.event});
  }
  if(row?.role!=='owner')return error(res,403,'Nur der Verwalter kann Zugänge ändern.');
  return await ownerChange(sql,hash,op,b,res);
 }catch(e){
  // Do not log request bodies, cookies, credentials, SQL values or driver errors.
  console.error('Studio access operation failed',op,typeof e?.code==='string'&&/^[A-Z0-9_]{2,32}$/.test(e.code)?e.code:'internal');
  return error(res,503,'Zugang derzeit nicht verfügbar. Bitte erneut versuchen.');
 }
}
