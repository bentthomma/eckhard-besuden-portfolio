import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const html=readFileSync('studio/index.html','utf8'),js=readFileSync('studio/app.mjs','utf8'),css=readFileSync('studio/style.css','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]),idSet=new Set(ids);
test('unique DOM identifiers',()=>assert.equal(ids.length,idSet.size));
test('literal app by()/text() targets exist',()=>{for(const m of js.matchAll(/\b(?:by|text)\("([^"]+)"/g))assert.ok(idSet.has(m[1]),'missing '+m[1])});
test('label and accessible control references exist',()=>{for(const m of html.matchAll(/\b(?:for|aria-controls|aria-labelledby)="([^"]+)"/g))for(const id of m[1].split(/\s+/))assert.ok(idSet.has(id),'missing '+id)});
test('real controls exist for both separate channels and previews',()=>{for(const id of ['channel-web','channel-ig','preview-web-tab','preview-ig-tab','review-image','review-ig-image','caption','publish','result-channels'])assert.ok(idSet.has(id))});
test('local test disclosure remains explicit',()=>{assert.doesNotMatch(html,/Testansicht · lokal/);assert.match(html,/Nur in diesem Browser\. Kein echter Beitrag\./);assert.match(html,/Simulation/)});
test('native motion preference and stable work overview',()=>{assert.match(css,/prefers-reduced-motion/);assert.doesNotMatch(css,/\.screen\{[^}]*animation:/)});
test('no external publishing network request from studio UI',()=>assert.doesNotMatch(js,/graph\.instagram|graph\.facebook|https:\/\/api\.instagram/));

test('V9 satellites retain spring timing with V1 capsule geometry and tap alternative',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.match(p,/enter:220,stagger:45,exit:200,ring:260/);assert.match(p,/capsuleWidth=204/);assert.match(p,/function integrate\(/);assert.match(p,/function tapMenu\(/);assert.match(p,/studio:pill-action/);assert.match(html,/id="pill-center"/);assert.match(html,/data-version="v9"/)});
test('motion module provides cancellable crossfade and image flight',()=>{const p=readFileSync('studio/motion.mjs','utf8');const contract=readFileSync('studio/design-motion.mjs','utf8');assert.match(contract,/tab:200,dialogOpen:250,dialogClose:170/);assert.match(p,/import \{timing\} from '\.\/design-motion\.mjs'/);assert.match(p,/settleScene\(/);assert.match(p,/cleanupFlight\(/);assert.match(p,/visibilitychange/);assert.match(css,/overlay 170ms allow-discrete/)});
test('module targets are unique and direct',()=>{const keys=[...html.matchAll(/data-action="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(keys,['termine','optionen','werke','neu']);assert.match(js,/studio:pill-action/)});

test('quick capture starts with camera/file choices and progressive details',()=>{for(const id of ['quick-intake','quick-more','optional-fields','quick-publish','quick-review','quick-actions','image-source-dialog'])assert.ok(idSet.has(id));assert.match(js,/by\("work-form"\)\.hidden=quickMode&&!ready/);assert.match(js,/if\(!quickMode\)review\(e\)/)});
test('quick path uses same guarded publication, keeps optional full preview',()=>{assert.match(js,/await preparePublication\(\{preview:false\}\)/);assert.match(js,/publish\(\{direct:true\}\)/);assert.match(js,/quickWorkDefaults\(readForm\(\),state\)/);assert.match(html,/Nur auf diesem Gerät\. Instagram wird simuliert\./)});

test('V9 dock is a single persistent element, outside all five screen sections',()=>{assert.equal((html.match(/<nav id="nav"/g)||[]).length,1);assert.ok(html.indexOf('<nav id="nav"')>html.indexOf('</main>'));const section=js.slice(js.indexOf('function setScreen('),js.indexOf('async function route('));assert.doesNotMatch(section,/nav\.hidden|studio:pill-visibility/);assert.match(section,/editor:quickMode\?"neu":"werke"/)});
test('editor and sheets reserve the same permanent dock space',()=>{assert.match(css,/--studio-dock-clearance:calc\(var\(--studio-dock-bottom\) \+ 66px \+ 14px\)/);assert.match(css,/\.screen\.editor\[data-quick=true\]\{padding-bottom:calc\(var\(--studio-dock-clearance\)/);assert.match(css,/\.editor \.editor-foot\{position:static/);assert.match(css,/dialog:modal\{inset:0 0 var\(--studio-dock-clearance\)/)});
test('persistent navigation blocks competing writes and honours modal decisions',()=>{assert.match(js,/if\(!booted\|\|busy\|\|preparing\|\|changingPhoto\|\|navigating\|\|document.querySelector\("dialog\[open\]"\)\)\{e.preventDefault\(\);return\}/);assert.match(js,/finally\{navigating=false\}/);const p=readFileSync('studio/pill-v9.mjs','utf8');assert.match(p,/cancelable:true/);assert.match(p,/if\(!accepted\)\{close\(\);return\}/)});

test('artwork editor has one screen title and no idle draft badge',()=>{const editor=html.slice(html.indexOf('<section id="editor"'),html.indexOf('<section id="history"'));assert.equal((editor.match(/<h1\b/g)||[]).length,1);assert.doesNotMatch(editor,/Dein neues Werk|Neuer Entwurf/);assert.match(editor,/<figure class="art-frame"/);assert.match(editor,/id="save-state"[^>]*data-state="idle"/);assert.match(js,/syncStatus\(r\?\.draft\?"Entwurf gespeichert":""\)/)});
test('description is accessible without expanding advanced work details',()=>{assert.ok(html.indexOf('id="description-details"')<html.indexOf('id="quick-more"'));assert.match(html,/id="description-summary"/);assert.match(html,/id="title" rows="1"/);assert.doesNotMatch(html,/id="quick-channel-summary"/)});
test('save indicator depends on actual acknowledgement and has reduced motion',()=>{assert.match(js,/const saved=msg==="Entwurf gespeichert"/);assert.match(js,/statusTimer=setTimeout\(show,180\)/);assert.match(js,/syncStatus\("Wird gespeichert …"\);\s*saving=/);assert.match(js,/state=saved;expectedUpdated=state.items\[id\]\.updated;\s*if\(activeId===id&&!dirty\)\{syncStatus\("Entwurf gespeichert"\)/);assert.match(css,/\.save-state\[data-state=saved\] svg path\{stroke-dasharray:1/)});

test('Studio dock adopts the actual V1 warm paper palette and fixed native labels',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.match(p,/surface:'#f9f8f5'/);assert.match(p,/selection:'#eae5dc'/);assert.doesNotMatch(p,/outlineEnabled|function advanceOutline|TRACE=550|paintOutline\(/);assert.match(html,/data-skin="besuden-v1"/);assert.match(css,/width:min\(204px,100%\);height:66px/);assert.match(css,/#nav \.pill-primary \.pill-action span\{visibility:visible;display:block/);assert.match(css,/#nav \.pill-primary \.pill-action:hover:not\(:disabled\)\{background:var\(--dock-selection\)\}/)});
test('hover cannot reveal labels or reposition primary controls',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.doesNotMatch(p,/listen\(b,'pointerenter'|listen\(b,'pointerleave'|Number\(opened\|\|item.name===activeTab/);assert.match(p,/item.labelAlpha=item.alpha/);const nav=html.slice(html.indexOf('<div class="pill-primary">'),html.indexOf('</nav>'));assert.match(nav,/<span id="dock-left-label">Suche<\/span>/);for(const label of ['Menü','Neu'])assert.match(nav,new RegExp('<span>'+label+'</span>'));assert.doesNotMatch(nav,/\btitle=/);assert.match(p,/const aim=extra.includes\(target\)&&!!\(press\?\.moved\|\|directPress\)/)});

test('removed perimeter animation has no remaining callbacks',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.doesNotMatch(p,/\b(?:finishOutline|beginOutline|resetOutline|advanceOutline)\s*\(/)});

test('centred masthead has separately styled name and studio subtitle',()=>{assert.match(html,/class="brand-name">Eckhard Besuden<\/span><span class="brand-role">Studio/);assert.match(css,/\.bar\{display:flex;justify-content:center;align-items:center;min-height:94px/);assert.match(css,/\.bar \.brand \.brand-name\{display:block/);assert.match(css,/\.bar \.brand \.brand-role\{display:block/)});
test('hover feedback is scoped to pointer-capable devices without artwork cropping',()=>{assert.match(css,/@media\(hover:hover\) and \(pointer:fine\)/);assert.match(css,/\.tile:hover\{transform:translateY\(-2px\)/);assert.match(css,/\.primary:hover:not\(:disabled\)/);assert.match(css,/\.tile:hover\{transform:none\}/)});
test('closing never draws a returning or shrinking selection circle',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.doesNotMatch(p,/\b(?:beginCarry|stepCarry|drawCarried|returnAt|arrivalAt|stopReturn)\b/);assert.doesNotMatch(p,/ctx\.arc\(width\/2,166/);assert.match(p,/if\(aim\)\{\s*const selection/);assert.match(p,/haptic\(tune\.confirm,true\);close\(\)/);assert.match(p,/setOpen\(false\);resetRing\(\);animate\(\)/)});

test('gallery reconciles stable work identities and reveals only newly mounted artwork',()=>{const r=js.slice(js.indexOf('function renderWorks()'),js.indexOf('function queueLayout()'));assert.match(r,/previous\.dataset\.fingerprint===fingerprint/);assert.match(r,/grid\.insertBefore\(node/);assert.doesNotMatch(r,/replaceChildren\(frag\)/);assert.match(r,/watchArt\(item\.img,item\.key,item\.delay\)/);const m=readFileSync('studio/motion.mjs','utf8');assert.match(m,/seenArt\.has\(item\.key\)/);assert.match(m,/img\.complete\|\|!img\.naturalWidth/);assert.match(m,/IntersectionObserver/)});
test('expandable controls share one reversible height controller',()=>{assert.match(js,/panelOpen\(by\("optional-fields"\),open,\{motion\}\)/);assert.match(js,/setFloatingPanel\(panel,open/);const floating=readFileSync('studio/design-motion.mjs','utf8');assert.match(floating,/node.inert=!open/);assert.match(floating,/node.hidden=!open;animation.cancel\(\)/);assert.match(js,/setOptionalFields\(!quickMode,\{motion:false\}\)/);assert.equal((html.match(/class="disclosure-body"/g)||[]).length,2);const m=readFileSync('studio/motion.mjs','utf8');assert.match(m,/const startH=node.hidden\?0:node.getBoundingClientRect\(\).height/);assert.match(m,/node\.inert=!open/);assert.match(m,/prior\.anim\?\.cancel\(\)/);assert.match(m,/settlePanels\(\)/)});
test('image flight preserves intrinsic aspect and stays below navigation',()=>{const m=readFileSync('studio/motion.mjs','utf8');assert.match(m,/Math.min\(r.width\/w,r.height\/h\)/);assert.match(m,/zIndex:'8'/);assert.match(m,/scale\(\$\{end.width\/rect.width\}\)/);assert.doesNotMatch(m,/translateY\(-3px\)/)});

test('left dock action is contextual and does not navigate to the active gallery',()=>{assert.match(js,/if\(action==="werke"&&screen==="works"\)\{setDockSearch\(!dockSearchOpen,\{focus:true\}\);return\}/);assert.match(js,/text\("dock-left-label",inWorks\?"Suche":"Werke"\)/);assert.match(js,/button.removeAttribute\("aria-current"\)/);assert.match(js,/const target=\{werke:"works"/);assert.equal((html.match(/id="search-toggle"/g)||[]).length,1);assert.doesNotMatch(html,/\bid="filter-toggle"/)});
test('search and filters are one fixed dock panel with retained form state',()=>{const p=html.slice(html.indexOf('<section id="dock-search-panel"'),html.indexOf('<nav id="nav"'));for(const id of ['search','category','filter'])assert.match(p,new RegExp('id="'+id+'"'));assert.match(css,/\.dock-search-panel\{position:fixed;z-index:11/);assert.match(js,/if\(changed\)\{setDockSearch\(false,\{motion:false\}\)/);const close=js.slice(js.indexOf('function setDockSearch('),js.indexOf('function updateDockContext('));assert.doesNotMatch(close,/\.value\s*=/);assert.match(js,/studio:pill-menu",e=>\{if\(e.detail.open\)setDockSearch\(false/);assert.match(js,/e.key==="Escape"&&dockSearchOpen/)});

test('calendar replaces the import list and cancellation is an explicit selected action',()=>{assert.match(html,/id="calendar"/);assert.match(html,/id="cancel-event-open"/);assert.match(html,/id="cancel-event-dialog"/);assert.doesNotMatch(html,/id="event-visible"|id="event-cancelled"/);assert.match(js,/type:"cancelEvent",id:e.id/);assert.match(js,/type:"restoreEvent",id/);assert.match(js,/sourceReviewGroups\(eventState\(\)\)/);assert.match(readFileSync('studio/calendar-ui.mjs','utf8'),/new FC.Calendar/);assert.match(readFileSync('studio/build.mjs','utf8'),/node_modules\/fullcalendar\/index.global.min.js/)});
test('category picker is separate and registry manages stable IDs',()=>{assert.match(html,/id="category-open"/);assert.match(html,/id="category-dialog"/);assert.match(html,/id="manage-categories-settings"/);assert.match(js,/categoryRegistry\(state\|\|\{\}\)/);assert.match(js,/expectedCategoryRevision:categoryRevision/);assert.match(js,/categoryMerge/);assert.match(css,/#nav \.pill-primary \.pill-action svg\[hidden\]/)});

test('SVG switch reflects real hidden attributes rather than an SVG property',()=>{assert.match(js,/by\("dock-left-search"\)\.toggleAttribute\("hidden",!inWorks\)/);assert.match(js,/by\("dock-left-gallery"\)\.toggleAttribute\("hidden",inWorks\)/)});

test('open menu has no overlay or common panel and paints individual labelled controls',()=>{
 const p=readFileSync('studio/pill-v9.mjs','utf8');
 assert.doesNotMatch(html,/id="pill-shade"/);assert.doesNotMatch(p,/\bshade\b/);
 assert.match(p,/paintSatellite\(item\)/);assert.match(p,/ctx.fill\(item.surfacePath\)/);assert.match(p,/paintGlyph\(item,false,true,true\)/);
 assert.match(css,/#nav\.static-fallback \.pill-secondary \.pill-action\{background:#f9f8f5/);assert.match(css,/#nav\.static-fallback \.pill-secondary \.pill-action span\{visibility:visible;display:block/);
 assert.match(css,/#nav\.static-fallback \.pill-secondary\{background:none;border:0;box-shadow:none/);
});
test('search follows V1 compact rounded fields without removing Studio filters',()=>{
 const h=html.slice(html.indexOf('<section id="dock-search-panel"'),html.indexOf('<nav id="nav"'));
 assert.match(h,/placeholder="Werk suchen"/);assert.match(h,/class="tools dock-search-row"/);
 assert.match(h,/id="category"/);assert.match(h,/id="filter"/);assert.doesNotMatch(h,/dock-search-head/);
 assert.match(css,/border:1px solid #c9c2b7;border-radius:999px/);assert.match(js,/by\("clear-search"\)\.hidden=!by\("search"\)\.value/);
});

test('menu icon, label, background and hit target share the same satellite geometry',()=>{const p=readFileSync('studio/pill-v9.mjs','utf8');assert.match(p,/item.surfacePath=roundedPath\(-g.w\/2,-g.h\/2,g.w,g.h,g.r\)/);assert.match(p,/ctx.translate\(item.x,item.centerY\);ctx.scale\(item.scale,item.scale\)/);assert.match(p,/b.style.width=g.w\+'px';b.style.height=g.h\+'px'/);assert.match(css,/transform:translate\(-50%,-50%\);pointer-events:none/);});

test('archive and source health stay out of the daily calendar',()=>{
 const section=html.slice(html.indexOf('<section id="exhibitions"'),html.indexOf('<section id="previews"'));
 const settings=html.slice(html.indexOf('<dialog id="profile-dialog"'),html.indexOf('<dialog id="instagram-setup-dialog"'));
 assert.doesNotMatch(section,/import-notice|source-summary|source-details|vergangene Termine|Quellen/);
 assert.match(section,/id="open-import"[^>]*hidden/);
 assert.match(settings,/Archiv und Quellen/);
 assert.match(js,/by\("open-import"\)\.hidden=!relevant\.length/);
 assert.match(js,/by\("source-meta"\)\.hidden=onlyUpcoming/);
 assert.match(js,/by\("open-import"\)\.onclick=\(\)=>openSourceDialog\("upcoming"\)/);
});

test('settings contain exactly three direct rows and no redundant test prose or reset action',()=>{
 const settings=html.slice(html.indexOf('<dialog id="profile-dialog"'),html.indexOf('<dialog id="instagram-setup-dialog"'));
 assert.equal((settings.match(/<button[^>]*class="action-row"/g)||[]).length,3);
 assert.doesNotMatch(settings,/Testdaten|Diese Testansicht|Browserdaten|connection-row|class="secondary"/);
 assert.doesNotMatch(js,/by\("reset"\)|await reset\(\)/);
 assert.match(settings,/Nicht verbunden/);
});
test('settings submenus preserve the current screen with explicit back navigation',()=>{
 assert.match(js,/openCategories\(true,\{fromSettings:true\}\)/);
 assert.match(js,/openSourceDialog\("all",\{fromSettings:true\}\)/);
 assert.match(js,/switchDialog\("instagram-setup-dialog","profile-dialog"\)/);
 assert.match(js,/if\(categoryFromSettings\)\{switchDialog\("category-dialog","profile-dialog"\)/);
 assert.match(js,/previous.dataset.handoff="out"/);
});
test('category management exposes actions only after choosing a category',()=>{
 assert.match(html,/id="category-options"[^>]*hidden/);
 assert.match(js,/categorySelection=id;renderCategoryList\(\{reveal:true\}\)/);
 assert.match(js,/view=categoryAction\?"form":categorySelection\?"options":"list"/);
 assert.doesNotMatch(js,/row.append\(rename\)|row.append\(merge\)/);
 assert.match(js,/by\("category-merge"\)\.hidden=categorySelection==="sonstige"/);
});
test('compact reveals are bounded and cancelled before dialog close',()=>{
 const motion=readFileSync('studio/motion.mjs','utf8');
 assert.match(motion,/rows.slice\(0,8\)/);
 assert.match(motion,/delay:Math.min\(index\*24,72\)/);
 assert.match(js,/cancelDialogRows\(d\);d.close\(\)/);
 assert.match(css,/dialog\[data-handoff=out\]::backdrop,dialog\[data-handoff=in\]::backdrop/);
});

test('pilot navigation never drops its authenticated path during normal routing',()=>{assert.match(js,/studioHome=accessPilot\?"\/atelier\/":"\/"/);assert.match(js,/next==="works"\?studioHome/);assert.match(js,/selected==="works"\?studioHome/)});
test('access secrets are never embedded in public invite page',()=>{const p=readFileSync('studio/access-invite.html','utf8');assert.match(p,/type="password"/);assert.doesNotMatch(p,/[a-f0-9]{64}/);const nav=readFileSync('studio/access-nav.mjs','utf8');assert.match(nav,/op=session/);assert.match(nav,/button.hidden=!\(data\?\.authenticated\|\|data\?\.registered\|\|data\?\.ownerRemembered\)/)});

test('authenticated calendar uses central API and explicit publication text',()=>{assert.match(js,/if\(!accessPilot\)\{state=await mutate/);assert.match(js,/eventRequest\(\{\.\.\.action,expectedRevision:expected/);assert.match(html,/id="event-publish-note"/)});
test('native V1 tools row has equal controls and collapsed extra filters',()=>{assert.match(html,/class="tools dock-search-row"/);assert.match(html,/id="dock-advanced"/);assert.match(css,/\.dock-search-panel \.tools input#search,\.dock-search-panel \.tools select\{width:0;min-width:0;max-width:none;flex:1/)});

test('search reveal is the V1 200ms lift without height morphing',()=>{assert.match(js,/dockSearchAnimation=setFloatingPanel\(panel,open/);assert.match(js,/translateX\(-50%\) translateY\(9px\)/);assert.match(css,/font:14px StudioV1Search,Arial,sans-serif/)});

test('device onboarding requires invitation PIN followed by a personal device PIN',()=>{const h=readFileSync('studio/access-invite.html','utf8'),ui=readFileSync('studio/access-ui.mjs','utf8');assert.match(h,/id="device-setup"/);assert.match(h,/id="device-confirm"/);assert.match(ui,/accessRequest\('enrol-start'/);assert.match(ui,/accessRequest\('enrol-finish'/);assert.match(ui,/accessRequest\('device-unlock'/);assert.match(ui,/V1\+'\/#einladung='/)});

test('invitation creation clears errors without displaying fallback error and preserves credentials before refresh',()=>{
 const u=readFileSync('studio/access-ui.mjs','utf8'),h=readFileSync('studio/access-owner.html','utf8');
 assert.match(u,/e==null\?'':e.message\|\|'Bitte erneut versuchen\.'/);
 assert.match(u,/error\(id,null\)/);
 const mutation=u.slice(u.indexOf('async function ownerRun('),u.indexOf('async function copy(id)'));assert.ok(mutation.includes('if(result.linkKey)revealReceipt(result);'));assert.ok(mutation.includes('try{await loadOwner()'));assert.ok(mutation.indexOf('if(result.linkKey)revealReceipt(result);')<mutation.indexOf('try{await loadOwner()'));
 assert.match(u,/if\(!wasOpen\)show\('owner-panel'/);
 assert.match(h,/id="issued-link-fallback" hidden/);
 assert.match(u,/if\(id==='issued-link'\)\$\('issued-link-fallback'\).hidden=false/);
 assert.match(h,/id="issued-status"[^>]*role="status"/);
});

test('invitation edit is explicit and deletion requires confirmation',()=>{
 const u=readFileSync('studio/access-ui.mjs','utf8'),h=readFileSync('studio/access-owner.html','utf8'),s=readFileSync('server/access-service.mjs','utf8');
 assert.match(h,/id="edit-invite-name" maxlength="100" required/);
 assert.match(h,/id="invite-delete-confirmation" hidden/);
 assert.match(u,/ownerRun\('invite-rename',\{id:editingInvite.id,name:/);
 assert.match(u,/ownerRun\('invite-delete',\{id:editingInvite.id,confirm:true\}\)/);
 assert.doesNotMatch(u,/i.enabled\?'Abschalten':'Aktivieren'/);
 assert.match(s,/'invite-rename','invite-delete'/);
});

test('device list refresh is bounded, visibility-aware and does not re-enter the owner panel',()=>{
 const u=readFileSync('studio/access-ui.mjs','utf8');
 assert.match(u,/const refreshInterval=5000/);
 assert.match(u,/stage==='owner-panel'&&!document.hidden\)ownerTimer=setTimeout/);
 assert.match(u,/if\(busy\|\|ownerPolling\)/);
 assert.match(u,/epoch!==ownerEpoch/);
 assert.match(u,/if\(wasOpen&&signature===ownerSignature\)return/);
 assert.match(u,/if\(document.hidden\)stopOwnerRefresh/);
 assert.match(u,/if\(next==='access-connected'\)\{connected\(\);return\}/);
 assert.match(u,/confirmPin:\$\('device-confirm'\)\.value/);
});

test('administrator enrollment isolation, remembered PIN and explicit recovery are preserved',()=>{
 const u=readFileSync('studio/access-ui.mjs','utf8'),s=readFileSync('server/access-service.mjs','utf8'),d=readFileSync('server/device-access.mjs','utf8');
 assert.match(u,/role==='owner'\?'owner-session':'session'/);
 assert.match(u,/if\(!recovery&&!key&&!ownerRemembered\)throw Error/);
 assert.match(s,/ownerKeyCookie\(link,365\*DAY\)/);
 assert.match(s,/appendCookies\(res,ownerCookie\(token,maxAge\)\)/);
 assert.match(s,/FROM admitted WHERE NOT matched/);
 assert.match(d,/appendCookies\(res,namedCookie\(ENROL_COOKIE,'',0\),namedCookie\(DEVICE_COOKIE,key,deviceAge\),cookie\(token,sessionAge\)\)/);
 assert.match(u,/accessRequest\('logout',\{role:'owner'\}\)/);
});

test('final access modal stages the two PIN inputs without weakening server verification',()=>{
 const h=readFileSync('studio/access-invite.html','utf8'),u=readFileSync('studio/access-ui.mjs','utf8'),n=readFileSync('studio/access-nav.mjs','utf8');
 assert.match(h,/id="device-choose" class="pin-phase"/);
 assert.match(h,/id="device-repeat" class="pin-phase" hidden/);
 assert.match(u,/if\(devicePhase==='choose'\)\{if\(PIN.test\(pin\)\)setDevicePhase\('repeat'\);return\}/);
 assert.match(u,/confirmPin:\$\('device-confirm'\)\.value/);
 assert.match(n,/done.onclick=async e=>/);
 assert.match(u,/if\(disposed\|\|stage===id\)return/);
 assert.match(u,/all.filter\(d=>d.invite_id===i.id\)/)
});
test('public gallery preserves tile identity on filter changes and retains unchanged projections',()=>{
 const g=readFileSync('gallery-v2/gallery.js','utf8'),s=readFileSync('gallery-v2/spatial-gallery.mjs','utf8');
 const part=g.slice(g.indexOf('function filter(){'),g.indexOf('function frameGeometry(){'));
 assert.doesNotMatch(part,/gallery.replaceChildren/);
 assert.match(part,/prior.get\(key\)/);
 assert.match(part,/next.every\(\(w,i\)=>workKey\(w\)===workKey\(view\[i\]\)\)/);
 assert.match(g,/watchArt\(im,b.dataset.key/);
 assert.match(s,/workKey\(w\)===workKey\(works\[i\]\)/)
});

test('owner settings entry requires authenticated owner role and draft flush',()=>{
 assert.match(html,/id="manage-access" class="action-row" href="\/zugang\/" hidden/);
 assert.match(js,/by\("manage-access"\).hidden=access.role!=="owner"/);
 assert.match(js,/by\("manage-access"\).addEventListener\("click",async e=>\{e.preventDefault\(\);if\(!await flush\(\)\)return/);
});

test('remembered administrator with expired session returns to owner PIN, not artist enrollment',()=>{
 const n=readFileSync('studio/access-nav.mjs','utf8'),s=readFileSync('server/access-service.mjs','utf8');
 assert.match(n,/else if\(session\?\.ownerRemembered\)location.assign\('\/zugang\/'\)/);
 assert.match(s,/if\(await rememberedOwner\(req,sql\)\)return redirect\(res,'\/zugang\/'\)/);
 assert.match(s,/if\(op==='manage'\)\{\s*if\(row\?\.role!=='owner'\)return error/);
});
