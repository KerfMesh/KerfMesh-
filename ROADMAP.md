# KerfMesh roadmap

- [x] E22 / E13 / E28 · Generate [editable concept groups, branch networks and furniture arrangements](tests/advanced-agent.test.ts) through a reviewed assistant operation.
- [ ] E22 · Carry editable feature history into saved projects and add exact solid operations with persistent CAD references.

- [x] E22 / E28 · Add an [owner-operated Go and Ollama server](tools/phone/README.md), reviewed 3D concepts and furniture placement alongside Duct Planner and Motion Lab commands.
- [ ] E22 · Verify pairing and sustained use on a physical Android phone, including idle suspension, network recovery, latency and memory use. Expand supported geometry only with validation and undo coverage.

- [x] E13 / E28 / E34 · Share [read-only 3D designs and optional customer quotations](tests/design-links.html) from both planners by WhatsApp or link. Guests can view and print without signing in.

- [x] E13 / E16 · Place the Duct run and By length estimates below settings on wide screens. [Keep the drawing first on phones](tests/duct-layout.html).

- [x] E13 / E16 / E28 · Use [direct number entry and inline arrows](tests/quantity.py) across KerfMesh, both planners and all 15 public calculator pages. Keep the cursor, unit conversion, handoff and undo. [Right-align values and shorten numeric fields](tests/field_layout.py) across screen sizes.

- [x] P0 · E13 / E16 · Show [live drawings and charts](tests/duct-previews.test.ts) on all eight Duct Planner guides. [Check phone layouts and guest handoff](tests/duct_quick.py) with a separate download budget for the calculator.

- [x] P0 · E16 / E28 · Offer [interactive room, furniture and budget calculators](tests/interior-quick.test.ts) on all seven Interior Designer guides. [Carry inputs into editable guest designs](tests/interior_quick.py) on mobile and desktop.

- [x] E16 · Show the [transparent K3D icon](tests/brand.test.mjs) at 110% in the website and [viewer and drawing toolbar](src/workspace/AppBar.svelte). Use the same artwork in all 11 add-ins, offline, on mobile and in the [Duct Planner plugin](site/check-mcp.mjs).

- [x] P0 · E9 · Use a [single wheel input](tests/wheel-drive.test.ts), connected transmission, torque limits, contact and [guided fold checks](tests/stitch-fold.test.ts). Test [STEP rotor disconnection and stall](tests/rotor-step.mjs).
- [ ] E9 · Check full swept solid clearance, develop the auxiliary cam hardware and validate loop locking and drive loads with measured cloth and prototype data.

- [x] P0 · E16 · Link all public guides and calculators directly from the homepage. Check canonical links, contextual links, breadcrumbs and sharing images in [discovery tests](tests/public-links.test.ts).
- [ ] Recheck URL Inspection after Google processes the updated sitemap. Track coverage separately from [search-to-app conversion](site/README.md#owner-analytics).

- [x] P0 · E13 / E22 · [Preview a measured duct route from ChatGPT](site/README.md#chatgpt-duct-planner-preview) and open a fresh editable 3D drawing.
- [x] P0 · E13 / E22 · [Mobile host compatibility](tests/duct-mobile.test.mjs), five connected route examples and the [public review package](plugins/kerfmesh-duct-planner/README.md).
- [ ] Verify inline rendering and tool selection in staged Android, iOS and desktop chats. Validate field measurements separately. Complete publisher and domain checks, review and release.

- [x] P0 · E13 and E16 · Add guest kitchen exhaust airflow and blower selection with [validated planner handoff](tests/duct-quick.test.ts).
- [x] P0 · E1 and E16 · Measure [search landings and first successful app opens](site/README.md#owner-analytics) across the 20 public pages. Review referral coverage as real traffic accumulates.

- [x] E13 and E16 · Calculate on public duct guides and transfer validated inputs to a fresh study. [Guest calculators](src/addins/duct/SPEC.md#guest-calculators).

- [x] E16 · Publish static homepage content, an interactive 3D engine explainer and four linked technical guides on the canonical domain. [Discovery checks](tests/discovery-engine.test.mjs).

- [x] E3 and E9 · [Needle contact, loop drag and pickup tracking](src/viewer/SPEC.md#stitch-physics) with moving weave, support hardware and a second-press stall.
- [x] E9 · Reusable [filament and local puncture models](src/sdk/SPEC.md#filament-and-stitch-study) with a guided, repeated pen example, moving cloth, thread payout and failed trials.
- [ ] E9 · Calibrate with measured inputs, verify pad contact and cam effort, and independently demonstrate loop capture, release and seam strength on cloth.

- [x] Use one KerfMesh Google sign-in for Motion Lab, Interior Designer and Duct Planner. Reserve managed ChatGPT sessions for the owner.
- [ ] Confirm public Google brand verification and test a real customer login on the custom domain after DNS and origin setup.

- [x] v128 · Add measured blower routes and reviewed drawing commands in Duct Planner. [Scope and examples](src/addins/duct/SPEC.md#outdoor-blowers).
- [x] v129 · Compare blower duty and supplier prices, budget outdoor supports and stands, scan three ceiling points and one floor point, and accelerate camera pin recovery. [Examples](src/addins/duct/SPEC.md#outdoor-blowers).
- [ ] Verify microphone dictation, AR hits and camera recovery on physical phones. Add independent riser offsets and selectable equipment ports.
- [x] v127 · Guide new Duct Planner users from measurements and routing through supplier rates, sheet quantities, canopy costs, estimates and export.

- [x] E5 / E3 · [Preview glTF and GLB animation](src/viewer/SPEC.md#imported-animation-preview) with hierarchical transforms and position morphs. Bake supported Blender motion with the [offline converter](tools/blender/README.md).

## Pilot maturity · v125

[Roadmap to 80%](MATURITY.md) tracks pilot evidence separately from feature coverage and the original release checklist. P0 checks 01–04 cover shared navigation warnings, recovery, storage conflicts and startup budgets. Next close 05–08 on reference hardware, then validate independent calculations, service access and pilot workflows. Retain the existing physics and add-in priorities.

- [x] P0 06–08 · Release rotor input listeners before teardown, isolate lazy room panels, reuse software preview buffers and combine camera redraws. Exercise interruption, save, reopen and estimate export in the [Interior touch workflow](tests/interior_touch.py).
- [ ] P0 07 · Repeat the [single-tab memory test](tests/workspace_soak.py) on the reference hardware with comparable browser instrumentation. Record native device and GPU limitations separately.
- [x] P0 05 · Rehearse ten process interruptions with Interior Designer and two independent Duct Planner files, including a priced rooftop blower.
- [ ] P0 08 · Repeat the [touch workflow](tests/duct_touch.py) on Android Chrome and iPhone Safari. Include real sign-in, backgrounding, the software keyboard and denied camera access. Repeat in Interior Designer.

- [x] P0 05 · Check recovery writes before reporting success. Exercise failed writes, quota, session interruption and a concurrent tab in [mobile browser tests](tests/planner_recovery.py).
- [x] P0 06–07 · Combine Duct Planner view changes within a display frame and check idle frames plus resource release on view changes. [Rendering scenarios](tests/duct_frames.py).
- [ ] P0 06 · Repeat the 100k assembly test in three cold sessions per physical device. Record software and hardware results separately.

## Engineering work

- [x] v126 · [Platform homepage](site/README.md#platform-entry--v126) and [Motion Lab assistant](src/addins/motion/SPEC.md#design-assistant--v126). Retain existing workspaces, feature links and the P0 validation plan.

- [x] v125 · [Cross-tab recovery, separate copies and interrupted process tests](src/sdk/SPEC.md#cross-tab-recovery--v125).
- [ ] P0 05 · Repeat the interruption trials with signed-in planners on physical reference devices, including offline and storage limits.

- [x] v124 · [Opaque CPU rendering and repeated assembly release checks](src/sdk/SPEC.md#opaque-software-rendering--v124).
- [ ] P0 06–07 · Collect cold and warm trials on reference phones, check presentation intervals and inspect retained memory during real planner and rotor sessions. Review [exit criteria](MATURITY.md).

- [x] v122 · [Sampled convex contact, actuator cutoff and axial blade loads](src/sdk/SPEC.md#contact-and-rotor-loads--v122).
- [x] v121 · [Flow-limited strokes and individual actuator loads](src/sdk/SPEC.md#flow-limited-actuator-travel--v121), plus optional shaft friction, quadratic drag and a [64-part sample](src/addins/motion/SPEC.md#rotor-sample).
- [x] v120 · [Three independent stroke settings](src/sdk/SPEC.md#three-actuator-swashplate--v120) on recognized spatial swashplates in Viewer and Motion Lab.
- [x] v119 · [Drive supported STEP mechanisms in the 3D Viewer](src/viewer/SPEC.md#step-linkage-playback) with automatic linkage recognition, motor torque, gravity and a reusable path.
- [ ] E8/E9 · Confirm drive and ground when several mechanisms fit. Distinguish fasteners and bearings and allow corrections to inferred constraints.
- [ ] E8/E9 · Model pressure saturation, stalling and valve dynamics using measured actuator characteristics. Test joint limits, branch changes, overconstraint and loss of closure.
- [ ] E9 · Validate loads against measured motor, friction and mass data. Validate multi-contact during stroke travel, hydraulic transients and blade polar data with independent benchmarks.
- [ ] E9 · Profile dense assembly playback and cold loading on physical Android devices. Compare frame pacing, energy use and retained memory with the static Viewer.

- [x] v118 · [STEP Motion Lab](src/addins/motion/SPEC.md) · infer joint candidates, close supported loops and drive with gravity, forces and torque.
- [ ] Extend motion studies with confirmed arbitrary mates, independent inputs and continuous contact checks.

- [x] v117 · Group related Interior properties, illustrate choices, and simplify mobile object selection, simulation and cost editing.

- [x] v116 · Simplify chat focus, align pipe measurements and first direction arrows, and group the 3D and hood controls for phones.

- [x] v115 · Add Command and Agent tabs, design insights, follow-up adjustments, per-design session history and a bottom-right launcher. Share line icons and input styling across planner controls.
- [ ] Verify on-device inference on a compatible browser with the model installed.

- [x] v114 · Simplify the shared Inputs editor, Apps launcher and component library on phones and desktop. Keep source navigation, units, reviewed changes and history accessible.

- [x] v113 · Add a shared assistant with local measurements, reviewed changes, Undo, optional provider buttons and server-enforced cloud limits for Interior Designer and Duct Planner.
- [ ] Verify a live Workers AI call with the account binding and signed-in user. Qualify model translations, run locks and quota exhaustion with production telemetry.

- [x] v112 · Add six Interior Designer and five Duct Planner pages, open the relevant view or calculation from each and include all eleven pages in the public sitemap.

- [x] v111 · Owner-only user directory, sessions, app usage, manual plan and access controls, native Excel export and privacy notice.
- [ ] Verify production sign-in with each enabled provider and review retention before introducing paid billing.

- [x] v110 · Publish a duct sheet area example and a measured room layout with direct links into the hosted planners. Include both guides in the sitemap.
- [x] Link both existing planner guides from the homepage footer and test two-click access to the sitemap pages.
- [x] Include the Search Console verification tag in the hosted homepage.
- [ ] Confirm Search Console ownership and sitemap status, then check indexing and referral traffic for each planner.

Use the [epic register](EPICS.md) for scope, current evidence and acceptance gates. Checkboxes track individual increments.

See [v72 and its 50 changes](ROADMAP_V72.md), the [v71 review](ROADMAP_V71.md) and the [v70 review](ROADMAP_REVIEW.md). CAP-05 supports eight manual plan templates. General wall chains and camera hardware validation remain open. The [interactive editor](src/addins/sketch/SPEC.md) now uses the SDK profile commands.

## Delivery order

### Shared camera placement · E12 and E13
- [x] v109 enables [one-tap pipe placement](tests/quick109.test.ts) from Plan and 3D, with length, manual Add and Undo together and compact direction icons.
- [x] v108 adds [interactive dotted directions](tests/guides108.test.ts) in Duct Planner. Tap a route or label in Plan or 3D to preview the next measured section.
- [x] v107 adds [wall-based elbow selection](tests/elbow107.test.ts), tap direction in plan, turn preview in plan, 3D and camera, and one-step correction of an open horizontal elbow.
- [x] v106 separates camera retry and photo controls on narrow screens, restores mobile hints and offers a browser link after a blocked request. See [camera recovery tests](tests/camera106.test.ts).
- [x] v105 adds [tap and drag placement, elevation and hood checks](tests/mobile105.test.ts) to Duct Planner. Normal camera placement in both apps smooths small movements and retries [tilted views](tests/view-match103.test.ts) against the original pin.
- [ ] Test physical phones in feature-poor shops, verify vertical support designs and add quarter-roll transitions and further hood outlet orientations.
- [x] v104 adds [touch gestures](src/sdk/view-gestures.ts) for one-finger rotation and two-finger zoom, twist and pan. Camera placement and duct 3D previews share pointer handling. Interior Room and Lens share the twist calculation. See [gesture tests](tests/gestures104.test.ts).
- [ ] Verify physical multi-touch latency and native gesture cancellation on Android and iOS, including inside app browsers.
- [x] v103 adds [in-session visual matching](src/sdk/view-match.ts) to live normal camera placement in both applications. Pin one aligned view, hide on loss and recover when the same scene returns. [Regression tests](tests/view-match103.test.ts) cover drift, lighting, occlusion, repeated patterns, orientation and worker cleanup.
- [ ] Validate the false match rate, latency and alignment on phones in real kitchens and living spaces. Cross-session recognition and full 3D camera tracking remain open.
- [x] v102 adds [camera recovery](src/sdk/ui/CameraBackdrop.svelte) for live video without AR and a local still backdrop for manual placement in Duct Planner and Interior Designer.
- [ ] Verify live video, access prompts, file picking, interrupted sessions and re-entry on physical Android and iOS devices, including embedded browsers.

- [x] v99 adds [automatic normal camera selection](src/sdk/ui/CameraPlacement.svelte), manual inputs and 3D alignment to both add-ins. Screen movement and zoom stay separate from project dimensions. [Focused checks](tests/camera99.test.ts) cover capability selection, media cleanup, drafts and solids.
- [ ] On physical phones check rear-camera permission, portrait/landscape changes, interruption and recovery. Try a browser without WebXR and one that reports AR but lacks hit testing. Validate world tracking separately under AR1.

### Duct Planner

**1 January 2027 · [20-feature delivery roadmap](src/addins/duct/ROADMAP.md).** The first P0 release covers single-run customer quotes, quick prices, private margins, existing quantities and PDF sharing. Version 0.19.0 adds [T/Y outlets, local sizes and reviewed detours](src/addins/duct/SPEC.md#branches-local-sizes-and-automatic-routes) for P0 items 3–5. Version 0.20.0 adds [multiple hoods, automatic sizing and branch pressure estimates](src/addins/duct/SPEC.md#hoods-and-air) for P1 items 9–11. Version 0.21.0 adds [airflow balancing, velocity mapping and S&P fan curves](src/addins/duct/SPEC.md#balance-velocity-and-fan-curves) for P1 items 12–13. Verify field flows and installed fan duty. Version 0.22.0 adds [shop drawings and stock comparison](src/addins/duct/SPEC.md#fabrication-and-cutting) and [PDF plan tracing](src/addins/duct/SPEC.md#pdf-floor-plans) for P1 items 14–16. Validate prototypes before cutting and check scale on site. Version 0.23.0 adds [quote revisions, price comparisons and opt-in offline sync](src/addins/duct/SPEC.md#quote-revisions-and-offline-sync) for P1 items 17–18. Full D09 and D10 remain open.

**v101 · Pipe controls** · Direct shape and size controls, straight or 90° relative joints, existing span lengths and a [one-pipe practice drawing](src/addins/duct/SPEC.md#site-drawing). [Focused checks](tests/duct101.test.ts) exercise supported combinations and project isolation. Mixed profiles and reducers in a connected run remain open.

**v100 · Connected site drawing** · [Shop workflow](src/addins/duct/SPEC.md#site-drawing) and [tests](tests/duct100.test.ts).

- [x] Join measured spans, turn around a column, generate support pairs, attach a hood and grill table, reopen the layout and realign the camera.
- [ ] Validate drift and repeatability in occupied rooms on physical devices. Check complex obstacles, actual attachments, manufacturer bend dimensions, transitions and branched runs separately.

[Hood, canopy and duct design](src/addins/duct/HOOD_CANOPY.md) · [Live 3D camera test](src/addins/duct/HOOD_CANOPY.md#live-3d-camera-placement) · [Competitor and SDK mapping](src/addins/duct/HOOD_CANOPY.md#competitor-benchmarks-and-reuse)

**v98 · D07, D09 and D11 validation.** [50,000-case drawing and quantity audit](src/addins/duct/SPEC.md#quantity-and-drawing-audit) compares generated geometry and billed material. Mobile testing covered plan access, settings and tool navigation. Device AR and shop validation are separate acceptance gates.

**v97 · Partial D09 and D10.** [Estimate](src/addins/duct/SPEC.md#exhaust-estimate) combines purchased pipe with square or rectangular sheet duct and a priced adapter. [Checks](tests/duct97.test.ts) verify ₹5,130, takeouts, additional components, charges and withheld totals. Supplier revisions, an arbitrary connected network, external price verification and issued quotes remain open.

**v96 · Partial D03, D07 and D11.** [Transition and panel drawings](src/addins/duct/SPEC.md#transition-and-panel-drawings) cover rectangular transitions with manual or copied sizes, aligned sides, 3D preview, nominal developments and SVG/DXF export. [T1 checks](tests/duct96.test.ts) cover mirrored constraints, surface areas and drawings. Associative connectors, fabrication allowances, external CAD checks and shop acceptance remain open.

**v95 · Partial AR1 and D02.** [3D preview and camera](src/addins/duct/SPEC.md#3d-preview-and-live-placement) use the same metre-based geometry. [Tests](tests/duct95.test.ts) exercise the shared tracker with a simulated session. Verify walk-around drift, occlusion and alignment on a phone before closing AR1. Connected assemblies and persistent room alignment remain pending.

**v94 · Partial D02, D07 and D09.** [2D sketches and measured runs](src/addins/duct/SPEC.md#measure-and-sketch) cover three canopy profiles, one opening, five nominal faces, m² pricing and pipe by length. [H1 checks](tests/duct94.test.ts) cover true lengths, mass, prices, small tops and rejected cuts. Next verify allowances with a shop sample and connect the outlet to a route. The default launch now opens Duct Planner.

**v93 · Partial D04, D05 and D09.** [Pipe and sheet pricing](src/addins/duct/SPEC.md#pipe-and-sheet-pricing) supports one level profile per study. [Checks](tests/duct93.test.ts) cover length, material, weight, section-aware flow and clearance, pricing and file migration. Mixed profiles, transitions, 3D placement and supplier comparison remain open.

**Delivery within the existing add-in.** P0–P2 below order Duct Planner work only. The [platform priorities](PRIORITIES.md), current release checklist and epic states stay in force. Reuse shared services first. Each row requires focused tests and linked evidence before closure. The [current preview](src/addins/duct/SPEC.md) remains the regression baseline.

| Priority and ID | Depends on | Increment and acceptance test |
| --- | --- | --- |
| P0 · D01 | E12, CAP-01–05 | Attach a reviewed Interior room, scan through shared capture or enter measurements manually. Compare SI coordinates, handle denial and cancel cleanly. Round-trip legacy studies and new placements. |
| P0 · AR1 | D01, CAP-03 | **Place real-scale 3D pipes on walls and ceilings in the live camera.** Walk under a bend, turn away and return. Keep both runs fixed even without a new hit. Check occlusion, drift, tracking loss and reopening on supported hardware. |
| P0 · D02 | D01, E13, LIB-01 | Fit a wall canopy to an appliance line, then test an island and multiple outlets. Resize H1, respect locked edges and refresh 3D, access zones and equipment lists. |
| P0 · D03 | E13, INPUT-01, AR1 for camera preview | Build T1 from seven dimensions or two connectors. Align adjacent faces, handle conflicting locks, mirror left to right and undo. Keep manual editing available independently. |
| P0 · D04 | D01–D03, E32 | Route an exhaust run from the collar around a beam. Combine round pipe and square or rectangular sheet via explicit transitions. Compare automatic paths with locked waypoints. Test a riser, rectangular transition, branches, support clashes and incompatible services. |
| P1 · D05 | D04, E14 | Size and balance the network. Reproduce 14.25 Pa, test branch continuity against an independent case and refresh pressure and velocity overlays after edits. |
| P1 · D06 | D05, E11, E25 | Rank compatible fans and blowers from sourced curves. Verify a no-match result and document replacement air, controls and suppression review. |
| P1 · D07 | D02, D03, E34 | Unfold H1 and T1 with seams, tabs and bend rules. Reconcile dimensions and outside-face folding directions with a shop sample. |
| P1 · D08 | D07, E34 | Nest irregular parts on sheets or rolls. Check kerf, grain, tabs, trim and scrap. Reject overlap and missing parts. Retain rectangular packing tests. |
| P1 · D09 | D06, D08, COST-01 | Update INR material and installation costs live. Compare supplier revisions and verify the mixed-run ₹5,130 example with takeouts and no double billing. Reconcile to the paisa and flag unpriced items. |
| P2 · D10 | D09, E34 | Generate a customer quotation and itemized export. Check options, expiry, missing prices and immutable prior revisions. |
| P2 · D11 | D04, D07, E5, E27 | Export configured drawings, DXF and BIM exchange data. Independently verify dimensions, units, connections and part references in receiving tools. |
| P2 · D12 | D05, D09, E22 deferred | Compare design alternatives deterministically. Gate AI suggestions on E22. Test locked fields, stale revisions, cancellation and explicit review. |
| P2 · D13 | AR1, D04, E12 | Compare installed components with the saved design in live 3D. Test signed deviations against independent controls and flag uncertain or hidden points. |
| P2 · D14 | D08, D11, E34 | Link part labels to work orders and validate each CNC handoff against an independent sample. Withhold machine output on an unverified configuration. |


### v92 · Signed-in saves and guest activity

[Hosted saves](site/README.md) require a verified provider session. This supersedes the guest download option described in earlier entries. Owner reporting includes daily guest estimates, blocked save attempts and registration times by provider. The separate registration step remains optional.

### v91 · Profile and guest saves

The [hosted profile](src/workspace/Profile.svelte) follows the active application. A verified session skips the save invitation regardless of registration. Guest downloads remain available. The separate registration step keeps analytics comparable to v90.

### v90 · Owner analytics and direct Google sign-in

[Owner reporting](site/README.md) covers daily traffic, registrations, signup conversion and application usage. The owner can enable direct Google sign-in with a public Web client ID. Verify the provider in a real browser after configuration. Existing checklist gates are unchanged.

### v89 · Hosted accounts and discovery

[Optional membership and page counting](site/README.md) support the hosted preview. Keep the editor accessible to guests. Verify real provider signup, review production privacy and measure actual search performance separately. This release retains all existing checklist gates.

### v88 · Faster startup and 516 components

The [new P0–P9 product roadmap](PRIORITIES.md) tracks ten priorities separately from this checklist. P0 and P1 are active. The first increment defers workspace panels, reuses room geometry during camera moves and adds 480 configurable components to the original 36. See the [component index](COMPONENTS.md) and [measurements](PROGRESS.md). Next, measure repeated navigation on reference devices and review component dimensions and construction details. The original 17 open entries retain their acceptance criteria.

### v87 · Field validation

**17 open of 215.** The [fourteen field checks](VALIDATION_V87.md) now have a per-entry evidence record. Use [Device checks](https://kerfmesh.ideallily8192.chatgpt.site/checks/index.html) for local measurements. Physical device and independent reviewer criteria remain open. P5, automatic hosting and the distribution kernel build remain separate. The current preview still uses manual deployment.

### v86 · Seven existing entries closed

Open entries fell from **24 to 17**. Run `node scripts/roadmap-audit.mjs 3cfb01a 7 HEAD` at this release. All 215 descriptions and their order are unchanged.

| Entry | Evidence |
| --- | --- |
| Furniture, kitchen manufacturing and shared building services | [Kitchen cuts](src/addins/cabinet/SPEC.md) and [Room Services](src/addins/services/SPEC.md) |
| MEAS-02 occurrence references | [Cross-exporter checks](scripts/cad86.mjs) |
| Full document STEP and IGES exchange | [Local XDE reader](tools/cad/exchange.py) and [fixture results](tools/cad/VALIDATION.md) |
| Bounded measurements and material uncertainty | [Native queries](tools/cad/measure.py) |
| Solid authoring and explicit topology invalidation | [History and CLI](tools/cad/README.md) and [Sketch Workshop](src/addins/sketch/SPEC.md) |
| Containment and rotation on machined parts | [Twelve mesh sweeps and independent references](tools/cad/VALIDATION.md) |
| SDK release candidate | [Accessibility, budget, security, licensing and rollback checks](examples/sdk-v1/RELEASE.md) |

Native tools are optional and local. Mobile and GPU validation, external reviewers, automatic hosting, kernel distribution and P5 remain open. The production release stays on hold.

### v85 · Five existing entries closed

Open entries fell from **29 to 24**. The 215 descriptions, their order and the earlier closures are unchanged. At this revision run `node scripts/roadmap-audit.mjs d84600b 5 HEAD`.

| Entry | Evidence |
| --- | --- |
| E31/E33 solver adapters | [Pinned beam and time history](src/addins/beam/SPEC.md) and [Climate Lab](src/addins/climate/SPEC.md) |
| Drawing authoring | [Sections, details, tolerances, SVG and DXF](src/addins/sketch/SPEC.md) |
| Assembly | [Sliding fixture, independent and linked parts, clearance, routing and BOM](src/addins/assembly/SPEC.md) |
| Load cases and diagnostics | [Bearing reactions, friction tests, stress limits and convergence](tests/engineering85.test.ts) |
| S26.1 conversion verification | [Native fixture, recorded STEP paths, losses and consent boundary](examples/assembly-v1/README.md) |

These checks cover the documented model classes and one owned assembly. The separate device, supplier, field validation and production gates remain open.

### v84 · Five existing entries closed

The open count fell from **34 to 29**. All checklist descriptions and their order are unchanged. Reproduce this comparison from the v84 commit with `node scripts/roadmap-audit.mjs c2d7b1c 5 HEAD`.

| Original scope | Acceptance evidence |
| --- | --- |
| PHY-03 | [Reaction cases, source history and independent equilibrium checks](src/addins/interior/SPEC.md) |
| Worker solvers and beam analysis | [Rigid body tests](tests/dynamics.test.ts), [beam verification and stress map](src/addins/beam/SPEC.md), [worker report](scripts/study-smoke.mjs) |
| Duct Planner alpha | [Route, fitting and support schedules, fan estimates and two dated reference tables](src/addins/duct/SPEC.md) |
| Public SDK | [Versioned API and offline examples](examples/sdk-v1/README.md), [built compatibility checks](scripts/sdk-smoke.mjs) |
| Agent schema and validation | [Host-controlled proposals, approval and replay](tests/agent84.test.ts) |

The [epic register](EPICS.md) tracks wider gates separately. Hardware qualification, professional certification and hosted agent execution remain outside these five increments.

### v83 · Cabinet, beam and duct studies

- [x] PHY-03 · Compare end reactions, moment and sag for five [shelf load cases](src/addins/cabinet/SPEC.md).
- [x] E29/E34 · Compare stock offers against the actual panel list, export the comparison and apply the chosen size and price in one edit.
- [x] E31/E33 · Plot the first three [pinned beam modes](src/addins/beam/SPEC.md) and compare discrete frequency estimates.
- [x] Worker solver APIs and provenance · Run a cancellable six-grid deflection check and download revision-specific solver evidence.
- [x] Duct Planner alpha · Check [ceiling supports](src/addins/duct/SPEC.md) against obstacles, update cost and export the candidate schedule.

[Tests](tests/roadmap83.test.ts) cover software behaviour and analytical examples. These changes advance five separate open entries. Independent physical checks, supplier evidence, broader solvers and verified rule packs remain outstanding.

### v82 · Five improvements to the first five open entries

- [x] Placement and storage · Suppress delayed clicks after a cancelled touch drag and [download the latest committed edit](tests/studio-recovery.test.ts) when automatic recovery pauses.
- [x] Room shapes · Position a front notch, right notch or column off centre in Interior and Home Designer.
- [x] CAP-01 · Compare two camera or tracked ruler readings for the same dimension in millimetres.
- [x] CAP-02 · Suggest up to three [furniture matches](src/addins/interior/recognition.ts) by size and let the designer apply or undo a quarter turn.
- [x] CAP-04 · Check each scan axis against a chosen limit including reference uncertainty and export a summary without room dimensions.

See the [acceptance examples](src/addins/interior/SPEC.md) and [focused tests](tests/roadmap82.test.ts). The broader entries below remain open for hardware, supplier and pilot evidence.

### v81 · 30 additions to the component library

LIB-01 and INT-01 now offer 36 built-in components. Each new component has a dimensional model, finish options, material allowances, a thumbnail and project round-trip checks. See [tests](tests/collection81.test.ts) and [limits](src/addins/interior/SPEC.md). The device, supplier and production checks below remain open.

#### Bedroom

- [x] Platform bed
- [x] Storage bed
- [x] Bunk bed
- [x] Nightstand
- [x] Wardrobe
- [x] Dressing table

#### Living room

- [x] Armchair
- [x] Ottoman
- [x] Chaise longue
- [x] TV unit
- [x] Bookshelf
- [x] Nesting tables

#### Dining

- [x] Dining table
- [x] Pedestal table
- [x] Dining chair
- [x] Bar stool
- [x] Sideboard
- [x] Serving cart

#### Kitchen

- [x] Kitchen island
- [x] Pantry
- [x] Sink unit
- [x] Drawer base
- [x] Hob unit
- [x] Wine rack

#### Office

- [x] Writing desk
- [x] Office chair
- [x] Filing unit
- [x] Cubby shelf

#### Entryway

- [x] Shoe rack
- [x] Hall tree

### v80 · First five open entries

The [Interior guide](src/addins/interior/SPEC.md) describes the five implemented changes and limitations. The existing acceptance checks below stay open.

| Entry | Implemented | Remaining evidence or scope |
| --- | --- | --- |
| Touch, accessibility and storage | [Second-touch cancellation](tests/placement-touch.test.ts), announced placement, [retry at the eight-slot limit](tests/studio-recovery.test.ts) | Touch hardware, assistive technology, cross-browser quota behaviour and independent supplier checks |
| Performance and provider rollout | [Fixed-scene benchmark](tests/benchmark80.test.ts) with cancellation and local results | Named device baselines, linked provider updates, room shapes, supplier provenance and pilot feedback |
| CAP-01 | [Two-point AR overlay and review](tests/tracking80.test.ts) with separate endpoint spreads | Real AR measurements, native providers and calibrated uncertainty |
| CAP-02 | [Partial scan alignment](tests/partial80.test.ts) with explicit preview, conflict checks and undo | Unbounded sweeps, irregular geometry, wider recognition and multi-room alignment |
| CAP-04 | [Scan timings, timeout and error-only export](tests/scan-health80.test.ts) | Physical references, battery, memory, accuracy and privacy validation on supported devices |

### v69 · Platform and Interior Designer

- [x] Check asynchronously for provider revisions and reject cancelled or revoked lookups.
- [x] Export and merge local component presets (.kmlib) with conflict review.
- [x] Navigate the nested Inputs tree by keyboard and expand or collapse all branches.
- [x] Clear recent input history while retaining pinned inputs.
- [x] Discard a staged input and its linked edits while preserving unrelated proposals.
- [x] Opt in to local workspace recovery and reopen a copy separately.
- [x] Position a selected piece with keyboard nudges before committing it.
- [x] Edit a front-right recess for an L-shaped room with corresponding collision and area checks.
- [x] Choose door only, window only, both openings or neither.
- [x] Switch the back door hinge side for the scene, swing and collision study.
- [x] Export an SVG plan with room dimensions, numbered furniture and opening details.
- [x] Exclude flooring, wall paint or opening costs independently from the estimate.
- [x] Rank up to five imported rate cards by total room cost.
- [x] Update a nearby matching independent component from a reviewed rescan.
- [x] Undo rotations and removals during scan review.
- [x] Set friction for each component in motion and support calculations.
- [x] Adjust push duration independently for each component.
- [x] Set horizontal centre-of-mass offsets for the static support estimate.
- [x] Compare directional loads and export the static results as CSV.
- [x] Inspect moving and settled frame timings separately, including median and p95.

### Earlier increments and remaining work

- [x] INPUT-01 / LIB-01 / INT-01 / COST-01 — Linked room copies, shared parameter review, filterable component configuration, device preset revisions and finish comparison. See v68 evidence in PROGRESS.md.
- [ ] Verify touch placement, accessibility, browser storage limits and independent supplier data before broader rollout.

- [x] Opening add-in projects in separate workspaces — Preserves unsaved edits and checks local file grants and versions.

- [x] Add-in download recovery — Covers a one-time local module retry, cancellation and isolated activation.

- [x] Perspective room view — Covers orbit, cursor anchors, floor picking and moving versus settled IDs.

- [x] Selected component support estimates — Cover load balance, rotated bases, drawer travel and independent settings.

- [x] Supplier comparison and project charges — Cover price provenance, charge order and offline totals.

- [x] Tracked measurements and scan merging — Cover two-point readings, room tracing, placement and metric rescan review.

- [x] Reusable components and scoped edits — Cover local snapshots, isolated proposals and schema filtering.

Prioritize the shared platform and independent Interior Designer. Reserve
new Engineering Inspector, standalone Drawing and Mechanical CAD features
for the last phases. Maintain the existing Viewer and Drawing regressions.

- [x] E4 / E9 / E28 — Orientation controls, oriented clearance, relocation and local cabinet physics.
- [x] CAP-05 / LIB-01 / COST-01 — Manual rectangular room, editable openings, measured objects, duplicate, replace, align, procurement exclusions and furniture CSV.
- [x] E9 / E28 — Selected-component push, fixed obstacles, instance settings and optional position commit.
- [x] Hosted lazy shell and local manifest launcher. Keep the single-file viewer separate.
- [x] SDK v1 input proposals, revision guard, local usage tree and starter bindings.
- [x] Shared catalog filters and preview dispatch for scoped local providers.
- [x] E4 / E25 / E28 — Shared drag tray and library placement, furniture moves, anchored pinch and wheel zoom, fixed-scale room orbit and consistent interactive geometry.

- [x] ADD-01 / ADD-02 — Discover a versioned trusted package and launch independent instances without changing shell code.
- [x] PHY-01 / PHY-02 — SI box studies, worker cancellation, fixed-step Rapier contact, driven hinge and slide with analytic and repeatability fixtures.
- [x] PHY-03 — Two vertical reactions for an assumed rigid base and a single resultant. Broader stability verification is outstanding.
- [x] E27 / INT-01 — Furnish and edit a rectangular room, test a cabinet and room door, preview plan and front views, save and reopen locally.
- [x] COST-01 — Illustrative INR rates, material rollups, waste, whole sheets, comparison, CSV and print.
- [ ] Continue with independent hardware validation, device frame-time benchmarks, provider-linked versions, more room shapes, supplier provenance and designer pilot feedback.
- [x] CAP-05 (E12/E27/E28, P1 mandatory first): extend existing manual rectangular room editing to plan-based walls, openings, empty/furnished rooms, existing and proposed components, manual measurements, offline round trip; canonical model shared with future capture.
- [x] CAP-01 (E12/E5/E28) — Optional live camera ruler, known-length calibration, reviewed planar estimates, manual override, Inputs and undo.
- [ ] CAP-01 — Evaluate WebXR/ARCore/RoomPlan and validate tracked two-point measurements, uncertainty and live overlays.
- [x] CAP-02 preview — Guided WebXR depth sweep, rectangular room and editable furniture suggestions, plan review, local wall and floor colour sampling. Interior Designer is the hosted default.
- [ ] CAP-02 — Verify on hardware, extend to openings, irregular plans, stronger recognition, style matching, partial rescans and multi-room alignment.
- [x] CAP-03 (E12/E25/E28): AR library insertion, accepted measurements, physics/clearance and material budgets.
- [ ] CAP-04 (E12/E18/E28): physical-device accuracy, privacy and performance gates; verify dimensions before manufacturing.

## Current P0 execution order — platform physics and independent add-ins

This priority lane takes precedence over new Viewer-only features, while fixing regressions and completing existing validation gates. It does not cancel the original roadmap or reopen the paused Viewer-specific motion UI work.

- [x] ADD-01 (E15/E16): versioned add-in manifest, public SDK, lazy load/unload, scoped contributions and permissions, independent app package; host works with no interior add-in.
- [x] ADD-02 (E15/E16, P0): persistent platform Apps/Add-ins entry, searchable installed/available manifest catalog, compatibility/status and permissions, enable/disable and launch/switch/close controls; trusted local packages first, external marketplace gated. Deliver with ADD-01 and before INT-01.
- [x] INPUT-01 (E1/E2/E15/E16/E22, P0 platform foundation): typed semantic input registry for all new controls, incremental legacy migration, Recent/Frequent/Pinned and All Inputs origin tree, live values, staged validation and command-backed Apply/Undo, local bounded history, permission-filtered machine-readable schemas for future AI. Deliver with common UI/add-in contracts before INT-01; E22 agent execution stays deferred.
- [x] LIB-01 (E25/E16/E15, P0 shared add-in foundation): platform component-library toolbar and reusable picker, provider registry, scoped search/filter/preview, parameter selection and generic placement transaction with snap/undo, offline pinned definitions. Validate independent mechanical, architectural and 2D fixture providers; deliver before INT-01, in parallel with physics dependencies.
- [x] PHY-01 (E9/E8/E11): headless reusable simulation contracts, units, body frames, mass/inertia, forces/torque and revisioned results with analytic fixtures.
- [x] PHY-02 (E9/E8): evaluate and license-review Rapier WASM, worker adapter, fixed timestep, contacts, friction, continuous collision and joints; validate hinge and drawer cases.
  v73 adds [single-span reaction and stress checks](src/addins/beam/SPEC.md), a published displacement comparison and unverified versioned material cards. Supplier ratings, actual restraint data and further independent cases remain open.

  v74 adds [reviewable depth openings](tests/openings74.test.ts). Hardware measurements, more wall arrangements and occluded openings remain open.

  v75 adds [Home Designer](src/addins/home/SPEC.md) with shared walls, levels, cross-sections, finish costs and versioned room snapshots. Stairs, roofs, full elevations and structural exchange remain open.

  v76 records [synthetic capture stability and comparison tooling](scripts/capture-replay.mjs). CAP-04 still requires independent measurements on supported hardware.

  v77 compares 30 layouts in Cabinet Studio and adds cut replay and offcut exports. Independent generated replays passed. Supplier and machine checks remain open.

  v78 compares coordinated finishes and approximate scan colours for proposed items. Physical colour validation and broader style recognition remain open.

  v79 speeds up [depth reports](tests/survey79.test.ts) and rejects wall strips mistaken for floors and ceilings. CAP-02 and CAP-04 still need device data, including sparse and obstructed surfaces.

- [x] PHY-03 (E9/E10/E11): stability and support reaction checks, material provenance, load cases, independent validation.
- [x] E27 / INT-01 (E28): independently packaged Interior Designer add-in, hybrid room and parametric cabinet demo with real shared physics, collision and local project round trip. No app-specific logic in platform core.
- [x] COST-01 (E34/E11/E25/E28, P1 first add-in release): generic material quantity takeoff and versioned rate cards, live cost rollups by component/room/project, budget variance, material alternatives, waste and purchase units, local quote/report and save/reopen. Deliver alongside INT-01, before advanced manufacturing.
- [x] E29/E34: furniture/kitchen add-ins and manufacturing optimization; E30 Home Designer and E32 MEP reuse architectural entities and costing APIs.
- [x] E31/E33: separate validated structural, modal/dynamic and environmental solver adapters, never use rigid-body engine for stress or earthquake certification.

See [epic register](EPICS.md) for professional acceptance criteria. Browser-first and local-only by default; backend investments remain gated by customer demand (E19).

## v0.1 — Technical prototype
Existing viewer: static GLB/glTF/STL/OBJ import, selection, isolation, visibility history, sample explosion and worker processing. CI validates Node 22 and 24.

## v0.2 — Pilot foundation
- [x] CI build and test matrix
- [x] E23 — Daily full regression at 08:00 India time, with register and Node 24 build checks on changes.
- [x] Parallel browser regression checks with isolated Chromium sessions and per-scenario timings
- [x] Vercel build configuration
- [ ] Connect hosting project and verify automatic deployments
- [x] Responsive monochrome viewer, accessible controls and import errors
- [x] Browser smoke tests and documented supported input limits

Gate: reproducible build, verified hosted URL, desktop/mobile inspection smoke tests.

## v0.3 — Inspection pilot
- [x] Straight-line mesh distances in millimetres with surface and vertex picking
- [x] Movable X, Y or Z clipping plane with side reversal and filtered picking
- [x] Expandable GLB group paths and stable identifiers within the open document
- [x] Known geometry checks for scale, snapping, camera changes and clipping

Mesh results depend on tessellation and point placement. Verify critical dimensions in CAD. The next validation step is a representative set of engineering assemblies with load time, peak memory and interaction measurements on phones and desktop browsers.

## v0.4 — Mesh feature measurement
- [x] Mixed surface, vertex, finite boundary segment, planar mesh patch and part selection
- [x] Minimum distance on retained surfaces, nearest endpoints and acute edge or face angles
- [x] Cancelable worker and bounding-box search with known-geometry tests

## v0.4.1 — Perpendicular measurement
- [x] Both projection directions, common normals, extension warnings and line-to-plane angles
- [x] Midpoints and fitted circular rims with hole spacing, feature dimensions and signed offsets
- [x] Display units, decimal places and local JSON export for one reading
- [x] MEAS-02 — Save and edit distance snapshots, show projected labels, compare symmetric mm limits, reopen a matching JSON file and export multiple readings to CSV.
- [x] MEAS-02 — Preserve perpendicular triangles and independently save angles with degree limits. Read older numeric dimension snapshots.
- [x] MEAS-02 — Record mesh edge length, fitted rim radius and diameter, retained flat face area, native CAD face area and supported spherical or cylindrical radii and diameters.
- [x] MEAS-02 — Detect geometry changes and explicitly remeasure linked mesh lengths, planar areas, radii and diameters on compatible revisions. Review results before adding them.
- [x] MEAS-02 — Review linked mesh pair distances and angles on compatible revisions. Preserve both pick positions and recompute perpendicular diagrams and tolerance results.
- [x] MEAS-02 — Repair linked mesh features and pairs after remeshing with fresh picks and explicit approval.
- [x] MEAS-02 — Manually replace native CAD face measurements across revisions or in the saved list with kernel and tolerance checks.
- [x] MEAS-02 — Persist review hints for uniquely named STEP occurrences and distinguishable face bounds. Leave ambiguous matches for manual review.
- [x] MEAS-02 — Remeasure eligible native areas, radii and diameters on revised STEP files.
- [x] MEAS-02 — Recompute eligible native minimum distances and angles in pick order with explicit approval.
- [x] MEAS-02 — Export recorded and proposed values, changes, limits, selection and unresolved reasons to CSV.
- [x] MEAS-02 — Match rotated STEP components using verified local frames.
- [x] MEAS-02 — Reject changes in native face loop and edge counts.
- [x] E24 — Show placed origins and local axes in world coordinates and part JSON.
- [x] MEAS-02 — Search saved readings and filter by limit status or visibility.
- [x] MEAS-02 — Summarize changed, outside and unresolved revision rows.
- [x] MEAS-02 — Show signed deviations, remaining margins and CAD gap solver warnings.
- [x] MEAS-02 — Validate local references with independent STEP exporters, including repeated names, changed seams and different assembly frames.
- [ ] Validate large industrial assemblies and memory use on physical mobile devices

## v0.4.2 — Dimension annotations
- [x] Perpendicular triangle, normal/offset/diagonal labels, right-angle marker and thin outlines.
- [x] Preserve units/precision and export triangle measurements.
- [x] Existing main-branch CI passed (run 50715771691).

## v0.5 — Platform foundation (E0/E1/E15/E16)
- [x] P0 — trusted registry, lifecycle and independent hosts. Tests exercise 2D, 3D and hybrid registrations.
- [x] Pilot — extract Viewer service and data contracts, register Drawing and Viewer, and preserve the two sessions when switching. See PROGRESS.md for validation.
- [x] P1 command scope — typed action IDs and lifecycle events, guarded dispatch, execution cancellation and disposal per app instance.
- [x] P2 initial UI — searchable palette, keyboard shortcuts, shared toolbar slots and commands to toggle existing panels.
- [x] DOC-01 — Viewer-owned mesh session, revisions and subscriptions, atomic visibility changes, history navigation, cancellable replacement and stale-result rejection.
- [x] P1 document services — register adapters and define explicit ownership and lifetime for multiple views of the same document. Extend transactions beyond mesh visibility.
- [x] P2 Viewer layout — dock and resize Structure, customize viewport actions and remember browser preferences.
- [x] E3 / VIEW-01 — Shaded, Shaded with edges and Wireframe in the toolbar, command palette and keyboard shortcuts. Cached mesh features on WebGL and CPU.
- [x] E3 / VIEW-02 — Hidden lines removed and Hidden lines visible for orthographic meshes. Depth-tested dashes, section contours and silhouettes on CPU and WebGL.
- [ ] E3 — Verify hidden-line pixel quality on device GPUs and phones. Cover thin features, cutouts and repeated document replacement at high pixel ratios.
- [x] E3 / VIEW-03 — Section fill for closed opaque meshes with open, solid, hatch and cross-hatch choices. Preserve holes and report open or skipped parts.
- [x] E7 / E23 — Verify the updated [section picks](tests/browser_smoke.py) after the open-mesh report appears on CPU and WebGL at all three viewer sizes.
- [ ] E3 — Validate caps on physical devices and imported thin shells. Extend to kernel section curves and identified per-part diagnostics.
- [x] Viewer and Drawing visual refresh — graphite app frame, camera controls, orientation axes, direct part visibility and improved sample presentation.
- [x] P2 extensions — third-party contribution contracts, general panel and toolbar registration and isolated framework-neutral Web Components with table/card/tree samples.
- [x] P3: generalize the plate fixture into versioned 2D document and viewport contracts. Add a hybrid example with explicit document sharing, multiple instances, tabs and split views.
- [x] P4: CI-enforced module dependency, complexity, source length and public API rules; package boundaries and release policy.
- [ ] P5: audit dependency notices, source distributions and trademark/IP exposure; select explicit project license with owner approval.

## v0.6 — Exact CAD foundation (E5/E6/E18)
- [x] E6 interface — define a kernel adapter, session ownership, triangle-to-face lookup, revision checks, cancellation and distance result validation. Exercise with an analytic fixture. Label mesh estimates in the Viewer and JSON.
- [x] E6 evaluation — compare three WASM packages, import generated STEP in an isolated Chromium worker and verify mapped planar and curved distances through the SDK. See [the decision record](experiments/occt/ADR.md).
- [x] E6 preview — opt-in STEP translation, 32 MiB initial WASM memory, reproducible local packaging, mapped CAD face minimum distance and JSON witnesses.
- [x] E6 assembly preview — map named STEP occurrences to placed native faces, inspect nested parts independently, and measure across repeated subassemblies. Generic geometry fallback for incomplete matches.
- [x] Retry dense STEP display meshes at lower detail, flag missing faces and retain native B-Rep distance references.
- [x] Allow the STEP reader to grow beyond 128 MiB on demand. Cover the former memory trap with a 720-part regression fixture.
- [x] Raise the STEP file size check to 25 MiB and test the boundary.
- [ ] Rebuild a minimal worker from pinned source, audit embedded components and notices, verify replacement, bound memory and approve a distributable build.
- [x] Broaden STEP assembly coverage across exporters, verify units, preserve names and colors with a full document reader, and add IGES. Verify topology and placement with independent fixtures.
- [x] ENG-01 STEP preview — native face and occurrence area, single closed-solid volume, uniform-density center of mass, mass from entered density, units and SI JSON export.
- [x] ENG-02 STEP preview — native plane, cylinder and sphere inspection, radii and diameters, unsigned reference angles, axis and center spacing, parallel offsets and JSON.
- [x] ENG-03 STEP preview — named per-occurrence densities, whole and visible assembly volume, mass, center of gravity and SI report.
- [x] E5 / IO-02 — Shared built-in mesh format lookup and offline OBJ import with explicit units, selectable named parts and .km restoration.
- [x] E5 / IO-03 — Static multipart glTF 2.0, local companion selection and recovery, repeated placements and portable .km archives.
- [x] E5 / E3 / IO-04 — Opaque base colors and PNG/JPEG textures for static glTF and embedded GLB. Source colors switch, material labels, WebGL caching and CPU sampling.
- [x] E5 / E3 / IO-05 — glTF and GLB alpha modes, metallic and roughness factors, packed maps, source factor inspection and guarded conveyor example.
- [x] E5 / IO-06 — Wavefront MTL libraries, RGB tint, opacity, local PNG/JPEG diffuse maps, staged recovery, geometry-only fallback and portable project saves.
- [ ] Validate independent exporter fixtures, masked edges and layered surfaces on mobile and desktop GPUs. Compare hardware and CPU picks and document differences.
- [x] DOC-01 first slice — one versioned .km project with original STEP/STL/GLB, scale, occurrence materials, gravity and visibility. Save As, download and transactional reopen.
- [x] Open legacy .kerfmesh files and detect renamed project downloads without relying on MIME filters.
- [x] Independent materials and physics source libraries, headless project codec and browser worker adapter.
- [x] DOC-01 — Save committed measurements and reference hints inside .km projects and restore only on matching geometry.
- [x] DOC-01 — Recover the last nonempty dimension list on matching geometry with explicit browser storage opt-in.
- [ ] Extend persistence to document migrations, full project autosave and recovery. Verify native mobile pickers on devices.
- [x] ENG-04 Shared STEP leaf and assembly properties, configurable gravity, force and weight, centroidal inertia, shaft moment and headless SDK example.
- [x] E9 / E24 — Compute principal moments and unique axes for parts and assemblies.
- [x] E11 — Reuse named density presets stored locally for parts and assembly studies.
- [x] E24 — Export a scoped parts CSV with missing values and omissions.
- [x] More finite feature distances, oriented angles, projections, conical and toroidal references, multi-solid leaves, versioned material sources and uncertainty reporting. Keep existing approximate mesh measurements as a separately identified adapter.
- [ ] Validate against analytic fixtures and independently generated CAD reference files; benchmark worker memory, model load, frame time and mobile limits.

## v0.7 — Part and drawing authoring (E2/E4/E6/E16/E24)
- [x] Command-driven sketch geometry and constraints; dimensions, snapping, profiles, planes and parametric feature history with undo/redo.
- [x] Primitives, extrude, revolve, booleans, fillets/chamfers, shells, patterns; stable topology references and explicit invalidation.
- [x] 2D drawings, section/detail views, saved dimensions and annotations, tolerance/GD&T groundwork and neutral exports.

## v0.8 — Assembly and engineering (E8–E14/E25)
- [x] Assembly instances, mates, BOM, interference/clearance, catalog providers, linked/independent library parts and generic routing.
- [x] ASM-01 — Preview a single revolute or sliding joint, including a picked STEP cylinder axis, one optional signed parallel drive and portable .km storage.
- [x] ASM-02 — Ordered tree of parallel drives, branch selection, signed ratios, cycle rejection, portable v3 projects and an interactive three-gear example.
- [x] ASM-03 / S8.5 — Paused-pose mesh clearance, crossing and contact classification, linked or chosen pairs and projected witnesses.
- [x] ASM-04 / S8.5 — Sampled angle and travel ranges with selectable first crossing, minimum gap, sample inspection, progress and cancellation. Tests include a missed crossing between samples.
- [x] ASM-05 / S8.5 — First mesh contact over a straight slide, with witness preview and return to sample.
- [x] ASM-06 / S8.5 — Collision detection switch, automatic pose checks, playback samples and cancellation during detailed inspection.
- [x] ASM-07 / S8.5 — Continuous search for first mesh contact along a rotational range with linked shafts, reverse traversal, witness preview and explicit unresolved results.
- [x] Solid containment, independent reference assemblies and validation of rotational estimates on industrial meshes.
- [x] Versioned local body frames and general joint graph. Validate fixed, revolute and sliding constraints, driven motion, signed ratios, cycle conflicts and clearances on nested fixtures.
- [x] Introduce load cases, bearing restraints, friction pairs and solver diagnostics. Separate geometric interference, dynamic reactions and strength or fatigue assessment. Require reference cases and convergence evidence for each.
- [x] Worker solver APIs, Rapier, validated beam statics and materials; results/heatmaps and engineering report provenance.
- [x] Duct Planner alpha: room, routes, fittings, supports, airflow and verified rule packs. Engineering estimates are not certification.

## Cross-release epic E26 — Engineering Tool Friction

- [x] S26.1 — File guide v1.0, local selection checks and import diagnostics. Show the available readers, STEP preview, companion requirements and external conversion options.
- [x] S26.1 — Verify a permitted assembly against its STEP export. Compare units, occurrence paths, transforms, missing references and lost data. Gate native translation on a licensed adapter and consent.
- [x] S26.2 — Add 500-part glTF examples, local draw statistics, a repeatable CPU benchmark, cached bounds and conservative culling. Check 10M rejection.
- [x] S26.2 — Match translated copies of glTF and GLB primitives, reuse geometry in shaded WebGL batches and retain independent inspection meshes. Report active instance counts and shaded draw calls.
- [x] S26.2 — Stream decoded glTF and GLB bounds, stage large scenes in cancellable groups and reduce small repeated CPU parts during navigation. Check full-detail picks and settled pixels.
- [ ] S26.2 — Verify submitted calls and visual parity on WebGL devices. Qualify cold and warm first views, frame times, peak and released memory, cancellation and recovery on named devices.
- [x] S26.3 — Inspect a static pair, isolate and section it, compare a world-axis size and mesh gap with limits, and export a timed inspection record. Verify with the conveyor example.
- [ ] S26.3 — Have a supplier and a shop-floor reviewer repeat the checks on a permitted assembly without a full CAD seat. Compare accuracy and task times against agreed references.
- [x] S26.4 — Round-trip one local view, comment, section, visibility set and anchored inspection with revision and geometry checks.
- [ ] S26.4 — Verify handoff between supplier and shop-floor devices on a permitted assembly. Keep hosted collaboration subject to E19.

## v0.9 — SDK and release candidate (E15/E17/E18/E20/E22/E23)
- [x] Public versioned API, examples, compatibility tests, app templates, local persistence/migrations, offline packaging and deployment verification.
- [x] Agent-facing document schema and command validation; optional backend behind adapters, later Go gateway/Rust compute where needed.
- [x] Accessibility, performance budgets, security review, licensing evidence, validated golden scenarios, upgrade/rollback procedure.

## v1.0 — Production
Release only after the scoped Viewer and SDK acceptance gates pass. Advanced CAD, drawing, assembly, simulation and Duct Planner releases have independent validation gates; feature parity with established CAD products is a long-term program, not a v1 promise. Publish known limitations, API/version policy, license notices, test evidence and deployment rollback.

## Design principles
Black and white UI with accessible contrast; neutral model shading; browser-first processing; no mandatory backend for local inspection. Preserve existing functionality while evolving the SDK incrementally.

Hosting: Vercel-compatible static build; existing preview remains separate until verified migration. Free hosting eligibility and usage limits must be checked before production use.
