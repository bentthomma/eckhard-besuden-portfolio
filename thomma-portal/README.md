# THOMMA Project Space

Client-facing project board on benedikt-thomma.space. Click-only entry: wordmark and button on white, SVG counter-mask flight, board revealed only during entry. Reduced-motion entry is still click-only. No automatic timers or wheel triggers.

Source of truth: project-data.json. Each new actual version or study must have its own verified preview URL and source commit, deployment identifier and status. Do not equate a successful build with visual approval. Do not count branches with identical source as separate versions. Customer view uses clear language; development details contain the provenance. The snapshot is manually reconciled, not a live API sync. To register future versions, update data with verified GitHub/Vercel metadata then build and deploy this portal. Do not expose private customer information or tokens. noindex is not authentication.

Run node build.mjs and serve dist. Validation checks unique IDs and preview links, source fields, exact V1/V2 URLs, archive count arithmetic and JavaScript syntax. Real browser and accessibility testing remains separate.

Existing portfolio master and website-v2 branches remain unmodified. The portal branch retains the original repository root to prevent missing-file errors on other project preview builds; the THOMMA project builds only thomma-portal/.
