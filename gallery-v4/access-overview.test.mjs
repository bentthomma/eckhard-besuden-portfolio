import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {accessOverview,invitationStatus,registeredDeviceStatus} from '../studio/access-ui.mjs';
test('overview keeps each device with its person, including blocked and unregistered devices',()=>{
 const owner={invitations:[{id:'a',enabled:true,attempts:0},{id:'b',enabled:false,attempts:7}],connected_devices:[{id:'d1',invite_id:'a',active:true,attempts:0},{id:'d2',invite_id:'a',active:true,attempts:5},{id:'d3',invite_id:'b',active:false},{id:'d4',invite_id:'missing',active:true}],devices:[{id:'legacy',active:true}]};
 const o=accessOverview(owner);assert.deepEqual(o.people.map(p=>p.devices.map(d=>d.id)),[['d1','d2'],['d3']]);assert.deepEqual(o.people.map(p=>p.registered),[2,0]);assert.equal(o.registered,4);assert.equal(o.other[0].id,'d4');assert.equal(o.legacy[0].id,'legacy');assert.equal(o.people[1].status.kind,'inactive');
 assert.deepEqual(accessOverview(),{people:[],other:[],legacy:[],registered:0});
});
test('registration status is not represented as online; blocked PIN is distinct from revoked registration',()=>{
 assert.equal(registeredDeviceStatus({active:true}).label,'Registriert');assert.equal(registeredDeviceStatus({active:true,attempts:5}).kind,'locked');assert.equal(registeredDeviceStatus({active:false,attempts:5}).kind,'inactive');
 assert.equal(invitationStatus({enabled:true,attempts:5}).kind,'locked');assert.equal(invitationStatus({enabled:false}).kind,'inactive');
 assert.equal(invitationStatus({enabled:true,attempts:0,consumed_at:'2026-12-15T12:00:00Z'}).kind,'consumed');
 assert.equal(invitationStatus({enabled:true,attempts:0,expires_at:'2026-12-14T12:00:00Z'},Date.parse('2026-12-15T12:00:00Z')).kind,'expired');
 assert.equal(invitationStatus({enabled:true,attempts:0,expires_at:'2026-12-16T12:00:00Z'},Date.parse('2026-12-15T12:00:00Z')).kind,'active');
});
test('person disclosures preserve the native node on refresh; destructive actions require confirmation',()=>{
 const ui=readFileSync('studio/access-ui.mjs','utf8'),html=readFileSync('studio/access-owner.html','utf8');
 assert.match(ui,/node=old;\s*if\(old.dataset.rowSignature/);assert.match(ui,/reconcileRows\(list,next\)/);
 assert.match(ui,/actions.push\(\['Entfernen',\(\)=>confirmDevice/);assert.match(ui,/\$\('confirm-device-revoke'\).onclick/);
 assert.match(html,/id="owner-device-confirmation"[^>]*hidden/);assert.doesNotMatch(ui,/if\(confirm\(d.device/);
});

test('server invitation enrolment is single-use, expires, and rejects another active device',()=>{
 const access=readFileSync('server/device-access.mjs','utf8'),schema=readFileSync('server/access-schema.sql','utf8');
 assert.match(schema,/ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT \(now\(\)\+interval '7 days'\)/);
 assert.match(schema,/ADD COLUMN IF NOT EXISTS consumed_at timestamptz/);
 assert.match(access,/i\.expires_at>now\(\) AND i\.consumed_at IS NULL/);
 assert.match(access,/NOT EXISTS \(SELECT 1 FROM studio_access\.connected_devices d WHERE d\.invite_id=i\.id AND d\.revoked_at IS NULL AND d\.expires_at>now\(\)\)/);
 assert.match(access,/consumed AS \(UPDATE studio_access\.person_invites i SET consumed_at=now\(\)/);
 assert.match(access,/FROM consumed RETURNING id,expires_at\), issued AS/);
 assert.match(access,/LEAST\(expires_at,now\(/);
});

test('owner invite form offers only rank 5 and rank 6 and retains rank on reissue',()=>{
 const html=readFileSync('studio/access-owner.html','utf8'),ui=readFileSync('studio/access-ui.mjs','utf8'),schema=readFileSync('server/access-schema.sql','utf8'),device=readFileSync('server/device-access.mjs','utf8'),access=readFileSync('server/access-service.mjs','utf8');
 assert.match(html,/id="invite-rank"/);
 assert.match(html,/value="6">Künstler · Rang 6/);
 assert.match(html,/value="5">Künstler-Admin · Rang 5/);
 assert.match(ui,/rank:Number\(\$\('invite-rank'\)\.value\)/);
 assert.match(ui,/invite\?\.rank\?\?6/);
 assert.match(schema,/CREATE TABLE IF NOT EXISTS studio_access\.gallery_memberships/);
 assert.match(schema,/invite_duration_days smallint NOT NULL DEFAULT 7/);
 assert.match(schema,/device_duration_days smallint NOT NULL DEFAULT 90/);
 assert.match(device,/inviteDurationDays===undefined\?7/);
 assert.match(device,/deviceDurationDays===undefined\?90/);
 assert.match(device,/SELECT \$7,'artist',gallery_id,rank/);
 assert.match(device,/device_duration_days::bigint\*interval '1 day'/);
 assert.match(device,/inviteDurationDays/);
 assert.match(ui,/id="invite-lifetime"/);
 assert.match(ui,/id="device-lifetime"/);
 assert.match(ui,/inviteDurationDays:Number/);
 assert.match(ui,/deviceDurationDays:Number/);
 assert.match(access,/SELECT id,role,rank,gallery_id,expires_at/);
});

test('private exhibition endpoint is owner-only while public events stay separate',()=>{
 const api=readFileSync('server/access-service.mjs','utf8'),core=readFileSync('server/event-core.mjs','utf8');
 assert.match(api,/browserSession\(req,res,sql,info,op==='manage'\|\|op==='owner-session'\|\|op==='events-admin'\)/);
 assert.match(api,/if\(op==='events-admin'\)\{if\(!row\)return error\(res,401/);
 assert.match(api,/if\(!mayReadPrivateExhibitions\(row\)\)return error\(res,403/);
 assert.match(core,/export function mayReadPrivateExhibitions\(session\)\{return session\?\.role==='owner'\}/);
 assert.match(api,/if\(op==='events'\)return reply\(res,200,\{events:await readExhibitions\(sql,false\)\}\)/);
});
