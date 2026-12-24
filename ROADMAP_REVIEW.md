# KerfMesh v70 · first 40 open roadmap entries

The numbers below refer to unchecked lines in [the v69 roadmap](https://github.com/KerfMesh/KerfMesh-/blob/890b6a57e25034c4f307935e95dde61efeed1cae/ROADMAP.md) in file order. The original text remains in ROADMAP.md.
Closed means that the named software increment has supporting implementation and tests. Hardware, pilot and independent acceptance rows remain separate. No epic has been promoted to Accepted.

| # | Original scope | Status | Evidence or outstanding work |
|---|---|---|---|
| 1 | Touch, accessibility, storage, suppliers | Partial | [Pointer tests](tests/placement-touch.test.ts) cover touch event order, revocation and single cancellation. [Recovery](tests/studio-recovery.test.ts) covers quota failures. Physical touch, assistive technology and supplier checks remain. |
| 2 | Device, room, catalog and pilot follow-up | Partial | Plan editing and supplier-labelled project reports improved. Named device benchmarks, broader room shapes, external provider revisions and designer feedback remain. |
| 3 | CAP-05 | Partial | Drag width or depth in plan, review and undo. [Manual tests](tests/interior-manual.test.ts) and [tracked comparison](tests/interior-project-cost.test.ts) cover supported shapes. General connected walls and measured device comparisons remain. |
| 4 | CAP-01 | Open | No supported physical ARCore or RoomPlan device or independent uncertainty readings available. |
| 5 | CAP-02 | Open | Existing partial rescan is retained. Opening recognition, irregular reconstruction, multi-room alignment and device validation remain. |
| 6 | CAP-03 | Closed | [Placement review](src/addins/interior/placement-review.ts) reports modelled clearance and room cost for existing and proposed components. Replacing a proxy preserves purchase status. [Tracked tests](tests/interior-tracked.test.ts) and [workflow tests](tests/interior-project-cost.test.ts) use synthetic hits, placement, measurement, rescan and reopening. Hardware accuracy stays in CAP-04. |
| 7 | CAP-04 | Open | Physical measurements, device privacy review and accuracy and performance limits are outstanding. |
| 8 | ADD-01 | Closed | Two separate versioned bundled packages use lazy entry points, per-instance services, optional capabilities and disposal. Built and launched the host with no optional packages. [Lifecycle](tests/studio.test.ts) and [contributions](tests/shared-documents.test.ts). |
| 9 | ADD-02 | Closed | Apps supports trusted local discovery, launch, search, independent instances and disabled state. Checked the unsaved guard, cleanup, reload persistence, reactivation and isolation. [Project routing](tests/studio-project.test.ts) and [retry](tests/studio-loader.test.ts). No external installer. |
| 10 | INPUT-01 | Partial | Docking, measured unit checks, vector metadata, versioned history and shared example inputs. [Tests](tests/shared-documents.test.ts). Broader composite and reference editors, accessibility and remaining legacy migration are open. |
| 11 | LIB-01 | Partial | Three providers, parameter editing, snap, placement, cancellation, undo and offline quantities pass [shared tests](tests/shared-documents.test.ts). Keyboard and simulated touch verified. Full theme, physical touch and asynchronous discovery coverage remain. |
| 12 | PHY-01 | Closed | [SI study](src/sdk/dynamics.ts) covers uniform boxes, fixed, driven and dynamic modes, analytic inertia, local frame orientation, immutable returned frames and revision checks. [Analytic fixtures](tests/dynamics.test.ts) and [mechanism tests](tests/mechanism.test.ts). |
| 13 | PHY-02 | Closed | [Rapier decision](LICENSING.md), bounded worker studies, contacts, CCD, hinge, loaded slider, friction, repeatability, refinement and disposal. [Dynamics](tests/dynamics.test.ts), [room motion](tests/interior-plans.test.ts) and [worker tests](tests/mechanism.test.ts). Commercial distribution review remains separate. |
| 14 | PHY-03 | Partial | [Load cases](tests/load-cases.test.ts) check explicit friction pairs, reactions and sliding independently. Independent material and stability validation remains. |
| 15 | COST-01 | Closed | [Costing](tests/interior-costing.test.ts), [fixture](tests/interior.test.ts) and [project tests](tests/interior-project-cost.test.ts). Room files retain their own rates, waste, tax and purchase rounding. Budget combines distinct rooms and exports totals. Assumed prices remain illustrative. |
| 16 | Furniture, kitchen, home and MEP packages | Open | These separate applications and manufacturing optimization remain to be built. |
| 17 | Structural and environmental adapters | Partial | A separate [linear static beam model](src/sdk/loads.ts) has analytical checks. Modal, dynamic and environmental solvers and qualified validation remain. |
| 18 | Automatic deployment | Open | The preview uses explicit publication. Automatic GitHub-to-host deployment has not been established. |
| 19 | MEAS-02 independent STEP exports | Open | No matching independently exported assembly set available. |
| 20 | Physical mobile assembly load | Open | Headless [500-instance tests](tests/assembly-performance.test.ts) cannot establish physical memory limits. |
| 21 | P1 document services | Closed | [DocumentService](src/sdk/documents.ts) registers adapters, grants read/write views, handles revocation and owner cleanup, rejects stale commands and commits atomic non-visibility edits. [Tests](tests/shared-documents.test.ts). |
| 22 | E3 high-DPI hidden line checks | Open | Desktop CPU preview only. Independent GPU and phone pixel checks remain. |
| 23 | E3 sections | Partial | Viewer cap status now identifies up to 20 skipped or open parts and reasons. [Section tests](tests/section-cap.test.ts). Kernel curves, imported shells and device checks remain. |
| 24 | P2 extensions | Closed | [Contribution contracts](src/sdk/extensions.ts) provide scoped toolbar actions and disposable panels. [Web Components](src/sdk/ui/records.ts) use Shadow DOM. Table, cards and tree verified in Apps. Trusted packages only. |
| 25 | P3 shared 2D and hybrid example | Closed | [Sheet and viewport contracts](src/sdk/sheet.ts) serve the plate fixture and [Layout Lab](src/addins/layout/SPEC.md). Verified tabs, linked split views, independent instances, undo and offline snapshots. |
| 26 | P4 CI rules | Closed | The npm prebuild runs [source checks](scripts/check-boundaries.mjs) and [notice checks](scripts/check-notices.mjs). [Policy](RELEASE_POLICY.md) defines versioning, entry points and recorded complexity and length exceptions. |
| 27 | P5 license and IP review | Partial | Three shipped notice files matched and 106 dependency entries had license metadata. Embedded source obligations, trademark review and owner license selection remain. |
| 28 | Minimal geometry worker | Open | Existing pinned preview runtime retained. A source rebuild, relinking and distribution review are outstanding. |
| 29 | STEP and IGES | Open | A full attribute reader, IGES support and independently verified exports remain. |
| 30 | Picking across GPU and CPU | Open | Requires independent model assets and physical GPU comparisons. |
| 31 | Recovery and native pickers | Partial | Added migration-aware document adapters and a second recovery-enabled package. Full Viewer autosave and mobile file picker checks remain. |
| 32 | Finite and analytic references | Partial | [Directed angles, segment projections, explicit uncertainty intervals, cones and ring tori](tests/analytic.test.ts) operate on supplied geometry. Trimmed CAD integration, multi-solid data and material provenance remain. |
| 33 | Independent CAD and mobile benchmarks | Open | Analytic and synthetic fixtures are insufficient for this gate. |
| 34 | Sketch and feature editing | Partial | [Headless profiles](tests/profile.test.ts) exercise plane changes, snapped vertices, arcs, cubic curves, constraints, dimensions, regeneration, migration and undo. Single concave contours supported. Interactive authoring and broader constraints remain. |
| 35 | Solid modelling | Partial | [Profile extrusion](src/sdk/profile.ts) produces mesh occurrences with linear patterns and addressable faces. Missing references fail explicitly. Kernel solids, revolve, booleans, blends and shells remain. |
| 36 | Drawings | Partial | Layout Lab exports a dimensioned schematic SVG with numbered callouts. Section/detail views, editable annotations and GD&T remain. |
| 37 | Assembly and routes | Partial | Placed definition snapshots, quantity grouping, nested joints and mesh checks are available. General routing, assembly editing and full mate integration remain. |
| 38 | Containment and industrial validation | Partial | [Shell checks](src/sdk/geometry/solid.ts) distinguish nested closed meshes from positive surface gaps. Assumes one consistently wound, non-self-intersecting shell. Independent industrial references remain. |
| 39 | Local frames and joint graph | Closed | [Mechanism](tests/mechanism.test.ts) composes nested 3D frames, fixed, revolute and sliding joints, commands, signed coupling ratios, limits and cycle rejection. Clearance is at the requested pose. |
| 40 | Loads, restraints and diagnostics | Partial | [Beam refinement and equilibrium](tests/load-cases.test.ts) and [motion diagnostics](tests/mechanism.test.ts) are separate from geometric checks. Bearing models, validated dynamic reactions, strength and fatigue remain. |

Entries 41–49 remain untouched. None of the engineering examples establishes an approved load rating, fabrication accuracy or building safety.
