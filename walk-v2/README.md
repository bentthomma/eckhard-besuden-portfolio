# Walkable Gallery — V3
Three 10 × 10 m rooms, offset 2.6 m doorways, 3.8 m ceiling, 30 unique original paintings (10 per room). Curatorial selection is automatic and provisional. Image display preserves the original aspect ratio; wall size is illustrative, not necessarily the artwork's actual dimensions.

## Experience
Only mouse or touch: hold right mouse button and drag to look; left-click to select or walk; touch drag to look and tap to select or walk with wall-aware routing, click/tap a painting to approach and face it, then open full image. The bottom dock offers room map, archive, info. No joystick, no keyboard movement. No invented artwork prices. No physical reconstruction of a real Besuden gallery.

## Loading
Small 30-work manifest first; 758-work metadata fetched only on archive open. Room groups created for the active room or a visible/nearby portal; removed after short grace. Original image textures requested only when the front-facing painting bounds intersect the camera frustum and a sampled ray clears intervening walls. Maximum 3 concurrent requests, abort on sustained loss of visibility, dispose textures and room geometry after grace. No tracking or external services. Browser HTTP cache may retain previously viewed files; GPU room/texture unloading is independent. Static archive remains available when WebGL is unsupported.

## Validation
Build: npm install --ignore-scripts --no-audit --no-fund; node --check walk-v2/walk.mjs && node --test walk-v2/walk-core.test.mjs && node walk-v2/build.mjs.
Core unit tests validate bounds, offset doorway collision, occlusion, aspect ratio, all art viewing points, randomized path routes. Build validates existing archive and unique selection. Browser/GPU performance and mobile interaction still require manual testing. This is website-v3. The previous website-v2-gallery-test branch is a historical snapshot; website-v2 and master remain unchanged. Do not merge without approval.

## V3.1 — interaction, streaming and deployment isolation
- Right mouse look is natural first-person direction; touch drag keeps the original grab convention. Manual camera input no longer cancels an existing walking route, and disables automatic camera steering. Walking speed is capped at 1.45 m/s; viewing distance follows painting dimensions and both viewport axes. Right-click does not select artworks.
- Build generates sRGB WebP texture tiers (384/768/1536/2048 px maximum edge, never upscale); original detail files remain unchanged. Renderer chooses based on projected screen pixel size including device pixel ratio; upgrades retain the previous texture until replacement is ready, and release resources on leaving the view. No speculative image loading outside visible space. Statistics show approximate decoded GPU texture memory, excluding other renderer resources.
- Hints fade after the first movement/look interaction. V3 build explicitly rejects a wrong Git branch when Vercel metadata is present. Vercel project ignore-step permits only website-v3; V2 has its own corresponding branch filter. Stable domains must be verified against deployment Git metadata after a release. V1 master remains untouched. The production-branch dashboard setting still requires separate verification because the connected project summary does not expose it.
- Lighting and architectural redesign are not part of V3.1. Browser interaction and GPU performance still require real browser verification.

## V3.2 — navigation contract
- Exact segment vs expanded wall-slab collision, collision-checked quadratic corner rounding, bounded acceleration and braking, direction-aware retargeting with latest intent, transient Stop button; explicit suspension on dialog, blur or hidden tab. No keyboard movement or joystick.
- Independent look vs motion state: right mouse drag always wins over automated steering; touch drag/tap discrimination; chord and multi-touch lockout; capture/cancel cleanup. Optional trackpad mode in help: left drag to look, short left click selects. Right-click remains available. Invalid clicks do not change walking intent.
- Artwork approach samples viewing positions considering viewport, image size, angle, visibility and safe path length. Door-opening clicks resolve to a reachable point past the portal if no artwork or floor is selected. A selected painting's arrival never overrides manually controlled look.
- Full-image load failure has a retry action; 3D pauses while dialogs are open, original view position is retained. Session-based onboarding. Debug mode (?stats=1) exposes position, angles and speed for practical browser acceptance. Reduced motion selects an immediate safe destination.
- Node tests cover pure movement/collision/gesture contracts including randomized smoothed paths, frame-rate variants, reverse retargeting, multi-pointer and suspended gestures. Real browser and mobile-device QA is separate; no claim of full visual verification. Architecture unchanged. 

### Browser acceptance
`node walk-v2/browser-smoke.mjs` runs a local static server and real Chromium/WebGL after the build, testing desktop mouse, concurrent walk/look, stop, archive/modal suspension, trackpad and emulated mobile touch/multitouch. GitHub Actions runs the smoke test on V3/QA pushes. The browser job is independent of Vercel; manual iOS Safari and Android hardware acceptance remains necessary. This is not a claim that all browser tests have passed until CI returns a successful result.
