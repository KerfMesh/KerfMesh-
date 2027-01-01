# KerfMesh roadmap to 80% maturity

**26 December 2026 · v125 · Early beta · Production on hold**

The target is a controlled commercial pilot for Interior Designer and Duct Planner on the shared platform. Viewer and Motion Lab remain engineering previews. The previous 55% was a qualitative estimate. It has no test-by-test baseline. The score below starts with documented evidence and measures readiness for this pilot only. Track feature coverage separately in [35 epics](EPICS.md), [product priorities](PRIORITIES.md) and the [engineering checklist](ROADMAP.md).

## Decision rule

Each of 20 checks earns five points after its complete exit test passes. Count **Verified** only. An in-progress row earns no partial credit. To reach 80%, verify at least 16 checks, including **all eight P0 checks** and at least two checks in each of the last three groups. A reproducible loss of work, unit or scale error, access violation, or open release-blocking defect overrides the score. Paid release still requires the commercial, licensing and privacy decisions below.

Use the candidate commit, environment, dated result and reviewer for every decision. Link reproducible tests or sanitized records. Keep personal models, account data and recordings private. Reopen a check if a relevant change invalidates its evidence. The proposed budgets below are pilot targets. Record any agreed change before testing. Owners are roles, not assigned people.

## P0 · Protect work and measure the platform first

| ID | Owner | Exit test | State and evidence |
|---|---|---|---|
| 01 | Workspace | Live dirty add-ins, including inactive ones, request a navigation warning. Clean and disposed sessions do not. No polling. | Verified · v123 [guard tests](tests/unsaved123.test.ts) |
| 02 | SDK | On both planners, run 10 generated save, edit and reopen cycles each. Match project bytes and recalculated outputs. Isolate stored data and clean up on error or cancellation. | Verified · v123 [round trips](tests/projects123.test.mjs) |
| 03 | SDK | Automated quota, full-slot, stale generation, retry, duplicate notification, disabled access and current-download cases preserve the last valid project. | Verified · v123 [storage tests](tests/studio-recovery.test.ts) |
| 04 | Build | Keep Interior entry ≤30 KiB gzip and its initial JS graph ≤76 KiB gzip. Keep recovery UI, catalog, physics worker and assistant panel off this path. Pass both builds and SDK smoke. | Verified · v123 [build limits](scripts/interior-budget.mjs) |
| 05 | Platform QA | On each reference device interrupt each signed-in planner 10 times after an acknowledged checkpoint. Reopen in a fresh session with IDs, units, placements, quantities and prices intact. Test offline, quota exhaustion and two tabs. No silent overwrite. | Open · [restart rehearsal](scripts/restart-check.mjs) and [cross-tab tests](tests/recovery125.test.ts). Signed-in physical device trials pending. |
| 06 | Rendering | Run the 500-part 100k and 1M fixtures and the 10M rejection on each device. For 100k require median first draw ≤3 s and repeat p95 frame interval ≤50 ms. Record 1M limits, fallback, cancellation, picks and cold startup for both planners. No crash or lost edits. | Open · [CPU comparison](scripts/bench-opaque.mjs) and [device runner](tools/device/run.js). Physical frame pacing pending. |
| 07 | Runtime | Measure a 30-minute session cycling both planners and the rotor on each device. After warm-up, repeat 10 open/close cycles. No orphaned workers, tracks or canvases. After settling, retained heap growth ≤10% with comparable tooling. Investigate missing counters separately. | Open · [assembly release check](tools/device/release.js) and [headless rehearsal](scripts/workspace-soak.mjs). The [30-minute browser rehearsal](tests/workspace_soak.py) released tracked resources and measured +9.82% after ten warm-ups. Earlier trials exceeded the heap target. See [measurements](PROGRESS.md). Physical sessions pending. |
| 08 | Mobile QA | Complete create, edit, undo, save, reopen and export in both planners on each device. Test background, rotation, soft keyboard, denied camera, pinch and touch cancellation. No blocked actions, clipped controls or accidental commits. | Open · [Interior](tests/interior_controls.py) and [Duct](tests/duct_controls.py) viewport tests cover part of this |

## P1 · Validate output with practitioners

| ID | Owner | Exit test | State |
|---|---|---|---|
| 09 | Interior | Five furnished reference rooms. Compare placement, door sweeps and quantities against independent measurements. Reconcile costs within 1% using identical rates and rounding. | Open |
| 10 | Duct | Fabricator checks five real routes including hood, elbow, transition, supports and waste. Match part counts and cut dimensions within agreed shop tolerances. Reconcile like-for-like totals within 1%. | Open |
| 11 | Capture | Measure 20 known spans in two lighting conditions per phone. Publish median and worst error. Require 95% within the pre-agreed tolerance and manual correction for uncertain readings. | Open |
| 12 | Simulation | Compare gravity, shaft speed, actuator limits and contact timing to independent fixtures. Freeze units and tolerances before testing. Surface ambiguous joints and unsupported loads. Keep uncalibrated rotor results labelled as examples. | Open |

## P1 · Establish trust and operate the service

| ID | Owner | Exit test | State |
|---|---|---|---|
| 13 | Accounts | Verify each enabled sign-in provider, guest restrictions, expiry, logout and blocked accounts against the hosted service. Verify two users cannot read each other's private data. | Open |
| 14 | Assistant | On both planners exercise 30 supported and 10 invalid prompts each. Require zero unauthorized writes, explicit review, unchanged rejected designs and reversible edits. Test live quotas and provider failure before enabling cloud AI. | Open |
| 15 | Security | Test malformed files, oversized models, blocked permissions and hostile imports. Document retention, deletion and owner access. Resolve high-risk findings before any paid use. | Open |
| 16 | Release | Two consecutive scheduled Node 22/24 runs pass on a release candidate. Rehearse rollback and restore a pre-upgrade file in each app. Record build sizes and migration results. | Open |

## P2 · Demonstrate customer readiness

| ID | Owner | Exit test | State |
|---|---|---|---|
| 17 | Product | Five independent users per planner try the complete workflow. At least four per group finish unaided, including reopening and generating a usable estimate. Record time and friction. | Open |
| 18 | Design | Review mobile and desktop layouts, keyboard navigation, contrast, light/dark themes and fixed rendering references. Resolve every blocking issue and retest with pilot users. | Open |
| 19 | Operations | Publish onboarding, backup and support instructions. Rehearse a user-reported failure from intake to verified fix without collecting private designs by default. | Open |
| 20 | Commercial | Obtain owner and qualified review of distribution rights, privacy terms and support obligations. Test entitlement, cancellation and refund paths in a sandbox before charging. | Open |

## Running the pilot

1. **First milestone, 40 points.** Close 01–08. Start on desktop Chrome, a mid-range Android phone with Chrome and an iPhone with Safari. Record actual models, OS, browser, network and rendering mode. On each device open [Device checks](https://kerfmesh.ideallily8192.chatgpt.site/checks/index.html), choose **Check both planners**, run assembly checks, then **Save report**. Run cold tests three times and keep every result. The generated projects use temporary browser storage. They do not test OS termination, actual downloads, provider sessions or a real device by themselves.
2. **Second milestone, 70 points.** After P0, close 09, 10, 12, 13, 15 and 16. Keep optional capture and cloud actions restricted to verified scopes. Fix discrepancies before expanding pilot access.
3. **Third milestone, 80 points.** Complete 17 and 18. Review blocking defects and the evidence ledger with the owners. Complete 11, 14, 19 and 20 before claiming the corresponding capabilities. No automatic commercial launch.
4. **Every candidate.** Run focused tests and both builds, check the scheduled regression separately and compare retained memory, frame pacing and recovery outcomes against the last accepted candidate.

**v123 evidence baseline · 4/20 verified (20 points), 4 P0 checks open.** This measures demonstrated checks under the new rubric. There is no historical trend yet. [Release evidence](PROGRESS.md) records the tested scope. Capture future results as date, commit, check ID, device, fixture, expected, observed, outcome, reviewer and evidence link.


## 1 January 2027 · Mobile lifecycle

Checks 05–08 remain open. [Interior](tests/interior_touch.py) and [Duct](tests/duct_touch.py) passed edit, undo, file round trips and estimate export at two emulated phone sizes. [Simulated backgrounding](tests/mobile_frames.py) released camera tracks. The [memory results](PROGRESS.md) report the warm-up baselines, driver failures and heap growth separately. Repeat on the reference hardware with real sessions, keyboard and camera permissions.

## 1 January 2027 · Duct Planner 0.17.2

Checks 05–08 remain open. [Browser recovery](tests/planner_recovery.py) now tests ten fresh-page restores per planner with simulated authorization and two-tab conflict handling. [Duct frame checks](tests/duct_frames.py) cover coalesced draws and repeated release. [Cold assembly checks](tests/device_frames.py) measure three fresh browser launches. See [results](PROGRESS.md) for the slow concurrent run as well as isolated timings. Physical-device interruptions, real sign-in, sustained memory and full touch workflows remain outstanding. Verified checks stay at 4 of 20.

## 1 January 2027 · Duct Planner 0.17.1

Checks 05–08 remain open. The [restart rehearsal](scripts/restart-check.mjs) recovered three concurrent files per interruption across ten Node 24 trials. The [touch checks](tests/duct_touch.py) recovered the same saved drawing and CSV at two emulated phone sizes after interrupted gestures and camera denial. The 12 standalone browser scenarios passed locally. Signed-in device recovery, measured physical frame pacing, the 30-minute device session, and the complete mobile workflow on both planners are still pending. Check 16 also needs two consecutive scheduled passes and a rollback exercise. Verified checks remain at 4 of 20.

## v125 evidence update

Check 05 stays open. Ten forced process interruptions followed by ten fresh readers recovered all 20 generated projects and their computed output in Node 24. A desktop browser trial also detected deletion in a second tab before the next edit and reopened a separate copy. See [results and limitations](PROGRESS.md). The remaining evidence requires signed-in sessions on reference devices. Verified checks stay at 4 of 20.

## v124 evidence update

Checks 06 and 07 remain open. The [software comparison](PROGRESS.md) measures CPU draw time independently of presentation. The browser check now supports **Check memory · 10 cycles**. It performs a warm-up and then imports, renders and releases ten 500-part scenes. Save the report alongside the timed assembly trials. Inspect GPU counter increases and repeat the measurement under matching conditions. Missing readings, sampled heap deltas or a short clean run cannot establish the 30-minute retained-memory target. Follow [the device protocol](VALIDATION_V87.md) with the actual planners and rotor. The verified count stays at 4 of 20.
