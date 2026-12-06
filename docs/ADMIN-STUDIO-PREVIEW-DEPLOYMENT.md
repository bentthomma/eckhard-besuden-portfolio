# Studio design preview — deployed checkpoint (2026-12-06)

- Source: admin-design-preview, commit 22da286bfe88dcd7e35846893a6e3a18f338c658.
- Studio: https://eckhard-besuden-studio.vercel.app/
- Actual V1 source integration preview: https://eckhard-besuden-studio.vercel.app/preview/v1/
- New V2 (previous V3.1) source integration preview: https://eckhard-besuden-studio.vercel.app/preview/v2/
- Vercel project eckhard-besuden-studio; deployment dpl_2EjwLRctoa1uGSR6KcZAHjFNVk8q READY, stable alias verified.
- Build logs: 55/55 Node tests (catalog and inherited gallery cores), 37/37 publication reference tests, 35/35 date reference tests. Total 127 passing automated logic tests, zero failed. Syntax and adapter/build checks passed; 758/758 legacy archive images valid; 760 distinct artworks after including 2 room-only keyworks; 30 curated slots in three rooms and 58 generated texture variants. Browser/artist/mobile visual and interaction tests are still pending.
- Design spec: https://github.com/bentthomma/eckhard-besuden-portfolio/blob/admin-design-preview/docs/ADMIN-STUDIO-DESIGN-PREVIEW.md
- Existing production branches/deployments V1 and V3 unchanged. Preview shared state is local IndexedDB on the same origin/browser; not a shared production database, no true Instagram action, no login, no calendar/partner ingestion yet. This is for design testing, not production use or private images.
- Old V2 (project eckhard-besuden-v2) excluded. Requested ignored builds (exit 0) and preview-deployment disable via its Vercel settings; update returned matching project ID. Existing project is not deleted: Vercel requires user confirmation in dashboard. Its old URL may remain reachable. New V2 label refers to the previous V3.1 code, not the old project; production domain migration deliberately not performed before deletion/approval.
- Source commits for active versions: V1 master ee9a3354ceef58a32cf9df1f49684418b7f33454 and V3.1 website-v3 e47d7d27ea4301137127b71848d174b2ad3290d1. No destructive Git branch removal: internal gallery-v2 and walk-v2 names remain needed by active builds.
