# V1 — central integration status
Branch qa/v1-integration; frozen foundation 8acb72fa8e34b77998cdfa14a1f11f0f3a0febe3.
Ben has not started specialist chats. Central integrator is implementing directly until he reports workers started. No worker branch created or marked complete. Do not change frozen foundation or live V1 during candidate development.
## Current increment — detail, first priority
- Replaced ratio-dependent panel and moving caption/navigation with stable image, metadata and action areas. Direct metadata, separate Back, zoom state and stable navigation. Replaced cloned captions and moving navigation with a decoded, cancellable pair fade-through. Kept existing pointer zoom, history and gallery return.
- Added source/layout/transition regression checks. Build and browser acceptance still to be recorded; real visual approval pending.
- Decisions: no added shopping/share controls, one labelled zoom action with percentage; fade-through instead of overlapping metadata crossfade.
## Next
- Verify candidate build, fix regressions, run real browser/fixture tests and inspect screenshots across orientations.
- Then redesign editorial boards (P0), camera/controls, mosaic/LOD, identity/brush/guide and combined acceptance in masterplan order.
- When workers start, compare their exact scope/snapshot against this branch before importing; do not blindly overwrite the integrated detail changes.
