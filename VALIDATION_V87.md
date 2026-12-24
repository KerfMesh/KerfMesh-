# v87 · Device and reviewer preparation

The fourteen field entries exclude the owner license decision, the distribution build and automatic hosting. Keep all original acceptance criteria. Device readings, participant identity and approval must come from real trials. All assets in this increment use the existing stack, local files and original fixtures.

- E25/E28/E34. Make a provider revision an explicit preview. Reject identical-version conflicts and stale writes. Keep project occurrences pinned. Preserve declared quote number, revision and expiry through export. Never treat supplied metadata as independent verification. Check constrained storage and avoid an automatic persistent-storage request.
- E27/CAP-02. Rigidly align two .kmspace snapshots by matching opposing doorway edges. Use the shared building validator to reject overlapping candidates. Do not resize or rewrite survey evidence. Test a 900 mm door and a mismatched opening. CAP-01/04 need repeatable metric checks and a privacy-safe summary.
- E3/E5. Slice imported B-reps on an SI world plane. Compare a 0.5 mm wall and bore against analytic circles. Show open results and per-occurrence failures, never silently fill a shell. Limit curves and bound the worker.
- E2. Retain committed camera, section and display settings in new projects. Read v1–4 unchanged and reject malformed view data before replacing the document. Recovery must survive a cancelled or failed write.
- E18/E26. Use a separate, opt-in browser workload with no eager load in Interior. Measure known 500-part samples, compare batched and individual draws, distinguish GPU from fallback and report missing counters. Verify timed inspection and handoff results against the same geometry and revision. No file uploads, customer data, automatic acceptance or manufacturing claims.

## Device trials

Open [Device checks](https://kerfmesh.ideallily8192.chatgpt.site/checks/index.html) in the foreground. This is a separate hosted build. No benchmark runs when starting an application. The fixture is generated locally. Record the device model, OS, actual GPU, driver, RAM, power mode and browser separately. The downloaded report includes browser and approximate hardware information. Inspect it before sharing.

1. Use the keyboard and drag the block. Test an interrupted drag with another finger, then place a real component in Interior. Capture any differences. The AR probe only asks whether a session is advertised.
2. Use a fresh browser session for a cold run. Run 100k, repeat in the same tab, cancel the 1M run, restart it, then try the bounded 10M rejection. Use a separate run for each device. Stop if memory or responsiveness degrades. Save the report before navigating away. It keeps the last six runs and forty gestures.
3. Load includes fixture creation, glTF decoding and worker transfer. First draw includes staging. Each pass uses twenty full-detail orbit renders. Render durations on WebGL measure CPU submission. Frame intervals measure spacing of animation callbacks with the page visible. A missing interval means callback timing was unavailable or throttled. Neither number measures GPU execution directly. Compare batched and individual calls and pixel differences on WebGL. A channel delta above three counts as a difference. Inspect the six mask probes and verify an empty bore and a solid ring at each scale. Requested scale and actual framebuffer dimensions can differ.
4. Record process and GPU memory before, during and after closing the tab using device tools. Browser heap counters are optional samples and may report the same origin heap from multiple contexts. Do not add them. Renderer geometry and texture counts are resource counts. Keep a separate baseline for the real Viewer with navigation detail reduction and an authorized industrial model.

## Evidence still needed for each field entry

| Original scope in roadmap order | Evidence available here | Outstanding checks |
| --- | --- | --- |
| Touch, accessibility, storage and prices | Keyboard movement and capacity estimate, local preset checks | Physical touch, assistive technology, storage exhaustion and independent prices |
| Interior rollout | Reviewed definition updates, door alignment, rate provenance | Device timing, broader room shapes, provider and designer pilot |
| CAP-01 | Raw two-point errors against tape or laser | Supported hardware, ARCore and RoomPlan assessment, overlay drift and uncertainty |
| CAP-02 | Four orientations, mismatch and clash rejection | Furnished and irregular rooms, recognition, styles, occlusion, rescan and multi-room registration on hardware |
| CAP-04 | Redacted error export and no camera on the checks page | Independent accuracy, permission revocation, privacy and performance trials before manufacturing |
| Mobile assemblies | Two 500-part workloads and guarded stress import | Physical phones with permitted industrial assemblies, memory pressure and recovery |
| E3 hidden lines | Annulus, three backing sizes and repeated replacement | Phone and desktop GPU pixels on thin features and cutouts |
| E3 caps | Native sections, thin STEP wall and per-part issues | Compare filled meshes with native curves on real devices and imported shells |
| Masked surfaces | Six ray-to-pixel probes with two layers | Independent exporter assets, CPU and GPU comparisons on desktop and mobile |
| Persistence | Project v5, legacy reader and opt-in checkpoint path | Native mobile pickers, migration, interrupted writes and restore on physical devices |
| CAD reference measurements | Native worker timings, analytic checks and cross-exporter fixtures | Independent production files, worker memory and mobile limits on the pilot matrix |
| S26.2 | Draw comparison, cancellation, repeat, render and heap samples | Named WebGL systems, cold and cached views, peak and released process memory |
| S26.3 | Timed comparison on the synthetic roller pair | Independent supplier and shop-floor participant, agreed tolerances and task times |
| S26.4 | Same-package receipt comparison and stale revision rejection | End-to-end exchange between the two participants on their devices |

For the last two rows, use [the inspection example](https://kerfmesh.ideallily8192.chatgpt.site/?demo=review) for practice. Each reviewer should independently open, isolate, section and measure the permitted assembly. Record the agreed reference and deviations. Then exchange the review package and model separately, enter the same revision, reopen and recheck. Save each receipt and compare it against the other session. Confirm a changed revision is refused. A matching receipt only compares mesh values for the same package. It cannot verify identity or accuracy against the agreed physical reference.

## Development measurements

The Linux native worker reported these individual samples. Load includes interpreter-side imports after worker entry. Through display includes report calculation and GLB generation. The base STEP run also requested two measurements and a section. Both STEP exporters use OCCT. The fixtures are generated locally.

| Fixture | Load s | Through display s | Peak RSS KiB |
| --- | ---: | ---: | ---: |
| base.step | 3.788 | 3.878 | 361744 |
| freecad.step | 7.284 | 7.349 | 359080 |
| plate.igs | 7.232 | 7.244 | 356844 |
| moved.step | 4.528 | 4.949 | 359452 |

Chrome in the cloud preview offered Canvas 2D and no immersive AR session. In the initial timer-driven check, repeat render p95 was 63.8 ms at 100k and 739.7 ms at 1M. Both runs matched six of six mask samples. The 100k annulus had a transparent centre and opaque ring at 320 × 240, 640 × 480 and 960 × 720. The 1M run recovered from cancellation and 10M was refused. The browser downloaded the report. These are software timings on generated geometry. The separate frame-interval measurement was added after this run.

A fresh 100k run after the interval change showed 260.6 ms repeat render p95 and six matching probes. Browser animation callbacks timed out, so the page correctly withheld the interval estimate. The variation between runs makes these figures unsuitable as device targets. The Viewer inspection example reported 200.000 mm extent and 8.000 mm separation in 9.2 seconds in one automated session. Both package and receipt downloaded. The independent import, receipt comparison and changed-pose rejection ran in the focused tests.
