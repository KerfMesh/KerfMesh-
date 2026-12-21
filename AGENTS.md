# KerfMesh contributor rules

Read ARCHITECTURE.md, ROADMAP.md, PROGRESS.md and the relevant SPEC.md/CLAUDE.md before editing. Original architecture/epics remain the requirements baseline. Never repeat completed work or silently claim a planned capability is shipped.

- Use strict TypeScript and typed public boundaries. Core must not import Svelte, browser-specific renderer implementations or app code.
- Keep document state canonical, SI internally, all document edits command-driven, renderer derived, heavy work in workers.
- Extend with registered adapters and typed contributions rather than app-specific branches in core.
- Keep original monochrome identity. CAD products are functional references, not source/UI assets to copy.
- New dependencies require an ADR, version and license/distribution review. No project license change without owner approval.
- Update module specs and focused tests in the same PR. Run npm ci, npm test, npm run build and existing browser smoke; benchmark hot-path changes.
- Follow source size/complexity/parameter and layering targets in ARCHITECTURE.md; enforce through CI incrementally. Do not waive regressions silently.
- Use a review branch, preserve main until checks pass, report unverified behavior. Update progress with commit and validation evidence.
