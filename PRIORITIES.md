# KerfMesh product roadmap · P0–P9

24 December 2026 · This delivery order complements the [215-entry engineering checklist](ROADMAP.md) and [35 epic acceptance criteria](EPICS.md). Track the three increments in each row independently. A delivery requires implementation, focused checks, measurements where applicable and evidence in [Progress](PROGRESS.md). A preview can ship before an epic is accepted.

| Priority | First delivery | Next delivery | Acceptance for the priority |
| --- | --- | --- | --- |
| P0 · Module loading and rendering | Reduce Interior startup code, keep the catalog and simulation off the initial path, bound library tiles and reuse geometry during navigation. | Profile long frames and memory during repeated switching, editing and large room navigation. Eliminate avoidable worker transfers. | Enforce 30 KiB gzip for the Interior entry and existing worker budgets. Publish cold and warm results on agreed desktop and mobile hardware, including p95, picks and release after close. |
| P1 · Component library | Ship at least 500 searchable, configurable built-ins. Preserve all 36 IDs. Check distinct geometry, visible thumbnails, selection, costing, placement and reopening. | Review scale, construction details and category coverage with designers. Add verified product dimensions and source revisions. | Confirm search, filters, favorites, replacement, local imports and upgrades on touch and keyboard. Review the catalog with designers and suppliers. Count configurations separately from product families and finish choices. |
| P2 · Materials and lighting | Establish reference rooms for daylight and night, with camera and exposure presets. | Improve wood grain, fabric, metal, glass, contact shadows and edge detail with original or approved assets. | Compare fixed views with independent design reviewers. Preserve picking and P0 budgets at each quality level. |
| P3 · Interior workflow | Improve browsing, placement, alignment, snapping and numeric correction in compact layouts. | Unify desktop panels, shortcuts, focus order and touch gestures across add-ins with the Input Registry. | Repeat furnish, edit, undo, price and reopen tasks unassisted on keyboard and phone. Record mistakes and completion times. |
| P4 · Room capture | Extend manual and guided capture to arbitrary walls and openings, with visible uncertainty. | Match partial rescans, furniture and room styles across adjoining rooms. Require review before committing changes. | Compare actual device results with independent tape or laser references under CAP-01/02/04. Test denial, interruption and deletion. Manual work must remain possible. |
| P5 · Modular kitchens and furniture | Connect parametric cases, fittings and run constraints with Interior. | Add grain, edge banding, clearances, offcuts and revision-aware workshop drawings. | Reconcile cut lists, sheet yield, BOM and quote with an independent workshop example before manufacturing use. |
| P6 · Physics and costing | Give each placed item traceable material, mass and contact parameters. | Validate joints, collisions and load cases against physical references. Propagate material and labor changes into itemized budgets. | Reconcile solver error and cost deltas against agreed test cases, including missing rates and uncertain inputs. |
| P7 · AI design assistant | Define opt-in, permission-scoped read access and a deterministic proposal format under E22. | Preview layout, budget and clearance suggestions with explanations, explicit application and undo. | Review privacy, approval, denial and rollback paths before enabling external actions. |
| P8 · Residential design | Add connected wall editing, stairs, roofs, sections and elevation views. | Coordinate floors, rooms, services, openings and revision exchange with Interior and Duct Planner. | Round-trip a surveyed multi-storey house with stable room IDs, no missing openings and reconciled quantities. |
| P9 · Engineering and drawings | Extend engineering inspection and persistent B-rep references against independent fixtures. | Develop standalone dimensioned sheets, then mechanical part history, constraints and assemblies. | Rebuild and exchange a reference assembly with drawings, tolerances and independent reviewer sign-off. Keep proprietary translation gated. |

## v88 delivery record

| Priority | First delivery | Evidence | Remaining work |
| --- | --- | --- | --- |
| P0 | Implemented | [Production bundle checks](scripts/interior-budget.mjs) and [worker frame tests](tests/collection88.test.ts) | Profile real devices, long frames and repeated switching. |
| P1 | 516 built-ins across 13 categories | [Component index](COMPONENTS.md) and [catalog tests](tests/collection88.test.ts) | Verify supplier specifications and review workflows with designers on desktop and touch. |

## Active batch

P0 and P1 share a performance constraint. Keep the six starter tiles immediately available. Fetch additional definitions on demand. The public SDK retains cancellation, stable provider IDs and atomic refresh. Each page may carry at most 256 entries. A four-page ceiling bounds one discovery. Limit the active browser view to 12 tiles per page. Validate every new default envelope and measure thumbnail uniqueness with the production renderer. Use the existing SI model, cost allowances, local project format and add-in boundaries. No new external assets or dependencies.

P2–P9 describe future work on top of existing previews. P7 remains deferred until E22. The delivery labels here do not change the original platform priorities or the separate legacy P5 licensing decision. Licensing stays undecided. Physical AR trials are reserved for the owner's other device.
