import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {accessPreviewEnabled} from './access-preview-build.mjs';
import {createPreviewAccess,PREVIEW_SESSION} from '../studio/access-preview-core.mjs';
import {artistStage} from '../studio/access-ui.mjs';
const store=()=>{const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('development PIN assets can only be emitted for the dedicated Vercel preview branch',()=>{
 for(const env of [{},{VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'qa/v1-studio-entry-recovery'},{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'master'},{VERCEL_ENV:'development',VERCEL_GIT_COMMIT_REF:'qa/v1-studio-entry-recovery'}])assert.equal(accessPreviewEnabled(env),false);
 assert.equal(accessPreviewEnabled({VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'qa/v1-studio-entry-recovery'}),true);
});
test('1234 opens only local sample data; invalid PIN and unauthenticated operations fail',async()=>{
 const storage=store(),d=createPreviewAccess({storage});
 assert.equal(d.session().authenticated,false);await assert.rejects(d.request('manage'),{status:401});
 await assert.rejects(d.request('login',{role:'owner',code:'4321'}),{status:401});
 await assert.rejects(d.request('login',{role:'owner',code:'1234',recovery:true}),{status:401});
 assert.equal((await d.request('login',{role:'owner',code:'1234'})).authenticated,true);
 assert.equal(storage.getItem(PREVIEW_SESSION),'demo');
 const s=await d.request('manage');assert.equal(s.invitations.length,2);assert.equal(s.connected_devices.length,2);
 await d.request('logout');assert.equal(storage.getItem(PREVIEW_SESSION),undefined);await assert.rejects(d.request('manage'),{status:401});
});
test('preview access supports independent invitation and device editing with no network transport',async()=>{
 const storage=store(),d=createPreviewAccess({storage});await d.request('login',{role:'owner',code:'1234'});
 const i=await d.request('invite-create',{name:'Test',pin:'5678'});assert.match(i.linkKey,/^demo-/);
 const id=i.linkKey.slice(5);await d.request('invite-rename',{id,name:'Edited'});
 await d.request('device-revoke',{id:'sample-device-1'});
 const s=await createPreviewAccess({storage}).request('manage');assert.equal(s.invitations.find(x=>x.id===id).name,'Edited');assert.equal(s.connected_devices[0].active,false);
 await d.request('invite-delete',{id,confirm:true});assert.equal((await d.request('manage')).invitations.length,2);
 const source=readFileSync('studio/access-preview-core.mjs','utf8');assert.doesNotMatch(source,/\bfetch\s*\(|document\.cookie|\/api\//);
});
test('smooth owner sheet uses inert template and retains protected native fallback',()=>{
 const build=readFileSync('gallery-v4/studio-build.mjs','utf8'),entry=readFileSync('gallery-v4/components/studio-entry.mjs','utf8'),ui=readFileSync('studio/access-ui.mjs','utf8');
 assert.match(build,/<template id="owner-access-template">/);assert.match(entry,/modal\.showModal\(\);/);assert.match(entry,/controller=mountAccess\(shell/);
 assert.match(entry,/prefers-reduced-motion: reduce/);assert.match(entry,/kind==='sign-in'\)\{e.preventDefault\(\);openOwner\(\)\}/);
 assert.match(ui,/request=accessRequest/);assert.match(ui,/!recovery&&!key&&!ownerRemembered/);
 assert.match(build,/if\(preview\)\{\s*await mkdir\('dist\/preview\/access'/);
});

test('returning from Studio or a cached gallery rechecks the isolated preview session',async()=>{
 const storage=store(),gallery=createPreviewAccess({storage}),access=createPreviewAccess({storage});
 assert.equal(gallery.session().authenticated,false);
 await access.request('login',{role:'owner',code:'1234'});assert.equal(gallery.session().authenticated,true);
 await access.request('invite-create',{name:'Local test',pin:'6789'});
 assert.equal((await gallery.request('manage')).invitations.length,3);
 await access.request('logout');assert.equal(gallery.session().authenticated,false);await assert.rejects(gallery.request('manage'),{status:401});
});

test('isolated preview invitation validates the invitation PIN and registers a local device',async()=>{
 const storage=store(),owner=createPreviewAccess({storage});
 await owner.request('login',{role:'owner',code:'1234'});
 const created=await owner.request('invite-create',{name:'Neue Künstlerin',pin:'5831'});
 assert.match(created.linkKey,/^demo-sample-/);
 const artist=createPreviewAccess({storage});
 await assert.rejects(artist.request('enrol-start',{linkKey:created.linkKey,pin:'0000'}),{status:401});
 await artist.request('enrol-start',{linkKey:created.linkKey,pin:'5831'});
 await assert.rejects(artist.request('enrol-finish',{pin:'1111',confirmPin:'2222'}),/PINs stimmen/);
 await artist.request('enrol-finish',{pin:'7412',confirmPin:'7412'});
 const overview=await owner.request('manage');
 const invitation=overview.invitations.find(x=>x.id===created.linkKey.slice(5));
 assert.equal(overview.connected_devices.some(d=>d.invite_id===invitation.id&&d.active),true);
});
test('reissuing a preview invitation changes its PIN and resets failed attempts',async()=>{
 const storage=store(),owner=createPreviewAccess({storage});
 await owner.request('login',{role:'owner',code:'1234'});
 const created=await owner.request('invite-create',{name:'Rotation',pin:'5831'});
 await assert.rejects(owner.request('enrol-start',{linkKey:created.linkKey,pin:'0000'}),{status:401});
 await owner.request('invite-reissue',{id:created.linkKey.slice(5),pin:'9021'});
 const artist=createPreviewAccess({storage});
 await assert.rejects(artist.request('enrol-start',{linkKey:created.linkKey,pin:'5831'}),{status:401});
 await artist.request('enrol-start',{linkKey:created.linkKey,pin:'9021'});
 await artist.request('enrol-finish',{pin:'7412',confirmPin:'7412'});
});
test('preview invitation links use their own static artist entry and never the owner page',()=>{
 const build=readFileSync('gallery-v4/studio-build.mjs','utf8');
 const owner=readFileSync('studio/access-preview-main.mjs','utf8');
 const artist=readFileSync('studio/access-preview-invite-main.mjs','utf8');
 const ui=readFileSync('studio/access-ui.mjs','utf8');
 assert.match(owner,/\/preview\/invite\/#demo-invite=/);
 assert.match(build,/dist\/preview\/invite\/index\.html/);
 assert.match(build,/access-preview-invite-main\.mjs/);
 assert.match(artist,/role:'artist',linkKey,request:transport\.request,preview:true/);
 assert.equal(artistStage({},'demo-sample-1',true),'access-login');
 assert.equal(artistStage({},'demo-sample-1',false),'access-missing');
 assert.match(ui,/link\.href='\/preview\/studio\//);
});
