# Research and decisions — V3.3 (2026-12-06)
## Evidence
- OGAR, peer-reviewed virtual art museum platform: https://pmc.ncbi.nlm.nih.gov/articles/PMC9037585/ — first-person exploration, human-paced acceleration, true artwork proportions. Their keyboard controls are not adopted; retain user-approved pointer-only navigation.
- 3DVista example: https://www.3dvista.com/en/project/art-gallery/ — contextual room viewing and separate detailed artwork. Adopt the two levels and visual transition, not their fixed panorama implementation.
- Contextualizing art through interactive visualizations: https://doi.org/10.1145/3527619 — discusses fixed panorama restrictions, image and label resolution, and intuitive point targets. Retain the real WebGL world and clickable floor.
- Discover three.js camera controls: https://discoverthreejs.com/book/first-steps/camera-controls/ — damping and on-demand rendering. Implement our own bounded angular response to preserve independent navigation/gesture contracts.
## Local evidence and decisions
V3.2 browser tests passed but only established technical function, not aesthetics or subjective comfort. The existing 758 artwork records have zero nonempty physical dimension strings. Do not infer size from file resolution. Display sizes are provisional curatorial choices, never presented as measured physical dimensions. Preserve originals and aspect ratios; report low-resolution sources.
## Release acceptance
Keep mouse-right/look, left-click/go, touch-drag/tap, multi-touch lockout, pause/resume, wall collisions and view-dependent texture streaming. Test both desktop and mobile emulator. Avoid claims of photorealism or true physical sizes. V1 and V2 are out of scope.
