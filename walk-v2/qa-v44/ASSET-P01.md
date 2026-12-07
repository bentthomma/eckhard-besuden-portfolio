# ASSET-P01 — independent archive integrity review

Product reference: `78e86ac4c894b0bac98f1772b98e00c576d64b07` (integration HEAD at review start). Review-only branch, not a product candidate. No changes to source metadata, images, rendering or deployment.

## Verified in this review

Independently reconciled all records in `bilder-metadaten.json` (blob `fc550361eb7a232e81d167574b81b3ef4213273e`) with the full recursive Git tree at the exact product reference. Tree response explicitly not truncated.

- 758 metadata records; 758 distinct paths and category/file keys; zero missing paths, zero invalid path/category mappings, zero duplicate path or category/file keys.
- 34,777,059 bytes across the referenced source image blobs; 753 distinct Git blob hashes.
- Category counts: abstract 409, flowers 44, women 65, lake pictures 59, other 44, animals 137.
- 14 JPEG files outside the archive metadata, all in portrait or key-work directories. Two key works are deliberately loaded separately by the current gallery build; absence from archive metadata alone is not grounds to add or delete them.
- Exact existing CI [run 47723246518](https://github.com/bentthomma/eckhard-besuden-portfolio/actions/runs/47723246518), job 146315527649: 146 tests passed, 0 failures, 0 skipped; actual build logged 758/758 artwork records, zero missing/invalid images, 24 exhibited works, 45 variants, 1280 x 1280 atlas, all 24 exhibited source images below 768 px. The existing build's no-enlargement checks passed. This is build evidence, not an independently computed output-byte hash audit.

## Source-content finding: five exact duplicate blob pairs

Equal Git blob identifiers establish identical source bytes; different titles or categories do not establish which attribution is correct. No deletion, renaming, replacement or deduplication is authorized by this observation.

| Git blob | Paths relative to assets/bilder |
|---|---|
| ef82f73c0f7584ca7c129c67f3881c94ce3d4834 | abstrakt/2017-gruenehoelle.jpg; abstrakt/2017-gruenehoelleii.jpg |
| 7cebde847afea9ea4165faa2cf91f541e8e59cf0 | abstrakt/2018-nastyazakharova.jpg; frauen/2018-nasyazakharova.jpg |
| ce2d0fce28152cf4049c4a1287a1fe515caedd64 | blumen/2017-margeriten5von10.jpg; blumen/2017-margeriten6von10.jpg |
| b0de20e3e14d2f3f0a0c7d6305c00d385af23aff | frauen/2025-sixtinische-madonna.jpg; tiere/2025-seehas-flanell-decke-marineblau-mit-tragebeutel-und-zertifikat.jpg |
| f19d08b54ae297e3aae464de054736a90ef87316 | tiere/2025-seehasschirm85cmblauoderweiss.jpg; tiere/782.jpg |

The Madonna/blanket pair has substantially conflicting catalog labels; verify against authoritative artist/source inventory before any correction. Other pairs may be intentional aliases or source mistakes. Preserve all entries pending provenance. The source audit does not establish a runtime regression or justify broadening V4.4.

## Independent built-byte and geometry audit

`walk-v2/asset-integrity-v44.test.mjs` on this review branch executes the real gallery build in a disposable directory, compares SHA-256 of each built original against its source, compares archive metadata, validates actual JPEG dimensions and real source/variant/atlas file geometry, verifies 24 non-overlapping in-bounds atlas rectangles and atlas content hash, and reports exact duplicate SHA-256 groups. It does not change any asset or product file. The fixture is reserved for this review and is **not** a delta to integrate with the product.

Status at this report commit: source reconciliation PASS; existing exact product build PASS; independent built-byte/texture geometry audit NOT VERIFIED until this branch's exact CI output is inspected. No release approval. Preserve the five provenance questions separately from byte-copy integrity. Report any actual mismatch as a bounded correction, not speculative asset changes.

Reproduction on the review branch with the already pinned dependencies installed:

```sh
node --test walk-v2/asset-integrity-v44.test.mjs
```

Compare review branch to product reference: only this report and isolated test should differ. On future exact final release SHA, rerun if source or build changes.
