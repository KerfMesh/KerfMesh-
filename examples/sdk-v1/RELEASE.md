# SDK 1.0.0 candidate review · 24 December 2026

The supported deliverable is the first-party API, browser bundle and the 2D, 3D and hybrid panel examples under sdk-v1. Document version 2 reads versions 1 and 2. This review covers those files. The production hold on the wider application and the P5 owner decision remain in effect.

## Repeatable release gates

Run `npm ci` and `npm run build` on the candidate. The build runs the boundary and notice checks, both application builds, the dependency inventory, SDK packaging and the consumer checks. Run `node scripts/sdk-smoke.mjs` to repeat the packaged checks. Each consumer file has a 32 KiB raw and 12 KiB gzip ceiling. Compare the SHA-256 and lengths in release.json to an independently retained copy from the trusted build. A digest in a mutable directory alone cannot establish authenticity.

- The same ES and global exports must load from standalone and hosted output with no imports at runtime. Start at 900 × 450 mm. Reject missing file access, a proposal from another instance, unexpected properties, invalid geometry, oversized documents, and version 3. Close the host and check that both the view and input capability are unusable.
- With a keyboard, tab through width, depth and Apply. Submit 99 mm with Enter. Expect focus at the offending field, a validation message, and the old drawing. Correct to 1200. Expect a live size announcement and a visible focus ring. Check undo and redo. Load the 120 × 60 cm legacy example and save. Preview +50 mm and confirm. Restore local to recover 1200 × 600 mm. Test a pending preview followed by an edit. Confirmation must become disabled.
- Each dimension has a visible unit and a linked range and error message. The canvas is described by the equivalent dimensions, area and revision. The form wraps and the drawing scales with its container. Check the right-aligned 39.6 px number fields and keep standalone action buttons at least 44 px high. Test with magnification and assistive technology on target devices before field release.

## Review of trust boundaries

The candidate is for trusted first-party code. Add-ins running in the page share its privileges. Capability grants enforce application rules and cannot isolate arbitrary JavaScript. Do not execute an unreviewed add-in. The release builder checks for external scripts, imports, active markup sinks, dynamic execution and network primitives. Each example uses a default-deny content policy with hashes of its one script and stylesheet. The offline template has no analytics, login, upload, remote model or background worker. Errors and previews use text content. The range checks and 4096-character limit apply before replacing live state. Storage is opt-in by Save, origin-local, unencrypted and may be denied or cleared. Keep sensitive data out of these examples. No independent penetration test or accessibility certification is implied.

The source graph begins at src/sdk/public-v1.ts. The templates and runtime use project code and browser APIs. There is no vendored CAD engine or external asset in the examples. The containing builds include a locked dependency inventory under licenses/inventory.json and byte-checked Three.js and Svelte MIT and Rapier Apache-2.0 notices. See LICENSING.md and scripts/check-notices.mjs. The examples carry no independent redistribution grant for original KerfMesh code. Keep third-party notices alongside releases. Project licensing remains undecided.

## Upgrade and recovery

1. Preserve the old build, release manifest and each serialized document separately. Test a copy with the new API in a temporary origin. Keep original storage keys intact until the checks pass.
2. Read v1 centimetres through the adapter. Validate integer millimetres from 100 to 3000, save v2 under a separate key, reopen and compare dimensions. Reject newer schemas. A major SDK mismatch blocks activation.
3. Switch the entire static directory in one deployment. Reload the entry page, compare hashes and repeat the examples. On any mismatch restore the previous complete directory and its saved documents. Reopen the untouched backup with its matching reader. Do not pass a migrated file to a reader that lacks its version. Preserve later edits separately for explicit reconciliation. The automated restore check compares the backup byte for byte after an intervening edit.
