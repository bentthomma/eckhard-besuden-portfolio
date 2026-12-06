# V1 — central integration status
Branch qa/v1-integration; frozen foundation 8acb72fa8e34b77998cdfa14a1f11f0f3a0febe3.
Ben has not started specialist chats. Central integrator is implementing directly until he reports workers started. No worker branch created or marked complete. Do not change frozen foundation or live V1 during candidate development.
## Current increment — detail, first priority
- Replaced ratio-dependent panel and moving caption/navigation with stable image, metadata and action areas. Direct metadata, separate Back, zoom state and stable navigation. Replaced cloned captions and moving navigation with a decoded, cancellable pair fade-through. Kept existing pointer zoom, history and gallery return.
- First preview d83ee4edc456d55775280342a944b07b02037036: Vercel READY, 124/124 tests, 755/755 actual catalogue records, six opening geometries. No live alias change.
- Local reduced Chromium fixture (candidate detail CSS and markup, synthetic aspect-ratio images and placeholder captions, not full website): 9/9 viewport cases (320×568, 390×844, 430×932, 768×1024, 844×390, 1024×768, 1440×900, 1920×1080, 2560×1080). Four aspect ratios per viewport. Initial version fixed nav geometry but title drift up to 123.17 CSS px. Revised CSS pins title and nav: measured maximum drift 0 CSS px for title and all measured controls; all 4 controls hit-testable, no tested viewport overflow; 54 CSS px more image-region height on tested mobile formats. Source ratio rounding <=0.001. Not a real-asset, end-to-end transition or physical-device test.
- Close during a work fade preserves sampled opacity and avoids an opaque clone. Further browser interaction and real artwork acceptance remain pending.
- Decisions: no added shopping/share controls, one labelled zoom action with percentage; fade-through instead of overlapping metadata crossfade.
## Next
- Verify revised candidate build, then run full real-browser interaction checks when access permits; do not call detail complete from isolated geometry alone.
- Then redesign editorial boards (P0), camera/controls, mosaic/LOD, identity/brush/guide and combined acceptance in masterplan order.
- When workers start, compare their exact scope/snapshot against this branch before importing; do not blindly overwrite the integrated detail changes.
