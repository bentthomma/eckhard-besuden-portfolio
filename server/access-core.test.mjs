import test from 'node:test';import assert from 'node:assert/strict';
import {cookie,getToken,digest,newToken,newCode,CODE,TOKEN,originOK,networkPrefix,clientInfo,publicSession} from './access-core.mjs';
test('high entropy independent codes and opaque session tokens',()=>{const a=newCode(),b=newCode(),t=newToken();assert.match(a,CODE);assert.notEqual(a,b);assert.match(t,TOKEN);assert.equal(digest(a).length,64)});
test('host-only session cookies and strict parsing',()=>{const t=newToken(),c=cookie(t,600);assert.match(c,/Path=\/; HttpOnly; Secure; SameSite=Lax/);assert.doesNotMatch(c,/Domain=/);assert.equal(getToken(c),t);assert.equal(getToken(c+'; '+c),'');assert.equal(getToken('__Host-besuden-session=bad'),'')});
test('mutations require exact origin and JSON',()=>{const o='https://example.test';assert.equal(originOK({origin:o,'content-type':'application/json','sec-fetch-site':'same-origin'},o),true);assert.equal(originOK({origin:'https://evil.test','content-type':'application/json'},o),false);assert.equal(originOK({origin:o,'content-type':'text/plain'},o),false);assert.equal(originOK({origin:o,'content-type':'application/json','sec-fetch-site':'cross-site'},o),false)});
test('network prefixes omit exact address and do not identify wifi',()=>{assert.equal(networkPrefix('192.0.2.135'),'192.0.2.0/24');assert.equal(networkPrefix('2001:db8:abcd:1234::7'),'2001:db8:abcd:1234::/64');assert.equal(networkPrefix('::ffff:192.0.2.5'),'192.0.2.0/24');assert.equal(networkPrefix('garbage'),null)});
test('client details are coarse and untrusted strings normalized',()=>{const x=clientInfo({'user-agent':'Mozilla Windows Chrome/123','x-vercel-forwarded-for':'192.0.2.5'},'Laptop\u0000');assert.equal(x.device,'Laptop · Windows');assert.equal(x.browser,'Chrome');assert.equal(x.network,'192.0.2.0/24')});
test('public session response contains no private device metadata or token',()=>{assert.deepEqual(publicSession(null),{authenticated:false});assert.deepEqual(publicSession({role:'artist',expires_at:'tomorrow',token_hash:'secret',device:'private'}),{authenticated:true,role:'artist',expiresAt:'tomorrow'})});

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
