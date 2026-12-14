import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {cookie,getToken,digest,newToken,newCode,CODE,TOKEN,originOK,networkPrefix,clientInfo,publicSession} from './access-core.mjs';
test('high entropy independent codes and opaque session tokens',()=>{const a=newCode(),b=newCode(),t=newToken();assert.match(a,CODE);assert.notEqual(a,b);assert.match(t,TOKEN);assert.equal(digest(a).length,64)});
test('host-only session cookies and strict parsing',()=>{const t=newToken(),c=cookie(t,600);assert.match(c,/Path=\/; HttpOnly; Secure; SameSite=Lax/);assert.doesNotMatch(c,/Domain=/);assert.equal(getToken(c),t);assert.equal(getToken(c+'; '+c),'');assert.equal(getToken('__Host-besuden-session=bad'),'')});
test('mutations require exact origin and JSON',()=>{const o='https://example.test';assert.equal(originOK({origin:o,'content-type':'application/json','sec-fetch-site':'same-origin'},o),true);assert.equal(originOK({origin:'https://evil.test','content-type':'application/json'},o),false);assert.equal(originOK({origin:o,'content-type':'text/plain'},o),false);assert.equal(originOK({origin:o,'content-type':'application/json','sec-fetch-site':'cross-site'},o),false)});
test('network prefixes omit exact address and do not identify wifi',()=>{assert.equal(networkPrefix('192.0.2.135'),'192.0.2.0/24');assert.equal(networkPrefix('2001:db8:abcd:1234::7'),'2001:db8:abcd:1234::/64');assert.equal(networkPrefix('::ffff:192.0.2.5'),'192.0.2.0/24');assert.equal(networkPrefix('garbage'),null)});
test('client details are coarse and untrusted strings normalized',()=>{const x=clientInfo({'user-agent':'Mozilla Windows Chrome/123','x-vercel-forwarded-for':'192.0.2.5'},'Laptop\u0000');assert.equal(x.device,'Laptop · Windows');assert.equal(x.browser,'Chrome');assert.equal(x.network,'192.0.2.0/24')});
test('public session response contains no private device metadata or token',()=>{assert.deepEqual(publicSession(null),{authenticated:false});assert.deepEqual(publicSession({role:'artist',rank:5,gallery_id:'eckhard-besuden',expires_at:'tomorrow',token_hash:'secret',device:'private'}),{authenticated:true,role:'artist',rank:5,galleryId:'eckhard-besuden',expiresAt:'tomorrow'})});

test('PIN credentials bind four decimal digits to a private role-specific key',async()=>{const {PIN,newPin,pinDigest}=await import('./access-core.mjs');const key=newCode();assert.match(newPin(),PIN);assert.ok(PIN.test('0007'));assert.equal(PIN.test('12345'),false);assert.notEqual(pinDigest('owner',key,'0007'),pinDigest('artist',key,'0007'));assert.notEqual(pinDigest('owner',key,'0007'),pinDigest('owner',key,'0008'));assert.throws(()=>pinDigest('owner','abcd','1234'))});

test('device and enrollment cookies are independent and bound to four digit PIN',async()=>{const {DEVICE_COOKIE,ENROL_COOKIE,namedCookie,namedToken,devicePinHash}=await import('./access-core.mjs');const d=newToken(),e=newToken();assert.notEqual(devicePinHash(d,'0001'),devicePinHash(e,'0001'));assert.throws(()=>devicePinHash(d,'12345'));assert.equal(namedToken(namedCookie(DEVICE_COOKIE,d,100),DEVICE_COOKIE),d);assert.equal(namedToken(namedCookie(ENROL_COOKIE,e,100),DEVICE_COOKIE),'')});

test('invitation derivation is stable, seed-specific and secret-specific',async()=>{const {deriveInvitationKey}=await import('./access-core.mjs');const seed=newCode(),secret=newCode(),key=deriveInvitationKey(seed,secret);assert.match(key,CODE);assert.equal(deriveInvitationKey(seed,secret),key);assert.notEqual(deriveInvitationKey(newCode(),secret),key);assert.notEqual(deriveInvitationKey(seed,newCode()),key);assert.throws(()=>deriveInvitationKey(seed,'bad'))});

test('invitation rename and remove validate input and report the database result',async()=>{
 const {ownerDeviceAction}=await import('./device-access.mjs');
 const id='00000000-0000-4000-8000-000000000001',queries=[];
 let result=[{id,name:'Eckhard'}];
 const sql={query:async(q,params)=>{queries.push({q,params});return result}};
 const res={status(code){this.code=code;return this},json(body){return {code:this.code,body}}};
 const hash='a'.repeat(64),actor="SELECT id FROM studio_access.sessions WHERE token_hash=$1 AND role='owner'";
 assert.equal((await ownerDeviceAction(sql,hash,actor,'invite-rename',{id,name:'  Eckhard  '},res)).code,200);
 assert.deepEqual(queries[0].params,[hash,id,'Eckhard']);
 assert.match(queries[0].q,/SET name=\$3/);
 assert.equal((await ownerDeviceAction(sql,hash,actor,'invite-rename',{id,name:' '},res)).code,400);
 assert.equal((await ownerDeviceAction(sql,hash,actor,'invite-delete',{id},res)).code,400);
 assert.equal(queries.length,1);
 result=[{removed:false}];assert.equal((await ownerDeviceAction(sql,hash,actor,'invite-delete',{id,confirm:true},res)).code,409);
 result=[{removed:true}];assert.equal((await ownerDeviceAction(sql,hash,actor,'invite-delete',{id,confirm:true},res)).code,200);
 assert.match(queries.at(-1).q,/studio_access.remove_person_access\(\$1,\$2::uuid\)/);
 assert.deepEqual(queries.at(-1).params,[hash,id]);
});

test('explicit invitation always requires PIN even with an owner or artist session',async()=>{
 const {artistStage}=await import('../studio/access-ui.mjs');
 const key=newCode();
 for(const role of ['owner','artist']){
  assert.equal(artistStage({authenticated:true,role},key),'access-login');
  assert.equal(artistStage({authenticated:true,role,enrolling:true},key),'access-login');
 }
 assert.equal(artistStage({authenticated:true},'invalid'),'access-missing');
 assert.equal(artistStage({authenticated:true}),'access-connected');
 assert.equal(artistStage({authenticated:true,enrolling:true}),'device-setup');
 assert.equal(artistStage({registered:true}),'device-unlock');
 assert.equal(artistStage({},key),'access-login');
});
test('PIN verifiers use independent secret and memory-hard version 2 derivation',async()=>{
 const {hardenPin}=await import('./access-core.mjs');
 const legacy=newCode(),secret=newCode();
 const a=await hardenPin(legacy,secret);
 assert.match(a,CODE);assert.notEqual(a,legacy);
 assert.equal(await hardenPin(legacy,secret),a);
 assert.notEqual(await hardenPin(legacy,newCode()),a);
 await assert.rejects(hardenPin(legacy,'bad'));
});
test('device setup requires matching PINs and a server-issued challenge',async()=>{
 const {deviceAction}=await import('./device-access.mjs'),{ENROL_COOKIE,namedCookie}=await import('./access-core.mjs');
 const res={status(code){this.code=code;return this},json(body){return {code:this.code,body}}};
 const queries=[],sql={query:async(q,p)=>{queries.push(q);return [{attempts:1}]}};
 const info={network:null};
 assert.equal((await deviceAction({headers:{}},res,sql,'enrol-finish',{pin:'0123',confirmPin:'0123'},info)).code,401);
 assert.equal((await deviceAction({headers:{cookie:namedCookie(ENROL_COOKIE,newToken(),600)}},res,sql,'enrol-finish',{pin:'0123',confirmPin:'0124'},info)).code,400);
 assert.ok(queries.every(q=>q.includes('rate_limits')));
});

test('owner and artist browser sessions remain independent and legacy owners migrate',async()=>{
 const {getOwnerToken,getOwnerKey,ownerCookie,ownerKeyCookie,resolveBrowserSession,appendCookies}=await import('./access-core.mjs');
 const a=newToken(),o=newToken(),k=newCode(),raw=ownerCookie(o,28800)+'; '+cookie(a,100)+'; '+ownerKeyCookie(k,100);
 const map=new Map([[a,{role:'artist'}],[o,{role:'owner'}]]),lookup=async token=>map.get(token)||null;
 assert.equal(getOwnerToken(raw),o);assert.equal(getOwnerKey(raw),k);
 assert.equal((await resolveBrowserSession(raw,lookup)).row.role,'owner');
 assert.equal((await resolveBrowserSession(raw,lookup,{ownerOnly:true})).token,o);
 assert.equal((await resolveBrowserSession(cookie(a,100),lookup,{ownerOnly:true})).row,null);
 assert.equal((await resolveBrowserSession(cookie(o,100),lookup,{ownerOnly:true})).migrate,true);
 assert.equal((await resolveBrowserSession(ownerCookie(a,100)+'; '+cookie(a,100),lookup,{ownerOnly:true})).row,null);
 map.delete(o);assert.equal((await resolveBrowserSession(raw,lookup)).row.role,'artist');
 const headers={};const res={getHeader:k=>headers[k],setHeader:(k,v)=>{headers[k]=v}};
 appendCookies(res,ownerCookie(o,100));appendCookies(res,cookie(a,100));assert.equal(headers['Set-Cookie'].length,2);
 assert.match(ownerKeyCookie(k,100),/HttpOnly; Secure; SameSite=Lax/);
});

test('direct Studio host validation is exact and never trusts forwarded origin',async()=>{
 const {approvedOrigin}=await import('./access-core.mjs');
 const canonical='https://eckhard-besuden-v1.vercel.app',legacy='https://eckhard-besuden.vercel.app',allowed=[canonical,legacy,'bad','https://example.test/path'];
 assert.equal(approvedOrigin('eckhard-besuden-v1.vercel.app',allowed),canonical);
 assert.equal(approvedOrigin('eckhard-besuden.vercel.app',allowed),legacy);
 assert.equal(approvedOrigin('example.test',allowed),undefined);
 assert.equal(approvedOrigin('eckhard-besuden-v1.vercel.app.evil.test',allowed),undefined);
 assert.equal(originOK({origin:legacy,'content-type':'application/json','sec-fetch-site':'cross-site'},canonical),false);
});

test('owner sessions expose platform rank without gallery membership',()=>{
 assert.deepEqual(publicSession({role:'owner',rank:1,gallery_id:null,expires_at:'later'}),{authenticated:true,role:'owner',rank:1,galleryId:null,expiresAt:'later'});
});

test('owner invitation creation validates rank and independent invite/device durations',async()=>{
 const {ownerDeviceAction}=await import('./device-access.mjs');
 const res={status(code){this.code=code;return this},json(body){return {code:this.code,body}}};
 const queries=[],sql={query:async(q,params)=>{queries.push({q,params});return [{id:'00000000-0000-4000-8000-000000000001',name:'Artist',gallery_id:'eckhard-besuden',rank:5,invite_duration_days:3,device_duration_days:180}]}};
 const actor="SELECT id FROM studio_access.sessions WHERE role='owner'";
 const invalidRank=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-create',{name:'Artist',pin:'1234',rank:4},res);
 assert.equal(invalidRank.code,400);assert.equal(queries.length,0);
 const invalidInviteDuration=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-create',{name:'Artist',pin:'1234',rank:5,inviteDurationDays:2,deviceDurationDays:90},res);
 assert.equal(invalidInviteDuration.code,400);assert.equal(queries.length,0);
 const invalidDeviceDuration=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-create',{name:'Artist',pin:'1234',rank:5,inviteDurationDays:3,deviceDurationDays:31},res);
 assert.equal(invalidDeviceDuration.code,400);assert.equal(queries.length,0);
 const valid=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-create',{name:'Artist',pin:'1234',rank:5,inviteDurationDays:3,deviceDurationDays:180},res);
 assert.equal(valid.code,200);assert.match(queries[0].q,/gallery_id,rank/);assert.match(queries[0].q,/studio_access\\.gallery_memberships/);
 assert.match(queries[0].q,/now\\(\\)\\+\\(\\$8::int\\*interval '1 day'\\)/);
 assert.match(queries[0].q,/device_duration_days/);
 assert.deepEqual(queries[0].params.slice(-4),['eckhard-besuden',5,3,180]);
 assert.equal(valid.body.inviteDurationDays,3);assert.equal(valid.body.deviceDurationDays,180);
});

test('device enrolment derives device expiry from the stored grant and bounds the session',()=>{
 const access=readFileSync('server/device-access.mjs','utf8');
 assert.ok(access.includes("now()+(device_duration_days::bigint*interval '1 day')"));
 assert.ok(access.includes("LEAST(expires_at,now()+($8::bigint*interval '1 second'))"));
 assert.ok(access.includes("inviteDurationDays===undefined?7"));
 assert.ok(access.includes("deviceDurationDays===undefined?90"));
 assert.equal(access.includes("deviceAge=365*DAY"),false);
});

test('invitation reissue independently validates and persists both lifetimes',async()=>{
 const {ownerDeviceAction}=await import('./device-access.mjs');
 const res={status(code){this.code=code;return this},json(body){return {code:this.code,body}}};
 const queries=[],sql={query:async(q,params)=>{queries.push({q,params});return [{id:'00000000-0000-4000-8000-000000000001',name:'Artist',enabled:true,rank:6,gallery_id:'eckhard-besuden',invite_duration_days:1,device_duration_days:30}] }};
 const actor="SELECT id FROM studio_access.sessions WHERE role='owner'";
 const invalid=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-reissue',{id:'00000000-0000-4000-8000-000000000001',pin:'1234',inviteDurationDays:1,deviceDurationDays:20},res);
 assert.equal(invalid.code,400);assert.equal(queries.length,0);
 const valid=await ownerDeviceAction(sql,'a'.repeat(64),actor,'invite-reissue',{id:'00000000-0000-4000-8000-000000000001',pin:'1234',inviteDurationDays:1,deviceDurationDays:30},res);
 assert.equal(valid.code,200);
 assert.ok(queries[0].q.includes("now()+($6::int*interval '1 day')"));
 assert.ok(queries[0].q.includes("invite_duration_days=$6,device_duration_days=$7"));
 assert.deepEqual(queries[0].params.slice(-2),[1,30]);
 assert.equal(valid.body.inviteDurationDays,1);assert.equal(valid.body.deviceDurationDays,30);
});
