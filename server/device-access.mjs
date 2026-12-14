import {CODE,PIN,UUID,digest,newCode,newToken,deriveInvitationKey,invitationPinHash,devicePinHash,hardenPin,pinCandidates,personName,DEVICE_COOKIE,ENROL_COOKIE,namedToken,namedCookie,cookie,appendCookies,publicSession} from './access-core.mjs';
const DAY=86400,sessionAge=365*DAY;
const activeDevice="revoked_at IS NULL AND expires_at>now()";
const out=(res,status,data)=>res.status(status).json(data);
const bad=(res,status,error)=>out(res,status,{error});
function credential(req,name){return namedToken(req.headers.cookie,name)}
async function networkLimit(sql,info,scope){
 const r=await sql.query("INSERT INTO studio_access.rate_limits(scope,subject,window_no,attempts) VALUES($1,$2,floor(extract(epoch from now())/600)::bigint,1) ON CONFLICT(scope,subject,window_no) DO UPDATE SET attempts=studio_access.rate_limits.attempts+1 WHERE studio_access.rate_limits.attempts<12 RETURNING attempts",[scope,digest(info.network||'unknown')]);return r.length>0
}
export async function deviceState(req,sql){
 const key=credential(req,DEVICE_COOKIE);if(!key)return {registered:false,locked:false};
 const rows=await sql.query("SELECT attempts FROM studio_access.connected_devices WHERE key_hash=$1 AND "+activeDevice,[digest(key)]);
 return rows.length?{registered:true,locked:rows[0].attempts>=5}:{registered:false,locked:false}
}
export async function enrollmentState(req,sql){
 const key=credential(req,ENROL_COOKIE);if(!key)return false;
 const rows=await sql.query("SELECT 1 FROM studio_access.enrollment_challenges c JOIN studio_access.person_invites i ON i.id=c.invite_id WHERE c.token_hash=$1 AND c.used_at IS NULL AND c.expires_at>now() AND i.enabled AND i.attempts<5 AND i.expires_at>now() AND i.consumed_at IS NULL AND c.invite_key_hash=i.key_hash AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=i.id AND d.revoked_at IS NULL AND d.expires_at>now())",[digest(key)]);
 return rows.length>0
}
export async function deviceAction(req,res,sql,op,b,info){
 if(!await networkLimit(sql,info,'device-'+op))return bad(res,429,'Zu viele Versuche. Bitte später erneut versuchen.');
 if(op==='enrol-start'){
  if(typeof b.linkKey!=='string'||!CODE.test(b.linkKey)||typeof b.pin!=='string'||!PIN.test(b.pin))return bad(res,400,'Bitte den Einladungslink öffnen und die vierstellige PIN eingeben.');
  const token=newToken(),p=await pinCandidates(invitationPinHash(b.linkKey,b.pin));
  // Row lock covers verification, failed-attempt budget, version upgrade and
  // challenge issuance. An unrelated authenticated session grants nothing here.
  const rows=await sql.query("WITH candidate AS MATERIALIZED (SELECT id,key_hash,((pin_version=1 AND pin_hash=$2) OR (pin_version=2 AND pin_hash=$3)) AS matched FROM studio_access.person_invites WHERE key_hash=$1 AND enabled AND attempts<5 AND expires_at>now() AND consumed_at IS NULL AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=studio_access.person_invites.id AND d.revoked_at IS NULL AND d.expires_at>now()) FOR UPDATE), attempt AS (UPDATE studio_access.person_invites i SET attempts=CASE WHEN c.matched THEN 0 ELSE i.attempts+1 END,pin_hash=CASE WHEN c.matched THEN $3 ELSE i.pin_hash END,pin_version=CASE WHEN c.matched THEN 2 ELSE i.pin_version END FROM candidate c WHERE i.id=c.id RETURNING i.id,i.key_hash,c.matched), challenge AS (INSERT INTO studio_access.enrollment_challenges(token_hash,invite_id,expires_at,invite_key_hash) SELECT $4,id,now()+interval '10 minutes',key_hash FROM attempt WHERE matched RETURNING invite_id) SELECT invite_id FROM challenge",[digest(b.linkKey),p.legacy,p.strong,digest(token)]);
  if(!rows.length)return bad(res,401,'PIN falsch oder Einladung gesperrt. Bitte bei Ben melden, falls es nicht klappt.');
  appendCookies(res,namedCookie(ENROL_COOKIE,token,600));return out(res,200,{next:'device-pin'})
 }
 if(op==='enrol-finish'){
  const challenge=credential(req,ENROL_COOKIE);
  if(!challenge)return bad(res,401,'Die Einladung ist abgelaufen. Bitte erneut öffnen.');
  if(typeof b.pin!=='string'||!PIN.test(b.pin)||b.confirmPin!==b.pin)return bad(res,400,'Bitte vier Ziffern wählen und bestätigen.');
  const key=newToken(),token=newToken(),verifier=await hardenPin(devicePinHash(key,b.pin));
  // Lock the invitation and challenge so disabling an invitation prevents an unfinished enrolment.
  const rows=await sql.query("WITH eligible AS MATERIALIZED (SELECT c.token_hash,c.invite_id,i.device_duration_days FROM studio_access.enrollment_challenges c JOIN studio_access.person_invites i ON i.id=c.invite_id WHERE c.token_hash=$1 AND c.used_at IS NULL AND c.expires_at>now() AND i.enabled AND i.attempts<5 AND i.expires_at>now() AND i.consumed_at IS NULL AND c.invite_key_hash=i.key_hash AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=i.id AND d.revoked_at IS NULL AND d.expires_at>now()) FOR UPDATE OF c,i), used AS (UPDATE studio_access.enrollment_challenges c SET used_at=now() FROM eligible e WHERE c.token_hash=e.token_hash RETURNING c.invite_id), consumed AS (UPDATE studio_access.person_invites i SET consumed_at=now() FROM used u WHERE i.id=u.invite_id AND i.consumed_at IS NULL RETURNING i.id AS invite_id,i.gallery_id,i.rank,i.device_duration_days), dev AS (INSERT INTO studio_access.connected_devices(invite_id,gallery_id,rank,key_hash,pin_hash,device,browser,network_prefix,network_seen_at,expires_at,pin_version) SELECT invite_id,gallery_id,rank,$2,$3,$4,$5,$6,now(),now()+(device_duration_days::bigint*interval '1 day'),2 FROM consumed RETURNING id,gallery_id,rank,expires_at), issued AS (INSERT INTO studio_access.sessions(token_hash,role,gallery_id,rank,device,browser,network_prefix,network_seen_at,expires_at,device_id) SELECT $7,'artist',gallery_id,rank,$4,$5,$6,now(),LEAST(expires_at,now()+($8::bigint*interval '1 second')),id FROM dev RETURNING id,role,rank,gallery_id,expires_at), audit AS (INSERT INTO studio_access.audit(event,target_session) SELECT 'device_enrolled',id FROM issued) SELECT * FROM issued",[digest(challenge),digest(key),verifier,info.device,info.browser,info.network,digest(token),sessionAge]);
  if(!rows.length)return bad(res,409,'Einladung abgelaufen oder abgeschaltet. Bitte erneut öffnen.');
  const deviceCookieAge=Math.max(0,Math.min(365*DAY,Math.floor((Date.parse(rows[0].expires_at)-Date.now())/1000)));
  appendCookies(res,namedCookie(ENROL_COOKIE,'',0),namedCookie(DEVICE_COOKIE,key,deviceCookieAge),cookie(token,deviceCookieAge));
  return out(res,200,publicSession(rows[0]))
 }
 if(op==='device-unlock'){
  const key=credential(req,DEVICE_COOKIE);if(!key||typeof b.pin!=='string'||!PIN.test(b.pin))return bad(res,401,'Bitte Gerät zuerst verbinden.');
  const token=newToken(),p=await pinCandidates(devicePinHash(key,b.pin));
  const rows=await sql.query("WITH candidate AS MATERIALIZED (SELECT id,((pin_version=1 AND pin_hash=$2) OR (pin_version=2 AND pin_hash=$3)) AS matched FROM studio_access.connected_devices WHERE key_hash=$1 AND "+activeDevice+" AND attempts<5 FOR UPDATE), attempt AS (UPDATE studio_access.connected_devices d SET attempts=CASE WHEN c.matched THEN 0 ELSE d.attempts+1 END,pin_hash=CASE WHEN c.matched THEN $3 ELSE d.pin_hash END,pin_version=CASE WHEN c.matched THEN 2 ELSE d.pin_version END,last_seen=CASE WHEN c.matched THEN now() ELSE d.last_seen END,network_prefix=CASE WHEN c.matched THEN $5 ELSE d.network_prefix END,network_seen_at=CASE WHEN c.matched THEN now() ELSE d.network_seen_at END FROM candidate c WHERE d.id=c.id RETURNING d.id,d.device,d.browser,d.gallery_id,d.rank,d.expires_at,c.matched), issued AS (INSERT INTO studio_access.sessions(token_hash,role,gallery_id,rank,device,browser,network_prefix,network_seen_at,expires_at,device_id) SELECT $4,'artist',gallery_id,rank,device,browser,$5,now(),LEAST(expires_at,now()+($6::bigint*interval '1 second')),id FROM attempt WHERE matched RETURNING id,role,rank,gallery_id,expires_at), audit AS (INSERT INTO studio_access.audit(event,target_session) SELECT 'device_unlocked',id FROM issued) SELECT * FROM issued",[digest(key),p.legacy,p.strong,digest(token),info.network,sessionAge]);
  if(!rows.length)return bad(res,401,'Geräte-PIN falsch oder Gerät gesperrt. Bei Bedarf erneut verbinden.');
  const age=Math.max(0,Math.min(sessionAge,Math.floor((Date.parse(rows[0].expires_at)-Date.now())/1000)));
  appendCookies(res,cookie(token,age));return out(res,200,publicSession(rows[0]))
 }
 return bad(res,404,'Unbekannte Aktion.');
}
export async function listDevices(sql){
 const invitations=await sql.query("SELECT id,name,enabled,attempts,created_at,expires_at,invite_duration_days,device_duration_days,consumed_at,gallery_id,rank,link_seed IS NOT NULL AND consumed_at IS NULL AND expires_at>now() AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=studio_access.person_invites.id AND d.revoked_at IS NULL AND d.expires_at>now()) AS link_available FROM studio_access.person_invites ORDER BY created_at DESC LIMIT 200");
 const devices=await sql.query("SELECT d.id,d.invite_id,d.gallery_id,d.rank,i.name AS person,d.device,d.browser,d.created_at,d.last_seen,d.expires_at,d.revoked_at,d.attempts,CASE WHEN d.network_seen_at>now()-interval '30 days' THEN d.network_prefix END AS network_prefix,d.revoked_at IS NULL AND d.expires_at>now() AS active FROM studio_access.connected_devices d JOIN studio_access.person_invites i ON i.id=d.invite_id ORDER BY d.created_at DESC LIMIT 200");
 return {invitations,connected_devices:devices}
}
export async function ownerDeviceAction(sql,hash,activeOwner,op,b,res){
 const actor="WITH actor AS MATERIALIZED ("+activeOwner+")";
 if(op==='invite-create'){
  let name;try{name=personName(b.name)}catch(e){return bad(res,400,e.message)}
  if(typeof b.pin!=='string'||!PIN.test(b.pin))return bad(res,400,'Bitte vier Ziffern vergeben.');
  const rank=b.rank===undefined?6:b.rank,inviteDays=b.inviteDurationDays===undefined?7:b.inviteDurationDays,deviceDays=b.deviceDurationDays===undefined?90:b.deviceDurationDays;
  if(rank!==5&&rank!==6)return bad(res,400,'Ungültiger Künstler-Rang.');
  if(![1,3,7].includes(inviteDays)||![30,90,180,365].includes(deviceDays))return bad(res,400,'Ungültige Laufzeit. Bitte eine der vorgegebenen Optionen wählen.');
  const galleryId='eckhard-besuden';
  const seed=newCode(),key=deriveInvitationKey(seed),verifier=await hardenPin(invitationPinHash(key,b.pin));
  const rows=await sql.query(actor+", created AS (INSERT INTO studio_access.person_invites(name,key_hash,pin_hash,link_seed,pin_version,gallery_id,rank,expires_at,invite_duration_days,device_duration_days) SELECT $2,$3,$4,$5,2,$6,$7,now()+($8::int*interval '1 day'),$8,$9 FROM actor RETURNING id,name,gallery_id,rank,expires_at,invite_duration_days,device_duration_days), member AS (INSERT INTO studio_access.gallery_memberships(invite_id,gallery_id,rank) SELECT id,gallery_id,rank FROM created RETURNING invite_id) SELECT created.* FROM created JOIN member ON member.invite_id=created.id",[hash,name,digest(key),verifier,seed,galleryId,rank,inviteDays,deviceDays]);
  if(!rows.length)return bad(res,403,'Bitte erneut anmelden.');
  return out(res,200,{id:rows[0].id,name:rows[0].name,rank:rows[0].rank,galleryId:rows[0].gallery_id,expiresAt:rows[0].expires_at,inviteDurationDays:rows[0].invite_duration_days,deviceDurationDays:rows[0].device_duration_days,linkKey:key,pin:b.pin})
 }
 if(op==='invite-rename'){
  if(typeof b.id!=='string'||!UUID.test(b.id))return bad(res,400,'Ungültiger Zugang.');
  let name;try{name=personName(b.name)}catch(e){return bad(res,400,e.message)}
  const rows=await sql.query(actor+" UPDATE studio_access.person_invites SET name=$3 WHERE id=$2 AND EXISTS(SELECT 1 FROM actor) RETURNING id,name",[hash,b.id,name]);
  return rows.length?out(res,200,{id:rows[0].id,name:rows[0].name}):bad(res,409,'Zugang nicht gefunden oder Anmeldung abgelaufen.')
 }
 if(op==='invite-delete'){
  if(typeof b.id!=='string'||!UUID.test(b.id)||b.confirm!==true)return bad(res,400,'Bitte das Löschen bestätigen.');
  const rows=await sql.query("SELECT studio_access.remove_person_access($1,$2::uuid) AS removed",[hash,b.id]);
  return rows[0]?.removed===true?out(res,200,{ok:true,id:b.id}):bad(res,409,'Zugang nicht gefunden oder Anmeldung abgelaufen.')
 }
 if(op==='invite-link'){
  if(typeof b.id!=='string'||!UUID.test(b.id))return bad(res,400,'Ungültige Einladung.');
  const rows=await sql.query(actor+" SELECT i.id,i.name,i.link_seed,i.key_hash FROM studio_access.person_invites i WHERE i.id=$2 AND i.enabled AND i.expires_at>now() AND i.consumed_at IS NULL AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=i.id AND d.revoked_at IS NULL AND d.expires_at>now()) AND EXISTS(SELECT 1 FROM actor)",[hash,b.id]);
  if(!rows.length)return bad(res,409,'Einladung nicht aktiv oder Zugang abgelaufen.');
  const i=rows[0];
  if(!i.link_seed)return bad(res,409,'Bitte den alten Link einmalig neu erstellen.');
  const key=deriveInvitationKey(i.link_seed);
  if(digest(key)!==i.key_hash)return bad(res,503,'Link nicht verfügbar. Bitte einen neuen Link erstellen.');
  return out(res,200,{id:i.id,name:i.name,linkKey:key})
 }
 if(op==='invite-reissue'){
  if(typeof b.id!=='string'||!UUID.test(b.id)||typeof b.pin!=='string'||!PIN.test(b.pin))return bad(res,400,'Bitte vier Ziffern vergeben.');
  const inviteDays=b.inviteDurationDays===undefined?7:b.inviteDurationDays,deviceDays=b.deviceDurationDays===undefined?90:b.deviceDurationDays;
  if(![1,3,7].includes(inviteDays)||![30,90,180,365].includes(deviceDays))return bad(res,400,'Ungültige Laufzeit. Bitte eine der vorgegebenen Optionen wählen.');
  const seed=newCode(),key=deriveInvitationKey(seed),verifier=await hardenPin(invitationPinHash(key,b.pin));
  const rows=await sql.query(actor+", changed AS (UPDATE studio_access.person_invites SET link_seed=$3,key_hash=$4,pin_hash=$5,pin_version=2,attempts=0,consumed_at=NULL,expires_at=now()+($6::int*interval '1 day'),invite_duration_days=$6,device_duration_days=$7 WHERE id=$2 AND NOT EXISTS (SELECT 1 FROM studio_access.connected_devices d WHERE d.invite_id=studio_access.person_invites.id AND d.revoked_at IS NULL AND d.expires_at>now()) AND EXISTS(SELECT 1 FROM actor) RETURNING id,name,enabled,expires_at,invite_duration_days,device_duration_days,rank,gallery_id), audit AS (INSERT INTO studio_access.audit(event,actor_session) SELECT 'invitation_reissued',id FROM actor WHERE EXISTS(SELECT 1 FROM changed)) SELECT * FROM changed",[hash,b.id,seed,digest(key),verifier,inviteDays,deviceDays]);
  if(!rows.length)return bad(res,409,'Einladung nicht gefunden, abgelaufen oder das bisherige Gerät ist noch aktiv. Bitte zuerst das alte Gerät widerrufen.');
  return out(res,200,{id:rows[0].id,name:rows[0].name,rank:rows[0].rank,galleryId:rows[0].gallery_id,expiresAt:rows[0].expires_at,inviteDurationDays:rows[0].invite_duration_days,deviceDurationDays:rows[0].device_duration_days,linkKey:key,pin:b.pin,enabled:rows[0].enabled})
 }
 if(op==='invite-enable'||op==='invite-reset'){
  if(typeof b.id!=='string'||!UUID.test(b.id)||op==='invite-enable'&&typeof b.enabled!=='boolean')return bad(res,400,'Ungültige Einladung.');
  const statement=op==='invite-reset'?"attempts=0":"enabled=$3";
  const rows=await sql.query(actor+" UPDATE studio_access.person_invites SET "+statement+" WHERE id=$2 AND EXISTS(SELECT 1 FROM actor) RETURNING id",[hash,b.id,...(op==='invite-enable'?[b.enabled]:[])]);
  return rows.length?out(res,200,{ok:true}):bad(res,409,'Einladung nicht gefunden oder Zugang abgelaufen.')
 }
 if(op==='device-revoke'||op==='device-reset'||op==='devices-revoke-all'){
  if(op!=='devices-revoke-all'&&(typeof b.id!=='string'||!UUID.test(b.id)))return bad(res,400,'Ungültiges Gerät.');
  if(op==='device-reset'){
   const rows=await sql.query(actor+" UPDATE studio_access.connected_devices SET attempts=0 WHERE id=$2 AND revoked_at IS NULL AND EXISTS(SELECT 1 FROM actor) RETURNING id",[hash,b.id]);
   return rows.length?out(res,200,{ok:true}):bad(res,409,'Gerät nicht gefunden.')
  }
  const rows=await sql.query(actor+", changed AS (UPDATE studio_access.connected_devices SET revoked_at=COALESCE(revoked_at,now()) WHERE revoked_at IS NULL AND ($2::uuid IS NULL OR id=$2) AND EXISTS(SELECT 1 FROM actor) RETURNING id), revoked AS (UPDATE studio_access.sessions SET revoked_at=now() WHERE revoked_at IS NULL AND device_id IN (SELECT id FROM changed) RETURNING id), audit AS (INSERT INTO studio_access.audit(event,actor_session,target_session) SELECT 'device_session_revoked',actor.id,revoked.id FROM actor CROSS JOIN revoked) SELECT count(*)::int AS count FROM changed",[hash,op==='device-revoke'?b.id:null]);
  return out(res,200,{count:rows[0]?.count||0})
 }
 return bad(res,404,'Unbekannte Aktion.');
}
export async function disconnectDevice(req,sql){
 const key=credential(req,DEVICE_COOKIE);if(!key)return;
 await sql.query("WITH changed AS (UPDATE studio_access.connected_devices SET revoked_at=COALESCE(revoked_at,now()) WHERE key_hash=$1 RETURNING id) UPDATE studio_access.sessions SET revoked_at=COALESCE(revoked_at,now()) WHERE device_id IN (SELECT id FROM changed)",[digest(key)])
}
