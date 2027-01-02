# Progress and handoff · 2 January 2027

## Main branch

### Compound agent operations · 2 January 2027

- [Viewer operations](src/sdk/concept-features.ts) generate mating spur gear and shaft geometry, bolted couplings, grid and circular hole patterns, stepped shafts, custom extrusions, linear repeats and revolved profiles. Up to 64 concept mesh parts are selectable. The original sample and imported-project protection remain in place.
- [Duct Planner](src/addins/duct/agent-network.ts) handles measured extensions, T and Y takeoffs, sizes, flow, fitting rates and endpoint equipment. [Interior Designer](src/addins/interior/agent-layout.ts) checks grouped layouts as one reversible action. The [Android Go worker](tools/phone/README.md) accepts the command examples and uses structured requests with Ollama.
- [Tests](tests/advanced-agent.test.ts) cover actual geometry, OBJ reimport, rollback, locks, collisions and pricing. Phone hardware testing, arbitrary solid editing, load qualification and manufacturing tolerances remain open.

### Android Ollama server and design review · 2 January 2027

- The [Go phone worker](tools/phone/README.md) loads Qwen locally and polls the site over HTTPS. The [one-job relay](site/phone.mjs) uses migration 0010, owner pairing, expiring encrypted requests, signed-in caller isolation and existing daily caps. The device receives the prompt and workspace ID. It has no file or command execution tools. Local commands remain available when disconnected.
- The [Viewer](src/viewer/agent.ts) can propose up to eight positioned concept meshes, protect loaded projects and undo changes. [Interior Designer](src/addins/interior/agent-placement.ts) checks proposed furniture placement. The agent also uses existing Duct Planner routes and Motion Lab study commands. All proposed changes need local review and approval.
- [Relay tests](tests/phone-relay.test.mjs) and [design tests](tests/phone-agent.test.ts) cover review, isolation and validation. Tested Ollama on Linux with one example per workspace and built the ARM64 Android binary. Physical phone installation, pairing, performance and longevity remain to be verified. Treat generated designs as drafts.

### Transparent K3D icon · 2 January 2027

- Removed the navy background from the [header mark](public/k3d.webp), touch icon, [favicon](public/favicon.svg) and plugin logo. The chip keeps its engraving and the same display sizes. The spaces around the braces and pins show the page underneath.
- Refreshed browser icon URLs and the embedded Duct Planner preview. Older v2 and v3 resource links remain valid. The [brand tests](tests/brand.test.mjs) cover transparent image formats and the shared SVG.

### Interactive customer links · 2 January 2027

- From Duct Planner, finish the route or select a component. From Interior Designer, open Budget. Choose **Share 3D design**, then **Design only** or **Include quotation** when pricing is complete. Use Preview, Copy link or Share on WhatsApp. The recipient can rotate and zoom, print an included quotation and follow **Designed with KerfMesh** home.
- The [shared reader](src/share.ts) loads just the selected rendering adapter. [Duct](src/addins/duct/share.ts) and [Interior](src/addins/interior/share.ts) export geometry and optional customer amounts in paise. Exclude account data, camera images, supplier rates, margin fields and raw documents. Design-only snapshots also omit the business and quotation.
- [Version 1](src/sdk/design-link.ts) compresses a bounded snapshot into the URL fragment using browser streams. Anyone with the complete link can view, copy or alter it. It cannot be revoked, and later edits require a fresh link. Confirm unsigned prices with the sender. No server storage, account or additional dependency is required. Existing save rules still apply.
- [Automated checks](tests/design-link.test.ts) cover geometry, privacy, tax and damaged links. Serve the [browser fixture](tests/design-links.html) alongside the hosted build for local QA only. Quoted and design-only views passed at 320, 390, 980 and 1280 px, including view changes, zoom, the WhatsApp URL and brand link. No live message was sent. Standalone and hosted builds passed, with 29,206 bytes for Interior entry and 76,769 bytes for initial JS compressed.

### Compact number fields · 2 January 2027

- Right-align numeric values and use an 8 px corner radius across KerfMesh, both planners, public calculators and offline panel examples. [Shared styles](src/sdk/ui/quantity.css) use 90% of each field’s original height. A 44 px input becomes 39.6 px and a 46 px input becomes 41.4 px. Keep field widths, type sizes, unit conversions, cursor steps and calculator logic unchanged.
- [Layout checks](tests/field_layout.py) measure the rendered inputs and their controls. The separate 44 px minimum for other planner buttons and selectors is unchanged.
- Both production builds and SDK checks passed, including the standalone CPU viewer at 1280 × 800 and gears at 390 × 844. The largest Duct calculator script and styles total 10,932 bytes gzip within the 11 KiB limit. This styling change adds no JavaScript.
- The packaged site passed [editing, unit conversion and undo](tests/quantity.py) at 320, 390 and 1280 CSS pixels and in all three offline examples. The Duct drawing and estimate layout passed at eight widths. Phone checks use Chromium emulation.

### Inline number fields · 2 January 2027

- The [shared field](src/sdk/ui/Quantity.svelte) keeps direct typing and the text cursor in the row. Tap or hold either arrow, or use the arrow keys at a whole or fractional digit. The unit opens inline choices only where conversion is supported. The separate adjustment dialog is retired.
- KerfMesh measurement, drawing, motion, camera, Inputs and configuration fields share the editor with Duct Planner, Interior Designer and the 15 public calculators. Existing descriptors, bounds, staging and command handlers still own edits. The Duct Planner pipe controls keep their original shortcuts until the user positions the cursor.
- [Calculator builds](scripts/build-calculators.mjs) include only the current tool's metadata and preview code. The largest Duct script with its calculator styles fell from 11,208 to 10,878 bytes gzip. The largest Interior calculator script is 10,907 bytes gzip. [Stepping and unit choices](src/sdk/ui/adjust.ts) load on first use on calculator pages and add 1,276 bytes gzip at most. The Interior entry is 29,170 bytes gzip.
- The three [offline panel examples](examples/sdk-v1/template.js) embed the same editor and keep their 126 px fields. The normal SDK API is unchanged. Both application builds, offline SDK packaging, 201 focused tests and the epic register checks passed.
- [Chromium checks](tests/quantity.py) covered the cursor, repeat and release, decimal carries, bounds, conversion, reset, handoff and undo at 320, 390 and 1280 CSS pixels. Checked the 15 calculator handoffs, [Duct layouts](tests/duct-layout.html) from 320 to 1440 px and the standalone CPU viewer at 1280 × 800 and gears at 390 × 844. Phone sizes were emulated. Physical device testing and the scheduled full regression are separate.

### Duct Planner · Drawing and estimate layout · 2 January 2027

- Duct run and By length show the estimate directly below the settings above 800 CSS pixels. Airflow and local exhaust references follow the Duct run estimate. Smaller screens retain the drawing before the estimate, with collapsible settings. The narrow estimate pairs prices with their items and shows the quantity and rate underneath.
- The [shared study view](src/sdk/ui/Study.svelte) passes its calculated result to both columns. The plan and sketch reuse that result without repeating the routing or takeoff calculation. No new dependencies or resize handlers.
- Both builds, SDK checks and 94 focused tests passed. [Browser checks](tests/duct-layout.html) covered widths of 320, 390, 620, 800, 801, 980, 1280 and 1440 CSS pixels in Chromium, including profile and diameter edits, undo, rates, references and switching modes. Physical phone testing remains open.

### Unit capsules and precise number entry · 2 January 2027

- Tap the unit at the right of a number to change the entry unit or step the whole and decimal parts separately. Adjust by 1, 10, 100 or 1000, or by 0.1, 0.01 or 0.001 where the field permits. [The editor](src/sdk/ui/adjust.ts) shows the converted value before Apply. Changing the entry unit by itself makes no project edit.
- Shared by the 15 guest calculators, study parameters, Inputs, Duct Planner controls and Interior Designer inspector. The original input handles validation, preview, undo and handoff. Integer inputs stay whole. No new data collection, storage or packages.
- [The guide build](scripts/build-calculators.mjs) reads the existing field registries. The largest Duct calculator and its styles total 11,208 bytes gzip under the 11 KiB limit. The adjustment panel adds 2,554 bytes gzip on first use and is included in the opt-in Duct offline cache. Interior entry 29,184 bytes gzip.
- Both builds, SDK checks, 173 focused tests and [Chromium integration checks](tests/quantity.py) passed. Checked decimal increments, conversion, cancellation, limits, guest preview, handoff and one-step undo at 320, 390 and 1280 CSS pixels. [Workspace checks](tests/workspace_panel.py) dismiss the first-use Duct guide before testing panel controls.

### Duct Planner 0.27.1 · Live landing pages · 2 January 2027

- All eight [Duct Planner guides](https://kerfmesh.com/duct-planner/) now render live SVG previews from [existing study results](src/addins/duct/quick-result.ts). Compare entered and suggested diameters, inspect the developed sheet, check the hood opening or follow the requested duty on [three fan curves](https://kerfmesh.com/blower-selection-calculator/). The drawings are illustrative. Supplier data and study formulas are unchanged.
- Phone layouts place the drawing above the inputs. Expand stock settings or charges as needed. Invalid entries pause the drawing and disable the link. The existing URL fragment keeps guest inputs local during handoff.
- [One script per calculator](scripts/build-calculators.mjs) uses 6,552–9,089 bytes gzip, previously 9,964. The 1,957-byte compressed stylesheet brings the largest combined total to 11,046 bytes, under the new 11 KiB guard. No extra dependencies, viewer, WebAssembly or animation loop.
- 105 focused tests passed, including [preview checks](tests/duct-previews.test.ts). Both builds, SDK smoke tests and [guest browser flows](tests/duct_quick.py) passed at 320, 390 and 1280 CSS pixels. [Landing checks](tests/landing.py) cover script startup on all Duct Planner and Interior Designer guides.

### K3D across workspaces · 2 January 2027

- Restored the [approved engraving](brand/KerfMesh-K3D.png) in all 13 workspaces, public guides, sign-in, owner pages and the ChatGPT preview. Replaced theme-dependent colors and enlarged existing header marks by 10%. New add-in launchers use the same 30.8 px chip as the mobile viewer and retain their Apps action.
- [Header image](public/k3d.webp) is a lossless 188 × 144 WebP from the 1094 × 840 region starting at (80, 207). The touch icon uses the centered 1140 px square. The [plugin and browser SVG](public/favicon.svg) keeps its vector engraving and scales about the center. The [56-second walkthrough](public/duct-plugin/duct-walkthrough.mp4) carries the new chip in all seven sections. The [MCP resource](site/mcp.mjs) uses a new URL and still serves prior v2 links.
- 144 focused tests, both distributions and SDK checks passed. Interior entry 29,148 bytes gzip. The [self-contained preview](site/check-mcp.mjs) is 73,782 bytes gzip against 96 KiB. Chromium checked image decoding, width and header overflow for 22 cases at 320, 390 and 1280 CSS pixels, including the 13 apps, three themes, offline viewer, stitching pen, widget and three guides. Physical phones and native ChatGPT UI remain unverified.
- Reset the shared divider height and border on the [workspace chip](src/workspace/studio.css). The [stitching pen check](tests/stitching_pen.py) measures both dimensions against the image aspect ratio to catch a 20 px height cap even if the CSS width is correct.

### Interior Designer 0.31.0 · Guest calculators · 2 January 2027

- The [room guide](https://kerfmesh.com/interior-designer/) and six feature pages now offer live plans, wardrobe elevation, clearances or an INR breakdown before launching the editor. The [handoff](src/addins/interior/quick-plan.ts) reuses room fields, placement checks and catalogue bounds. The [preview](src/addins/interior/quick-preview.ts) uses the editor's wall quantities and budget. Links include only the selected tool and its bounded numeric inputs. Plain examples and existing projects still open independently.
- Both builds, 93 focused tests, SDK smoke checks and licence checks passed. The standalone calculator module is 11,431 bytes gzip against 12 KiB. The Interior entry is 29,145 bytes gzip against 30 KiB. No new dependencies. A sweep across minimum, default and maximum values verified 1,161 round trips and 54 blocked placements.
- [Browser checks](tests/interior_quick.py) cover guest editing, reset, malformed values, sign-in on save, one isolated script, anonymous launch attribution and static fallback across seven pages at 320, 390 and 1280 px. Mobile coverage uses Chromium emulation. Pricing is illustrative. See [calculator scope](src/addins/interior/SPEC.md#guest-calculators) for opening, furniture and layout assumptions.

### Viewer toolbar · 2 January 2027

- The 3D Viewer and 2D Drawing [toolbar](src/workspace/AppBar.svelte) now uses the homepage's [K3D artwork](public/k3d.webp). On phones the chip stays visible when the wordmark collapses. The paths ship inline for offline use.
- Added a [stitching pen regression check](tests/stitching_pen.py). Verified the mark visually on both workspaces and checked the pen header at 320, 390, 690 and 1024 CSS pixels in Chromium. Passed 25 focused Node tests, both builds and SDK smoke checks.

### K3D icon · 2 January 2027

- Adapted the owner's turquoise braces and six-pin chip into the [engraved K3D artwork](brand/KerfMesh-K3D.png). The [plugin logo](plugins/kerfmesh-duct-planner/assets/logo.svg) and mobile touch icon retain the engraving. The [favicon](public/favicon.svg) and inline marks use higher contrast at small sizes. The homepage, account pages and isolated duct preview require no new script or remote asset.
- Passed 31 focused tests covering [icon consistency](tests/brand.test.mjs), account pages, analytics and the duct integration. Checked the homepage in Chromium at five widths from 320 to 1440 pixels in all three themes, the account template and the packaged 360 px preview in light and dark. The preview was 55,726 bytes gzip against 96 KiB. Verified the plugin ZIP locally.

### Wheel-driven pen and rotor breakaway · 2 January 2027

- The [stitching pen](https://kerfmesh.com/?demo=stitching-pen&study=physics) now opens the connected drive. Original keyframe playback is separate under `&study=clip`. The [shared solver](src/sdk/SPEC.md#wheel-drive-and-constraints) checks drive paths, reflects inertia and loads, and stops at declared contacts. Wheel torque is the only drive input.
- [Geometry checks](tests/pen-geometry.test.ts) remove the clip tracks, measure both wrist pins through a revolution, check the lower frame, and test spreader clearance against thread segments over two cycles. [Fault tests](tests/wheel-drive.test.ts) lock the wheel, disconnect each link and block the slide. A weak jaw caught the strand, then slipped under a simulated 0.367 N load with 0.259 N grip. Nominal simulation yielded 12 reloads and 50.4 mm of feed.
- [Kestrel STEP](tests/rotor-step.mjs) moved 52 of 64 parts on shaft torque, held on insufficient torque, rejected four missing-link variants and stopped at 36.28° on the test obstruction. The shaft solution differed by less than 10⁻⁷ rad after halving the integration step. The browser exercise also covers pressure cutoff, drag and stop release.
- Focused checks passed for 185 simulation, geometry and viewer tests plus the two epic register checks. Standalone and hosted builds passed. Browser coverage uses emulated viewports. Bench loads, complete solid clearance, auxiliary transmission hardware, thread interlocking and actual blind-hem performance on folded cloth remain unverified.

### Duct Planner 0.27.0 · P0 mobile preview and directory preparation · 2 January 2027

- The installed private ChatGPT tool returned all five [example layouts](tests/fixtures/duct-review.json). A browser test host exercised 320, 390 and 590 pixel cards and the editable rooftop handoff. Native phone rendering and staged prompt selection still require confirmation.
- Added [mobile coverage](tests/duct-mobile.test.mjs) for preloaded and late results, duplicate deliveries, host failures and framing. The route stays interactive with either the standard MCP Apps bridge or ChatGPT compatibility events.
- Added one anonymous read-only guest route for the [distribution package](plugins/kerfmesh-duct-planner/README.md). The package includes review cases and links to a rendered walkthrough, support and data handling pages. No directory submission, domain verification or publisher agreement was made.

### Public guide navigation and search visibility · 2 January 2027

- The homepage links to all 19 other canonical pages in its static main content. Two native disclosure controls group room and duct tools. Calculator and technical examples link to related tasks without launching an editor.
- Guide previews use existing local images. All guides have canonical breadcrumb trails. Both site verification tags and the existing sitemap URLs are preserved.
- [Discovery regressions](tests/public-links.test.ts) check all 20 pages. [Browser coverage](tests/landing.py) checks the directory with and without scripts, touch targets and page widths. Google indexing is an external check and can change independently of a build.

### Duct Planner 0.26.0 · P0 ChatGPT preview · 2 January 2027

- Added the read-only [MCP endpoint](site/mcp.mjs) and a self-contained 3D widget. Both the editor and preview use the add-in’s site drawing, mesh and gesture code. Opening a link creates a fresh study with checked fields. Saving and sync still require the existing account checks.
- [Focused tests](tests/duct-mcp.test.mjs) cover protocol discovery, malformed and oversized messages, route rejection, round and rectangular layouts, mesh parity, saved-file precedence and a 15 m rooftop example. [Packaged Worker check](site/check-mcp.mjs) exercises the compiled tool and resource.
- Browser checks used a local MCP Apps host at 350 and 694 pixels. Real ChatGPT client coverage, physical phone checks, public directory approval and independent engineering validation remain separate.

### Duct Planner 0.25.0 and search conversion · 2 January 2027

- Two new [public tools](src/addins/duct/SPEC.md#guest-calculators) calculate kitchen exhaust demand and compare three published fan curves. The eight interactive pages share one 9,964-byte gzip module. Both new guides link to Duct Planner and appear in the 20-page sitemap.
- The hosted [owner dashboard](site/README.md#owner-analytics) compares search landings with first successful app opens by page and source. Migration 0009 adds daily aggregates. A 30-minute same-tab window avoids persistent visitor IDs. Referrer loss and blocked requests limit accuracy.
- Passed 92 focused Node tests, both builds, SDK checks and 24 calculator browser cases at 320, 390 and 1280 px. Covered empty proxied POST streams in the acquisition endpoint. Checked the packaged migration with synthetic data, the dashboard at three widths, the homepage at five widths, guest gating and offline sync. No physical-device or live search-volume assessment.

### Duct Planner 0.24.0 · 2 January 2027

- Six public pages now offer five [guest calculators](src/addins/duct/SPEC.md#guest-calculators). The main guide and area guide share one calculator. The other four cover sizing, sheet cost, canopy panels and mixed estimates.
- The standalone module reuses registered fields and planner calculations. Its production build enforces one script under 12 KiB gzip. The handoff uses a validated fragment with visible numbers and choices only. Existing drawings and sign-in rules for saving are unchanged.
- [Round-trip checks](tests/duct-quick.test.ts) cover pricing, airflow conversion, field bounds, malformed links and saved-project precedence. [Guest browser tests](tests/duct_quick.py) exercise mobile and desktop guides, reset, validation, fallback and transfer into the editor. Physical phone checks remain open.

### Search visibility and 3D platform · 2 January 2027

- Retain both Google verification tags for the original host and the kerfmesh.com URL-prefix property.
- The hosted build renders the public homepage as HTML. The [engine illustration](src/platform-home/flange.ts) compares a cylinder, triangular faces and a section without starting a CAD kernel. The public site links to actual examples, SDK templates and four new [technical guides](scripts/engine-guides.mjs).
- [Discovery checks](tests/discovery-engine.test.mjs) cover 18 canonical pages on kerfmesh.com. [Browser coverage](tests/landing.py) checks responsive layouts, interactive views, lazy loading and direct workspace entry. Search indexing and placement require independent verification.

### Duct Planner 0.23.0 · 1 January 2027

- P1 items 17–18 add [frozen quotes, private price comparisons and offline jobs](src/addins/duct/SPEC.md#quote-revisions-and-offline-sync). Normal project files stay on v12. The optional service worker starts only on request. Jobs sync through new D1 migration 0008 using account-scoped version checks.
- [Browser tests](tests/duct_sync.py) exercise offline reload, edits, reconnect and conflict copies using fixture accounts. [Worker tests](tests/duct-sync.test.mjs) exercise identity isolation, concurrent writers, block checks and frozen history with SQLite. Field trials on physical phones and a real two-account production test remain open.

### Stitching motion and close-up · 1 January 2027

- [Mobile study](https://kerfmesh.com/?demo=stitching-pen&study=physics) now runs at the estimated 1.2 seconds per stroke or quarter speed. Pickup tracks the jaw. Cloth, cut edge and weave move with the feed. Spring supports, light reflections and contact shading are visible in the dedicated study.
- [Response tests](tests/stitch-response.test.ts) link shaft drag to signed cloth deflection and loop movement to tension. At pickup, estimated clearance falls from 0.027 mm on flat fabric to 0.016 mm under load. At 360 steps per press the revised model completes 12 strokes with 0.292 N peak tension and 1.164 N peak feed demand. Sticky thread stalls before the second reload.
- [Geometry tests](tests/pen-geometry.test.ts) check the solved thread path against both tines during successive transfers. The cam and loop guides are prescribed. The estimates need bench calibration and an independent seam test.

### Duct Planner 0.22.0 · 1 January 2027

- [Fabrication and cutting](https://kerfmesh.com/?app=kerfmesh.duct&site=fabrication) covers P1 items 14 and 15. Each flat blank carries its job ID into SVG/DXF drawings and SVG/CSV stock layouts. On the 26-blank sample, default stock drops from seven to six sheets. The optimizer fits rectangular envelopes. It does not cut inside holes or perform freeform nesting.
- [PDF floor plans](https://kerfmesh.com/?app=kerfmesh.duct&site=pdf) covers item 16. A second measured distance must agree within 2%. The local calibrated image can be hidden, replaced or cleared. Saved projects keep numeric settings and traced geometry only. File v12 reads v1–11.
- [Fabrication checks](tests/duct_shop.py) and [PDF tests](tests/duct_pdf.py) exercise 320, 390 and 1280 px, including invalid stock, downloads, undo, cancellation and saved-file privacy. CPU and WebGL coalesce four zoom inputs into a single draw with no idle redraws. Ten WebGL reopen cycles released their buffers. The heavy modules load only on request.
- [Shop assumptions](src/addins/duct/SPEC.md#fabrication-and-cutting) need physical verification. Fitting takeouts, T/Y openings, round reducers, shop trials, device trials and P1 items 17–18 remain open.

### Guided stitching pen · 1 January 2027

- [Try the force study](https://kerfmesh.com/?demo=stitching-pen&study=physics). E9 adds an on-demand reel, guide friction, spring and fabric probe. The viewer reuses the existing pen and clip renderer with separate cloth, jaws, pads, feet and thread. No new dependency.
- [Geometry](tests/pen-geometry.test.ts) measures the original seat, fixed foot gap and keeper interference. A revised guide path and a relief of 0.22 mm on each blade clear the sampled rigid surfaces. Raised pads are the intended compliant contact.
- [Numerical checks](tests/stitch-press.test.ts) cover 12 cycles and eight stopped trials. Default estimates give 50.4 mm feed, 298.94 mm reel payout, 0.293 N peak tension and 1.162 N peak feed demand against 1.20 N traction. An extra 0.03 mm offset or increasing cloth thickness to 1.2 mm loses capture. A 45 mm reel reaches the third press and stops with two complete stitches.
- [Touch checks](tests/stitch_physics.py) cover CPU and WebGL, repeated presses, reduced motion, camera changes, failures and return to playback. [Assumptions](src/sdk/SPEC.md#filament-and-stitch-study) need physical testing. The model prescribes the loop path and cannot prove interlocking.

### Duct Planner 0.21.0 · 1 January 2027

- [Rooftop example](https://kerfmesh.com/?app=kerfmesh.duct&site=balance) for P1 items 12–13. Balance predicts open outlet flows at fixed total demand and gives the pressure and equivalent K to add at each terminal. Velocity switches between design and open conditions, splits trunk readings at each takeoff and labels excess speed with dashes and arrows. The existing price, input, Undo and file version 11 paths retain the selected model.
- Fan curves checks the [March 2022 S&P USA STXD tables](src/addins/duct/SPEC.md#catalogue-limits) at three rated speeds. The example needs 1,500 m³/h at 139.10 Pa. The closest row predicts 1,604.2 m³/h at 159.09 Pa and 164 W shaft power. Missing input, unsupported intersections and motor overloads cannot yield a recommendation. Balance and blower exports exclude prices. Field commissioning, grease suitability, exact motor availability and physical device performance remain unverified.
- 252 focused tests passed, including [independent flow splits](tests/duct-balance.test.ts), [velocity sections](tests/duct-velocity.test.ts), [intersections](tests/duct-curves.test.ts) and [pricing and exports](tests/duct-duty.test.ts). [Touch tests](tests/duct_balance.py) used 320, 390 and 1280 px and local account fixtures. The existing controls, outdoor blower, drawing, quote, touch, CPU and WebGL checks also passed.
- The unchanged 76 KiB shared startup gate caught extra framework code from an SVG attribute spread. Explicit geometry attributes kept the Interior startup graph at 76,353 bytes. Duct and SiteDrawing JS grew by 51 and 378 bytes at gzip level 6 compared with the previous live build. Balance and velocity share a lazy view. The manufacturer comparison loads separately. A local Node 24 sample of 700 three-hood calculations after 120 warm-ups took 0.27 ms median and 0.89 ms p95 for drawing, pressure, balancing, two velocity layouts and curve screening, excluding browser rendering.

### Imported glTF and GLB animation · 1 January 2027

- [E5 and E3](src/sdk/SPEC.md#imported-motion) extend the worker, SDK and Viewer to preserve node motion and animated positions. A separate, demand-loaded preview keeps measurements at rest. No new runtime dependency. The [Blender converter](tools/blender/README.md) runs outside the browser.
- [Import](tests/clip-import.test.ts), [sampling](tests/clip-player.test.ts) and [browser](tests/clip_browser.py) checks cover clips, shape changes, bounded decoding, archiving, controls and renderer isolation. Chromium checks use desktop WebGL and mobile-size CPU rendering. Physical phone performance and real mechanism behaviour remain unverified.
- [Stitching pen](https://kerfmesh.com/?demo=stitching-pen) loads the original GLB example on request. The [mobile check](tests/stitching_pen.py) covers automatic looping in Detail, reduced motion, scrubbing, fitting and returning to the sample.

### Duct Planner 0.20.0 · 1 January 2027

- P1 items 9–11 in the [20-feature roadmap](src/addins/duct/ROADMAP.md). [Try the three-hood example](https://kerfmesh.com/?app=kerfmesh.duct&site=air). Hoods & air connects canopy drops, combines named outlet flows, previews stock sizes with locks and checks friction and fitting losses on each fan path. Quotes include all hoods and drops. Shared sections contribute once per path. Missing required coefficients block the critical result and pressure CSV.
- The example uses 1,500 m³/h and a 5 m/s target. Sizing keeps 8.075 m of measured route, with B2 changing from 98.37 to 32.44 Pa. [Independent pressure checks](tests/duct-pressure.test.ts) reproduce 14.25 and 45.85 Pa. Review the [assumptions](src/addins/duct/SPEC.md#pressure-method-and-limits) with the installer. Branch balancing, measured fan data and physical device verification remain open.
- File version 11 retains versions 1–10. Five files generated with 0.19.0 retained every existing field, centreline, support, length and total, including ₹10,452.31 for the shop. Node 24 builds and 234 focused tests passed. [Touch tests](tests/duct_air.py) covered 320, 390 and 1280 px, loading on demand, CFM input, size locks and blocked geometry, a new transition, CSV, undo and reopening with local account fixtures.
- At gzip level 6, Duct JS grew by 1,597 bytes and SiteDrawing by 802. The editor loads 8,627 bytes of JS and 894 bytes of CSS on first use. A local Node 24 sample of 700 three-hood checks after 120 warm-ups took 0.25 ms median and 0.58 ms at p95 for analysis and checked sizing, excluding UI and rendering. [Chromium checks](tests/duct_frames.py) on join, network and air batched four zooms in one redraw, stayed idle and released the WebGL buffer across ten reopen cycles per drawing. CPU fallback also stayed idle.

### Duct Planner 0.19.0 · 1 January 2027

- [P0 items 3–5](src/addins/duct/ROADMAP.md) add T/Y takeoffs, local section sizes and detour review to Site drawing. Use [Branch / size](https://kerfmesh.com/?app=kerfmesh.duct&site=network) or tap the blocked straight direction in the [detour example](https://kerfmesh.com/?app=kerfmesh.duct&site=detour). Apply and Undo each affect one transaction. Earlier projects migrate to version 10.
- Drawing, 3D, mounting schedule, CSV, prices and PDF share the same geometry. The [independent costing case](tests/duct-network-price.test.ts) totals ₹6,853.60. Match each outlet to one horizontal parent span, omit unpriced totals and suppress single-run blower duty recommendations for networks. See [scope and limits](src/addins/duct/SPEC.md#branches-local-sizes-and-automatic-routes).
- The editor and route search load together on demand (5,355 gzip bytes of JS). Against 0.18.0, Duct went from 37,943 to 40,943 and SiteDrawing from 19,764 to 22,145 gzip bytes at level 6. No dependency or additional render loop. Direction previews avoid redundant project copies, and study validation reads field constraints without cloning input descriptors.
- Node 24 builds, Svelte checks and 213 focused tests passed. The [Chromium workflow](tests/duct_network.py) exercised adding both junctions, changing size, 3D, missing prices, removal, automatic preview, cancel, undo and beam editing at 320, 390 and 1280 px. Four files generated by 0.18.0 preserved lengths, paths, supports and totals. The shop example remained ₹10,452.31. Hosted account calls use test fixtures. Physical device and fabrication checks remain open.

### Duct Planner 0.18.0 · 1 January 2027

- Added the [20-feature sequence](src/addins/duct/ROADMAP.md). First P0 increment for 1, 2, 6, 7 and 8 reuses site and section quantities, INR rates, the input registry and save authorization. Version 9 stores business name and margin, and migrates earlier studies. Network editing, supplier history and quote revisions remain open.
- The quote panel loads on demand. With gzip level 6, hosted Duct JS grew from 37,261 to 37,943 bytes and SiteDrawing from 19,709 to 19,764. QuotePanel JS is 5,054 bytes compressed and absent from the initial requests. No additional dependency or rendering loop.
- Production builds, type checks and SDK checks passed. Focused [pricing tests](tests/duct-quote.test.ts) and [browser tests](tests/duct_quote.py) cover guest gating, missing rates, quantity and margin math, migration, phone sharing with fixtures, download fallback and PDF structure. Inspected one A4 shop PDF at ₹10,452.31. Touch, controls, blower and frame tests passed in Chromium, including CPU idle and ten WebGL reopen/release cycles. Actual phone share targets and physical site quantities need field checks.

### Mobile rendering and memory · P0 05–08 · 1 January 2027

Duct Planner 0.17.3 and Interior Designer 0.30.1 share the manual camera renderer. A burst of four rotation updates now draws once per frame. The software path reused one colour buffer over 20 additional rotations at fixed size. Matching depth storage is cleared before reuse. [Frame tests](tests/mobile_frames.py) cover WebGL and Canvas 2D, resizing, idle frames, camera stop and explicit restart. [Pixel tests](tests/camera99.test.ts) cover transparent backgrounds and stale depth.

Interior no longer retains the last uploaded colour frame for picking or resets an unchanged canvas size. Leaving the page suspends the room viewport. A pinch interrupted at 140% previously continued to 200% after blur. [Touch tests](tests/interior_touch.py) and the [Duct workflow](tests/duct_touch.py) passed at 320 and 390 px with simulated sessions and camera denial. They check undo, reopen and identical estimate exports. The keyboard test resizes the viewport. Document visibility is simulated because this headless shell keeps tabs visible. [Recovery](tests/planner_recovery.py) passed 10 fresh-page recoveries per app plus the storage and authorization failure cases.

**Memory investigation.** On 5b89ede, two warm-ups plus four measured cycles left seven detached canvases and increased the JS heap by 28.87% from the warmed baseline. A document keyboard listener kept each closed rotor scene reachable. Motion Lab 1.0.1 disconnects controls before Svelte removes the canvas. The first room was also reachable from a stylesheet preload callback. Room panel imports now run outside the component instance. Browser automation can itself retain element handles, so the rehearsal uses coordinate input and boolean readiness checks.

The [single-tab test](tests/workspace_soak.py) used Chromium 141.0.7390.0 with SwiftShader, a 390 × 844 touch viewport, synthetic camera input and the checksum-verified STEP runtime. Each cycle opens and closes a Duct drawing with 3D and camera, an Interior room with pinch input, and the 64-part Kestrel rotor during playback. After settling and two garbage collections, every sample had zero live workers, camera tracks and tracked detached canvases. One built-in viewer canvas remained. The measured window starts after warm-up and ends at the first complete cycle after 1,800 seconds. Concurrent runs share host resources. Counts are main-page JS heap bytes and exclude GPU memory.

| Warm-up cycles | Measured cycles | Elapsed | Baseline bytes | Final bytes | Growth |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2 · development build | 56 | 1811.5 s | 9,387,228 | 12,377,216 | +31.85% |
| 5 · driver stopped | 55 | 1691.9 s | 10,377,040 | 12,362,892 | +19.14% |
| 10 · driver stopped | 50 | 1404.5 s | 10,846,908 | 12,378,480 | +14.12% |
| 10 · release with cached fixtures | 108 | 1825.8 s | 11,631,156 | 12,773,296 | +9.82% |

The final run passed the 10% warmed heap check by 0.18 percentage points. Relative to its first cold cycle, growth was 41.23%. The main document and built-in viewer retained 5,364 DOM nodes and 131 listeners across all 118 readings. These comparisons are sensitive to compilation, the test driver and warm-up duration.

**P0 07 remains open.** The first run preceded the component size refactor and exceeded the 10% limit. In two more runs Playwright's Node driver exhausted its 2 GiB heap after 60 total cycles, including warm-ups. The table includes their last complete samples. The test now serves the pinned engine and STEP sample from isolated browser Cache Storage, avoiding repeated transfers of large fixtures through Playwright. The production files are unchanged by this test adapter. Each cycle still checks the runtime bytes, compiles the kernel and parses the assembly. A separate diagnostic run found that Chromium code entries grew by 2,146,412 bytes between cycles 2 and 10 while object entries grew by 8,048 bytes. Between cycles 10 and 20 these increases were 349,968 and 2,604 bytes. This prompted the ten-cycle warm-up comparison. No compiled bytes were subtracted from any result. A separate Node 24.24.0 rehearsal ran for 1,800 seconds with 180 cycles, 540 generated projects, zero occupied recovery slots and 19,207,488 to 20,507,896 heap bytes (+6.77%). It does not exercise browser rendering.

Run `node --expose-gc --import tsx scripts/workspace-soak.mjs 1800 10`. After `npm run build`, set `KM_OCCT` to the directory containing the pinned replicad_single.js and replicad_single.wasm files. Run `python tests/workspace_soak.py --seconds 1800 --warmup 10` with Python Playwright. The optional `CHROMIUM` variable selects the browser. Use the same warm-up count and browser build for comparisons. Test physical Android, iPhone and desktop next. Preserve the raw 10% gate and measure native resources separately.

**Build and frame checks.** 158 focused tests, both builds, SDK smoke, both mobile control suites and four deployment domain tests passed. Initial Interior gzip was 29,131 bytes for the entry and 76,353 bytes for the static JS graph. The [100k fixture](tests/device_frames.py) matched all six picks in each of three new processes per backend. Median first draw measured 313 ms on Canvas 2D and 263.1 ms on WebGL 2 with SwiftShader. Repeat p95 intervals were 25.8, 60.6 and 31.4 ms on Canvas and 94.7, 99.0 and 105.1 ms on SwiftShader. Both backends missed the 50 ms target in at least one trial. These are software renderers on the test host. Physical device checks remain open.

### Duct Planner 0.17.2 · 1 January 2027 · P0 05–08

Recovery compares the serialized browser value with each new write before acknowledging it. A mismatch pauses updates to an existing copy. Failed initial writes stay off. The check cannot guarantee persistence through power loss or make local storage transactions atomic across tabs. Apps → Device recovery shows the last confirmation and identifies the workspace copy. Sign-in and opt-in requirements are unchanged.

[Mobile recovery](tests/planner_recovery.py) matched every project field across 10 new-page reopenings per planner in Chromium 141 at 390 × 844. The session provider was simulated. At 320 × 640, ignored writes, quota errors, failed save authorization, retry and a deletion in another tab preserved open edits. The Node 24 interruption check also recovered 30 generated projects. [Readback tests](tests/recovery125.test.ts) failed on the old implementation and passed after the fix.

The 3D view now renders the latest camera pose and route labels together. [Frame checks](tests/duct_frames.py) measured four zoom changes in one display frame. WebGL drew four times before the change and once afterward. The software fallback also drew once. Neither backend redrew while idle. The WebGL test verified buffer deletion on ten further open and close cycles. [Touch workflows](tests/duct_touch.py) passed at 320 and 390 px.

[Assembly checks](tests/device_frames.py) used the 480 × 360 Canvas 2D fixture in a 390 × 844 emulated viewport. Under concurrent browser load, repeat p95 reached 194 ms for 100k triangles and 628 ms for 1M. Both matched all six picks. The 10M import was rejected and the memory check completed ten cycles without GPU counters. In isolation, two batches of three cold Chromium launches had 100k median first draws of 278.2 and 326.5 ms. Repeat p95 values were 25.0, 24.3, 27.0 and 30.8, 26.0, 27.6 ms. These timings describe the test host only.

After npm run build, use Python Playwright to run the linked scripts, passing --cpu to device_frames.py. CHROMIUM optionally selects a headless shell. Both builds and SDK checks passed. Interior entry gzip was 29,142 bytes and initial JavaScript was 76,371 bytes.


### Duct Planner 0.17.1 · P0 05–08

A touch held on the column plan while rotating from 320 × 640 to landscape could land on Undo and remove the previous pipe. Column and blower drags now cancel on a second contact, lost capture, viewport resize, blur or visibility change. The SVG keeps capture until browser release and prevents a second synthetic tap. Duct run endpoints change only on a completed tap. No file format, calculation, sign-in policy or renderer change.

[Chromium touch checks](tests/duct_touch.py) at 320 × 640 and 390 × 844 cover both orientations, cancelled edits, undo and redo, blower reach, pinch and reset, camera denial, save and reopen, matching project values and identical estimate CSV. The session and permission responses are fixtures. Run after building with Python Playwright and optionally set CHROMIUM to the headless shell. [Controls](tests/duct_controls.py) now identify the guide's Back button separately from the pipe direction.

[Restart checks](scripts/restart-check.mjs) recovered 30 generated projects after ten forced Node 24 interruptions. Each cycle compares both bytes and recalculated results for Interior Designer, a straight duct estimate and an independently priced rooftop drawing. Signed-in physical device trials remain open.

### Viewer section picks · E7 / E23

[Run 53080574291](https://github.com/KerfMesh/KerfMesh-/actions/runs/53080574291) stopped after Flip on the 992 × 691 CPU canvas. The old (70, 10) mm probe projects to (607, 457) px inside the horizontal span of the floating tray. Playwright reported Saved dimensions at that point. The open STL adds an issues row when the section worker finishes.

The [smoke test](tests/browser_smoke.py) waits for the report, checks the button separately and verifies that the same exposed point reaches the canvas before and after Flip. Desktop uses the X cut and touch uses the Y cut. [Ray tests](tests/inspection.test.ts) retain the original probe and verify both replacements. Viewer code and performance budgets are unchanged.

The test waits for the numeric distance after the two markers appear and allows the section worker up to the existing 10-second page timeout for the assembly report. All 12 standalone scenarios passed locally on Chromium 141 with two workers. The focused Node 24 runs passed 143 tests including rendering and recovery. Scheduled Node 22 and 24 runs remain separate evidence.

### Shared Google sign-in · 29 December 2026

Motion Lab, Interior Designer and Duct Planner now use the KerfMesh account page with Google's official button. The owner enters through `/analytics`. Customer APIs ignore other managed identities, including previously registered accounts. Legacy data stays separate. No membership, billing or block state is copied by email. Authentication stays outside guest editing and the GIS script loads only on the sign-in page.

[Session tests](tests/analytics90.test.mjs) exercise Google exchange with a local test key, legacy-session denial, owner authorization and all three app IDs. [Access tests](tests/access89.test.mjs), [people](tests/people111.test.mjs), [profile](tests/profile91.test.mjs) and [agent](tests/agent113.test.mjs) cover sign-in, registration, blocks, guest saves and cloud usage. Live provider consent, branding approval and the new domain need separate confirmation.

### Planner guide discovery · 27 December 2026

The homepage footer now links directly to the two existing guides. Workspace launch links and the no-script fallback are unchanged. The [discovery tests](tests/discovery110.test.mjs) check that the guides link onward to all eleven feature pages. No pages, dependencies or sitemap entries were added. All 25 focused tests passed across discovery, feature launches, access, the homepage and epic references. Chrome displayed both guide links in preview and on the public site. After deployment all 14 URLs returned HTTP 200.

The hosted [metadata](site/metadata.html) now includes Google's verification tag for the public URL prefix. Google rejected the implicit HTML head during verification. The entry template now explicitly encloses the metadata in the head, with a focused check for placement. Keep the tag in place for future ownership checks. Verify ownership and submission status in Search Console separately from indexing.

### v129 · Blower comparison, outdoor costs and four-point AR

Duct Planner 0.17.0 adds a collapsed [blower comparison and quote](src/addins/duct/SPEC.md#outdoor-blowers), itemised CSV, separate outdoor allowances, and v8 .kmduct migration. E13 remains partial. E22 accepts direction-first dictation and support rates with review. Duct Planner and Interior Designer 0.30.0 share ceiling-first room capture with approximate edge selection. Camera pins request a fresh frame after a miss and confirm against the original reference. The burst is limited to one second plus candidate confirmation. Camera references are session-only.

A simulated en-IN transcript in a 390 px browser produced a 6.6 m plan with an exterior blower. The 3D control and blower editor worked. At 320 and 412 px the sample quotation added ₹10,525.50 to ₹5,894.83. [Regression tests](tests/duct129.test.ts) cover migration, pricing, pressure bounds and rotated room coordinates. Physical microphone, device-specific WebXR and on-site recovery latency remain unverified. E12 and E22 remain partial.

### v128 · Outdoor blowers and reviewed duct routes

Duct Planner 0.16.0 adds three [blower routes](src/addins/duct/SPEC.md#outdoor-blowers), a side preview, plan and 3D fit, and an editable v7 .kmduct project. A maximum of four additional spans connects the first pipe to a schematic blower. Ordinary indoor boundary checks remain in force. Prices are partial. The assistant can propose a measured route on an empty drawing and connect a blower to an existing route. Speech input is optional and never applies a change by itself. E13 and E22 remain partial.

Focused checks cover all three paths, opening fit and conflicts, quantities, mesh coordinates, v6 migration, reviewed changes and undo. A desktop browser exercise created a 5 m run, required a roof height, then displayed a 10.625 m connected run in 3D. Physical-device dictation, phone layout, exterior obstructions and fabrication allowances remain unverified. The full suite stays on the daily schedule.

### v127 · Duct Planner workflow guide

The [ten-step guide](src/addins/duct/SPEC.md#workflow-guide) covers room setup, section selection, sheet and pipe rates, stock, routing, supports, hood settings, the site total, the separate estimate and export. The Duct add-in supplies content and uses the study toolbar's optional help slot. Explicit shortcuts use existing commands and focus the drawing controls or input group. Guide navigation keeps project values unchanged. Direct calculator, assistant and saved project launches avoid automatic help. Local storage holds only the dismissal flag for this guide.

111 focused tests passed. Browser preview exercised all ten actions and the return to the planner after completion. Phone viewport checks use 320 and 390 CSS pixels. Physical phone checks and the full morning regression remain separate.

### v126 · Platform website and three featured workspaces

The [public entry](src/portal.ts) loads a dedicated [homepage](src/platform-home/home.ts) or the existing studio on demand. Motion Lab, Interior Designer and Duct Planner get direct links, feature navigation and assistant entry points. Apps → All apps retains the other packages. Midnight, Light and Graphite apply to the website. The original Kestrel STEP study supplies 36 sampled poses for a pausable 3D GIF. Private STEP geometry stays out of the release.

[Motion Lab](src/addins/motion/SPEC.md#design-assistant--v126) now supports the shared local assistant, command previews, history, undo, redo and optional authenticated provider translation. E1, E8, E16 and E22 remain partial. The maturity gates are unchanged.

74 focused tests, both builds and SDK smoke passed. The Interior entry measured 29,141 bytes gzip. Its initial JS graph including the portal and studio measured 76,319 bytes gzip against 77,824 allowed. Desktop preview opened all 64 Kestrel parts with 52 moving and applied a reviewed damping change from 0.0176 to 0.01936 N·m·s/rad. Checked the homepage at 320 and 390 CSS pixels and switched between dark and light. Provider execution, physical phone trials and the scheduled regression remain separate checks.

### v125 · P0 recovery after interruptions

[Check 05](MATURITY.md) remains open. [Workspace recovery](src/sdk/SPEC.md#cross-tab-recovery--v125) checks active checkpoints on storage notifications, return to the foreground and page restore. A changed, missing or inaccessible copy pauses writes. An unavailable hosted session also pauses updates. The workspace shows a review action before another edit. Apps → Device recovery shows the last local update and offers an authorized retry, separate slot or current download. A failed separate save preserves the old retry target. E1, E2, E13 and E16 remain partial.

48 focused tests passed. The [restart rehearsal](scripts/restart-check.mjs) interrupted ten Node 24 writers after checkpoint acknowledgement. Ten fresh readers matched all 20 generated Interior and Duct projects byte for byte, including IDs, and matched recalculated output. The lifecycle rehearsal completed 60 cycles across 180 projects in 60 seconds and left zero storage entries. Both builds and SDK smoke passed. Interior entry measured 29,089 bytes gzip. The initial JS graph measured 75,214 bytes, up 488 bytes from v124.

In a two-tab desktop browser test, removing a generated Duct copy in one tab raised a warning in the other before editing. A separate copy restored updates and reopened with the original 250 mm diameter and ₹6,643.81 estimate. This used the static build. Real signed-in restarts, physical phones, long sessions and scheduled full regression remain pending. Simultaneous writes between generation validation and storage remain a risk.

### v124 · P0 rendering and memory checks

[Checks 06 and 07](MATURITY.md) remain open. E3, E8, E18 and E26 stay partial. The [software renderer](src/sdk/SPEC.md#opaque-software-rendering--v124) skips uncovered pixels and delays shading for plain opaque geometry. Motion Lab skips unused vertex normals in software. [Device checks](tools/device/release.js) now runs a warm-up and ten assembly load, draw and release cycles with optional heap and GPU observations.

The [benchmark](scripts/bench-opaque.mjs) alternated v123 and v124 on Node 24 at 480 × 360. CPU draw times exclude import, simulation, composition and input. All 132 timed frames matched v123 byte for byte. Private geometry stays out of the repo and deployment.

| Scene | Frames | Median ms, v123 → v124 | p95 ms, v123 → v124 |
|---|---:|---:|---:|
| 500 parts, 100k triangles | 60 | 41.19 → 20.56 | 80.60 → 44.53 |
| 500 parts, 1M triangles | 24 | 274.74 → 101.03 | 380.81 → 155.10 |
| Kestrel rotor | 24 | 10.78 → 6.28 | 20.43 → 11.32 |
| Private 93-part rotor | 24 | 37.41 → 20.73 | 49.66 → 38.33 |

105 focused tests, both builds and SDK smoke passed. Interior measured 29,101 bytes gzip at entry and 74,726 across initial JS. The staged Canvas browser matched all six picks per assembly. Repeat draw p95 was 69.8 ms for 100k and 251.0 ms for 1M. Frame intervals and GPU counters were unavailable. Ten cycles completed with a sampled JS heap increase of 41.75 MiB. Repeat with comparable garbage collection and retained-object measurements before closing check 07. Signed-in restart, physical phone workflows, frame pacing, 30-minute mixed sessions and scheduled regression remain pending. Verified checks stay at 4 of 20.

### v123 · Pilot readiness and P0 recovery

[Roadmap to 80%](MATURITY.md) defines 20 checks. Checks 01–04 have automated evidence. The other four P0 checks need physical devices and longer trials. E1, E2, E13, E18 and E28 remain partial.

The [shared workspace guard](src/workspace/unsaved.ts) requests a browser warning for unsaved edits in participating add-ins, including hidden ones. Identical automatic checkpoint updates skip the write after validating ownership. A changed or missing target pauses recovery. Apps opens the recovery UI on demand. [Device checks](tools/device/index.html) now compares 10 generated rooms and 10 duct plans after edits and reopening. Project data stays outside the report. No new dependency or save permission.

64 focused tests passed including [document links](tests/epics.test.mjs), which now verify Markdown headings separately from file paths. Both builds and SDK smoke passed with zero Svelte diagnostics. Interior entry measured 29,105 bytes gzip and the static JS graph measured 74,724 bytes, up 53 bytes from v122. The isolated checks also built with neither optional planner installed. A 45-second [lifecycle rehearsal](scripts/workspace-soak.mjs) passed 45 cycles across 135 generated projects and ended with zero stored entries. The rehearsal now expects an identical generation only when document bytes are unchanged.

Desktop browser preview matched all 20 project checks and rejected the 10M import. The 500-part 100k Canvas run matched six picks and measured 2,233 ms to first draw and 198 ms p95 repeat render time. Browser frame intervals were unavailable. This result does not clear the performance gate. Signed-in restart, native warning dialogs, physical phones, the 30-minute trial and scheduled full regression remain unverified.

### v122 · Contact, pressure cutoff and blade loads

E8 and E9 remain partial. The [shared assembly motion SDK](src/sdk/SPEC.md#contact-and-rotor-loads--v122) now resolves a normal impact along a constrained path, checks cylinder pressure during travel and feeds blade drag and lift torque into shaft dynamics. Viewer and Motion Lab expose the optional pressure limit. Motion Lab also exposes blade elements and a selected contact pair or test stop. New inputs use INPUT-01. Existing settings keep the new loads and limit off. The hosted assembly-motion module is 17.09 kB gzip and the separate Rapier worker starts only on arming. No new dependency.

66 focused tests, both builds and SDK smoke passed. The packaged Motion Lab test covered four-bar motion, the 64-part Kestrel, axial flow, mobile layout, lazy contact worker activation and impact pause. Viewer pressure checks passed on the private 93-part rotor. On both rotor sweeps a synthetic mid-stroke overload held the three actuators at +0.446, −0.297 and +0.297 mm and travel resumed after unloading. A 10 mm test stop with restitution 0.35 reversed the shaft near 36.3° and 37.4° respectively. No private geometry is distributed.

On the 93-part sweep, 6,000 interleaved samples per variant with eight 1/240 s substeps, reactions and pose sampling gave median / p95 / p99 in ms of 0.032 / 0.705 / 3.235 for v121, 0.028 / 0.470 / 2.797 for v122 defaults and 0.034 / 0.659 / 3.504 with blade elements and armed clear contact. One pair scan including engine setup took 83 ms and the gap table used 5,768 bytes. These measurements exclude rendering and do not establish mobile frame rates. The enabled features add some tail cost.

Contact is one sampled convex pair at fixed cylinder strokes. Concavities, sustained friction and sub-sample impacts remain open. Pressure cutoff assumes a mechanical hold and does not solve fluid transients. Virtual blade dimensions and aerodynamic coefficients are illustrative. Measured calibration, wake interaction and added blade inertia remain open.

### v121 · Continuous three-leg swashplate travel

E8 and E9 remain partial. [Viewer and Motion Lab](src/sdk/SPEC.md#flow-limited-actuator-travel--v121) now use a constrained travel profile and a worker table for shaft response and individual actuator force and pressure estimates. Controls use INPUT-01 and default to 200 mm² and 1 mL/s per cylinder. Optional friction and aggregate air drag in Motion Lab default to zero. The table adds 108 KiB per transition. The on-demand hosted assembly-motion module is 14.43 kB gzip. No dependency was added.

66 focused tests passed, including [an independent sinusoidal lift model](tests/travel.test.ts), a non-closing intermediate, drag signs and flow limits. Both builds and SDK smoke checks passed. Separate integration of the private 93-part rotor used 270 and 540 equal steps over a 1.125 s command (+3, −2, +2 mm), starting at 0.4 rad and 1.4 rad/s under −Y gravity, uniform 2700 kg/m³, without motor, damping or external loads. The three legs stayed seated within 0.001 mm. Final angular speeds differed by less than 0.000001 rad/s. Integrated actuator work was 0.02908 J and the change in kinetic plus potential energy was 0.02913 J, a 0.16% discrepancy. This is a numerical consistency check with the same geometry assumptions. Packaged Viewer and Motion Lab checks covered the 93-part reference, stroke changes, hydraulic inputs, mobile-width layout and four-bar regression. The CPU Viewer recorded 20 visible angle updates in 3.56 seconds in a software-rendered browser. No private geometry is distributed.

The new [Kestrel sample](src/addins/motion/SPEC.md#rotor-sample) has 64 solids and 52 shaft-driven occurrences. An independent Open CASCADE intersection check of the exported initial pose found no pair with overlap above 0.01 mm³. At 90° the four grip pitches respond differently to the preset. The nominal 3° plate reaches 3.99°. Under the same energy test, integrated leg work and energy gain differed by 0.19%. The STEP is fetched only on request.

Physical calibration, pressure-limited hydraulic motion, contact and bearing reactions, rotor airflow, and physical Android profiling remain open. Full regression stays with the scheduled run.

### v120 · Three lower actuators

E8 and E9 remain partial. [Viewer](src/viewer/SPEC.md#swashplate-actuators) and [Motion Lab](src/addins/motion/SPEC.md) share a [constrained swashplate solver](src/sdk/SPEC.md#three-actuator-swashplate--v120). A, B and C change rod extensions relative to the imported pose. The confirmed setpoint is held during each shaft sweep. Changes run on demand in the retained worker. Zero restores initial lengths. Invalid closure retains the last valid path. Version 7 STEP projects can store a nonzero setting. Original geometry stays unchanged.

With the private 93-part reference, strokes of +3, −2 and +2 mm changed tilt from 8.16° to 9.19°. Checked five settings at 721 positions each for seated eyes, fixed feet, aligned cross-pins and commanded lengths. All four grip centres travelled 360° with the shaft on the adjusted path, checked independently from their world positions. At 90° their individual pitch changes were +4.70°, −3.52°, +19.40° and −20.06°. Reversing occurrence order preserved tilt and corresponding pitch. No private geometry is distributed.

62 focused tests passed, including [spatial closure and worker lifetime](tests/actuators.test.ts). Both builds and SDK examples passed. Packaged Viewer and Motion Lab checks covered setpoint edits, a non-closing request, recovery, shaft direction, playback, project settings and a four-bar regression. Browser widths are emulated. Full regression remains scheduled.

A warm Node comparison of 5,000 updates per case at simulated 30 Hz measured median physics plus mesh update times of 0.13 ms on v119, 0.14 ms at v120 zero stroke and 0.16 ms at the adjusted setting. This excludes import, inference, UI and rasterization. Transform and dynamics tables remain 3.57 MiB per path. Extra held transforms are stored once per setting. The original and replacement paths briefly coexist while updating.

The spherical centre is fixed. Four insert bores and two mounting yokes were aligned for preview only. The ±5 mm range is an exploration bound. Further work includes measured joint limits, independent physical validation, continuous actuator drive, reaction loads, friction, contact, aerodynamics and physical Android profiling.

### v119 · Viewer assembly drive

E8 and E9 remain partial. [Viewer motion](src/viewer/SPEC.md#step-linkage-playback) defaults to automatic linkage detection on multi-part STEP imports. On the private 93-part case, Y operates the shaft with 67 moving parts and 26 held. The lower controls are held and four bores are aligned for display. X and Z tilt the assembly together. At 92° the four pitch changes were +3.3°, −2.5°, +18.1° and −19.0°. No customer file is included. Results depend on assumed constraints and loads and lack hardware validation.

58 focused tests passed. Both production builds and SDK examples passed. Checked 720 shaft positions against the same closure solver. Independently tracked the world azimuth of each of four grip centres over 720 half-degree increments. Each advanced in the shaft direction on every increment and completed 360°. The CPU-only browser test observed 29 angle updates in 3.54 seconds on the private case, including rendering. It created one solver worker through axis changes, playback and reopening. The cached rotor trajectory occupied 3.57 MiB in transform and physics tables. A warm Node benchmark of 5,000 updates at simulated 30 Hz measured a median 0.12 ms and p95 0.19 ms including stepping and mesh transforms. This excludes import, inference, UI and rasterization. Physical Android testing and scheduled full regression remain open.

### v118 · STEP assembly motion

[Motion Lab](src/addins/motion/SPEC.md) uses the shared assembly-motion SDK. Open STEP or try the original four-bar assembly. Inference is provisional and has one independent drive. Contact dynamics, arbitrary mate recovery, multiple active drives and physical validation remain open.

71 focused tests, both production builds and the SDK examples passed. [Packaged browser checks](tests/motion_lab.py) covered WebGL and software rendering, a force offset, the four-bar example and the private assembly. The private 93-solid reference produced 67 moving and 26 held parts. Four follower deltas agreed with the independent reference sweep within 0.001° at 720 half-degree positions, including reversed order with names and occurrence IDs replaced. This tests numerical consistency against the same inferred mechanical assumptions. It does not validate actual hardware. No private STEP data is bundled.

### v117 · Interior Designer property controls

Design now puts dimensions and position first, with a swipeable scene selector on mobile. Labelled controls illustrate floor plans, openings, hinges, snap angles, measurement sources and finish swatches. Physics and Budget share the responsive editor. The groups use existing registered fields with draft values, Apply, Cancel, Locate and Undo. Invalid proposals disable Apply. No new dependencies, pricing rules or file format changes.

149 focused tests passed, including [binding coverage and conditional fields](tests/inspector117.test.ts). The [offline browser test](tests/interior_controls.py) passed at 320, 360 and 390 px in portrait, 800 px in landscape and 1280 px on desktop. Both builds and the SDK examples passed. The compressed Interior entry measured 29,165 bytes. Physical keyboards, phone hardware and the scheduled full regression remain unverified.

### v116 · Mobile drawing controls and chat focus

The assistant uses a single rounded focus cue with regular text and a smaller composer in short viewports. In Site drawing, Pipe pairs diameter or side with length. Rectangle retains both section dimensions. Four labelled plan arrows select the first direction using the existing nextWay binding. Add and Undo remain separate actions. View controls group rotation, zoom and presets, and hood dimensions use two columns. No changes to drawing calculations, file formats or agent providers.

101 focused tests passed. [Browser checks](tests/duct_controls.py) exercise shape changes, section sizing and placement, Undo, chat input focus in a shortened viewport, rotation, zoom, reset and equipment actions at 320, 360, 390 and 1280 px. Physical phone keyboards and the scheduled full regression remain unverified.

### v115 · KerfMesh design assistant and planner control refresh

Both planners offer a bottom-right sparkle launcher. Command prepares explicit field edits. Agent reads the current document and can answer dimension questions, calculate a summary, interpret relative changes and resolve a follow-up against one eligible input. Changes still require E22 review, explicit Apply and a current binding. History keeps the last 20 structured answers and applied edits in memory per binding, omitting raw prompts. An already available browser language model can translate a request on explicit selection. The on-device and cloud paths share the command validator.

Duct Planner has mobile bottom actions beside the assistant. Interior Designer adds live area, cost and budget calculations in review. The inspectors, shared library and navigation use a common line icon component. Only that new UI import was added to the SDK import allowlist. Performance and source limits are unchanged.

111 focused tests passed, including mocked AI providers, history isolation, units, revisions, validation and normal Undo. The standalone and hosted builds, SDK examples and 30,059-byte compressed Interior entry passed. The [browser checks](tests/workspace_panel.py) cover both planners at 320, 390 and 1280 px. Real browser-model inference, physical phones and the scheduled full regression remain unverified. Cloud credentials were unavailable. Local mode is limited to registered design inputs and supported requests.

### v114 · Shared workspace panels and mobile planner controls

Updated the on-demand Apps, Inputs and Library panel for both planners. Inputs starts with all registered fields, retains the expandable source tree, and shows units alongside editable values. Usage counts appear in Frequent. Pin and Locate have named icon buttons. Switches keep a touch area around a compact indicator. The review strip shows proposed changes before Apply. Search no longer takes focus when opening the panel on touch screens. Library pagination stays in the results flow, and workspaces without a library grant skip catalog refresh. The narrowest Interior toolbar prioritizes direct Inputs access over the app title. Duct mode selection uses two rows on phones.

97 focused checks passed. Both distributions, SDK examples, dependency checks and the 30,608-byte compressed Interior entry passed the build gates. The [browser test](tests/workspace_panel.py) uses a local client build with guest session responses. Both planners passed at 320, 390 and 1280 px. Physical phones, other browser engines and the scheduled full suite are outside this check.

### v113 · KerfMesh Assistant for both planners

The new on-demand AI button loads the current add-in's command vocabulary. It prepares model-validated input proposals through E22, asks for separate Apply, and preserves normal Undo. Duct previews include the study results and warnings. Local prompts are private and have no daily quota. Cloudflare Workers AI and optional OpenAI use the [authenticated server](site/agent.mjs) with explicit opt-in, 10 attempts per user and 150 total per UTC day. See the [setup and limits](site/README.md). D1 migration 0007 adds counters. Adjusted the existing v112 budget assertion so missing totals fail the test and pass strict type checking.

62 focused checks passed, including SQL quota enforcement and mocked binding, REST and optional OpenAI transports. Browser fixtures at 360 and 1300 px previewed, applied and undid an 8 m duct with 315 mm diameter and a 6 × 5 m room with a ₹185,000 target. Both rejected repeated no-op edits in the UI. Verified SDK smoke tests, public and hosted builds, and a 30,606-byte compressed Interior entry. Cloud provider credentials were absent. Live inference, physical phones and the full scheduled regression suite remain unverified. No automatic edits, autonomous object creation or route geometry editing.

### v112 · Feature pages for both planners

Six Interior Designer and five Duct Planner pages link to built-in tools and editable examples. Both planner guides link to their respective pages. The public sitemap lists the homepage, two guides and eleven feature pages. See [regeneration instructions](site/README.md) and [launch tests](tests/feature112.test.ts).

93 focused tests passed. Svelte checks, production builds and SDK smoke checks passed with an Interior entry of 30,557 bytes gzip. In the browser preview each of the eleven main actions opened the expected mode, selection or input group. No physical phone test or Google indexing confirmation.

### v111 · Owner user directory

Hosted Profile and Analytics link to [Users and activity](site/README.md). D1 migration 0006 adds profiles, app totals and recent sign-ins while preserving existing memberships. Owner-only filtering, Excel download, block and unblock, and manual plan labels are available. The directory separates signup, observed login, last app and most-opened app. Guest tracking remains aggregate. No historical identity inference or payment processing.

23 focused tests cover auth, analytics, owner access, management, exports, profile, SEO and epic references. Builds and SDK checks passed. The packaged Worker rendered sample data at a 360 px viewport and generated a workbook checked with openpyxl. Live provider sign-in and a physical device remain unverified.

### v110 · Public planner guides

Added static guides at /duct-planner/ and /interior-designer/ with worked examples, individual canonical URLs, WebPage metadata and direct launch links. Hosted Profile and the JavaScript fallback link to both. The sitemap includes three public URLs. The wildcard crawl rule stays open. Search indexing and recommendations remain unverified. No ads or tracking changes.

Focused checks cover both guides, the public sitemap, hosted access, Profile and the epic register. Device and full regression checks remain separate.

### v109 · One-tap routing

Duct Planner 0.15.0 uses one validated input command for a horizontal guide tap in Plan and 3D. The measured length, Add and Undo share one row. Horizontal shortcuts add directly, vertical controls and camera placement retain previews, and blocked paths remain editable. A cube opens the 3D view controls.

67 focused tests passed, including [one-tap placement, undo, redo, save, new headings and obstructions](tests/quick109.test.ts). Both builds and SDK checks passed. Browser checks at 320 and 360 px covered immediate placement, edited length, blocked turns, manual Add, Undo and vertical preview. Physical phone testing remains open.

### v108 · Dotted paths in Plan and 3D

Duct Planner 0.14.0 projects measured directions from the open end. Both views share the same placement validation, labels and hit testing. The 3D view uses the SDK orbit projector. Dotted options reflect room and obstruction limits. Changing the preview does not place a section or update the estimate. The current horizontal length survives a switch to Straight. Camera placement retains the single turn preview.

62 focused tests passed including [guide selection and projection](tests/guides108.test.ts). Both builds, SDK checks and static checks passed. At 360 px, browser checks covered all three directions in both views, taps on dots and labels, unchanged preview totals and drag rotation. Physical phone and tracked session testing remain open.

### v107 · Elbow direction and correction

Duct Planner 0.13.0 rotates plan arrows to follow the incoming pipe, labels the destination wall and supports taps relative to the open end. The measured length controls the new span. The preview uses the placement calculation, highlights the new turn and pipe in 3D and the camera, and leaves saved geometry and totals alone. Invalid placements show a warning. The last open horizontal elbow can flip sides as one validated command. Vertical and equipment connections are excluded.

56 focused tests passed, including [direction, correction, geometry and rendering checks](tests/elbow107.test.ts). The turn checks cover all four incoming headings and both sides. Camera projection stays approximate without AR. Both builds and SDK checks passed. Browser QA at 360 px confirmed wall taps in Plan, placement and flip in 3D and a preview over a simulated camera. Physical phone and tracked session validation remain open.

### v106 · Camera controls on narrow screens

Duct Planner 0.12.1 and Interior Designer 0.29.2 share a camera panel with separate wrapping rows for video, browser and photo actions. Viewer sidebar layout rules were assigning both action groups to grid row four. The viewer’s dimming overlay and hidden footer hints are now scoped to their own containers. A failed camera request can report an explicit page policy restriction. No new permissions are requested automatically. The browser link carries no drawing or media.

94 focused tests passed, including [camera policy and CSS regressions](tests/camera106.test.ts). Both distributions and SDK checks passed. Browser QA at 360 px confirmed separate camera, browser and photo rows in both apps. Duct at 320 px also passed button bounds and a simulated retry into live video. Physical device permissions and native file pickers require device testing.

### v105 · Mobile duct routing and camera stability

Duct Planner 0.12.0 has five touch tools, one active panel and a plan that accepts a column tap or drag. Camera and 3D modes keep their previews while the column plan opens. Coordinates can be entered in metres. The [site model](src/addins/duct/site-plan.ts) supports up and down elbows, horizontal continuation, schedule elevations, level-specific rod lengths and a top hood connection that only adds the remaining drop. Low ceilings can require lowering the run. Vertical supports, rectangular quarter-roll transitions and alternative hood ports remain open.

Normal camera placement in both apps holds the last valid alignment briefly with a warning, smooths small shifts and checks rotated descriptors against the original view. The model still hides during sustained loss. Matching remains approximate and limited to one active preview. Check physical Android and iOS devices, low-texture ceilings, camera permission and drift on site.

95 focused checks, both builds and SDK checks passed. At 360 px, a column tap and drag updated both coordinates, a 275 mm drop connected to the hood at 2.45 m and a simulated live view recovered after an obstruction and a tilted return. See [mobile and geometry checks](tests/mobile105.test.ts) and [synthetic camera tests](tests/view-match103.test.ts).

### v104 · Touch navigation

Duct Planner 0.11.1 and Interior Designer 0.29.1 use [shared gestures](src/sdk/view-gestures.ts) to orbit with one finger and pan, zoom or twist with two in the normal camera and photo preview. Move remains available for one-finger placement. Pinning locks manual alignment. Duct 3D uses focal-length zoom and screen offsets to keep zoom centred between the fingers. Interior Room and Lens accept twist within the existing camera limits. Plan and Front stay upright. View motion makes no project edits.

88 focused checks passed including [seven gesture groups](tests/gestures104.test.ts). They cover pointer transitions and cancellation, zoom bounds, twist, panning, perspective anchoring and fixed Interior views. Both builds and SDK checks passed. Simulated browser touches doubled zoom, turned the overlay 90° and moved it 40 px right and 20 px down in both apps. The room canvas styles are scoped so the Interior overlay matches the video bounds. Physical multi-touch and browser-specific cancellation still need testing on Android and iOS.

### v103 · Return to a pinned view without AR

Duct Planner 0.11.0 and Interior Designer 0.29.0 share [Pin this view](src/sdk/ui/NormalCamera.svelte) for live normal camera placement. Align the model against a scene with distinct fixed features, tap the button and wait for View matched. The overlay hides on loss and returns after two consistent matches. A single [worker](src/sdk/view-match.worker.ts) starts on demand and uses the visible video crop at up to 320 pixels on the long side and 10 samples per second. A slow start or interrupted stream hides stale results. The reference is a set of local feature descriptors in memory, discarded on unpin, closing, resizing or stopping the camera. Project files, input history and measured dimensions are unchanged.

54 focused checks passed including [six groups of registration and lifecycle tests](tests/view-match103.test.ts). In a simulated browser stream a tube and a cabinet disappeared on a different scene and returned on a translated and tilted view. The original view restored the duct alignment at 120% zoom. A blank scene failed the pin check. The simulation exposed an initial worker timeout, addressed with separate stale-frame handling and a regression test. Real phone accuracy and false matches in kitchens remain unverified. This is approximate visual alignment from a nearby viewpoint, without depth, cross-session recognition or a room-scale 3D anchor.

### v102 · Shared camera recovery

[Normal camera placement](src/sdk/ui/CameraBackdrop.svelte) now distinguishes blocked access, missing video, busy hardware and blocked autoplay in Duct Planner and Interior Designer. The camera provider can relax video constraints once and supports browsers without AbortSignal.any. A local still photo can back the same editable 3D view. Browser links exclude project data. No tracking, depth or automatic measurements are inferred from normal video or photos.

48 focused checks passed including [camera recovery and cancellation](tests/camera102.test.ts). Both builds and SDK checks passed with zero Svelte warnings or errors. A simulated browser denial, local photo, fallback stream and manual playback retained a 275 mm duct at 120% visual zoom. Physical Android and iOS permissions, native picker behaviour and field alignment remain unverified.

### v101 · Duct Planner 0.10.1

[Pipe controls and practice drawing](src/addins/duct/SPEC.md#site-drawing) show the shape choices, bounded dimension adjustments, current span edits and relative straight or 90° joint options directly in Site drawing. A blank drawing requires a first pipe. The [practice link](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=join) starts with one editable tube. Files take precedence over link parameters. A shared section still applies to the full connected run.

92 focused checks passed, including [joint, size, undo and launch cases](tests/duct101.test.ts). Svelte diagnostics found no errors or warnings. Physical camera and on-site validation remain open.

### v100 · Duct Planner 0.10.0

[Site drawing](src/addins/duct/SPEC.md#site-drawing) stores a connected run in room coordinates, with elbow joins, paired ceiling rods, column routing, a vertical hood connection and a grill table. File format 6 reads versions 1–5. Tracking uses three floor references on each visit. The normal camera supports a two-point screen adjustment. The shop example loads in one undoable command.

128 focused checks passed, including [nine site cases](tests/duct100.test.ts). Both builds, SDK checks and the 395-source architecture check passed. Interior entry gzip is 30,442 bytes. The browser rejected a crossing, routed around a column, attached equipment and retained four spans during two-point matching. The preview browser had no camera. Physical site accuracy, occlusion, structural design and fabrication validation remain open. One profile, one level, one manually entered column and 24 horizontal sections are supported.

### v99 · Shared manual camera placement

Duct Planner 0.9.0 and Interior Designer 0.28.0 use the same [on-demand camera view](src/sdk/ui/CameraPlacement.svelte). Open Place in camera, Camera during furniture placement, or Scan room. If AR is unavailable, the normal camera opens with manual fields and a 3D overlay. Measured values flow through project validation. Screen alignment is temporary. There is no world anchor or occlusion in normal camera mode. Linked dimensions remain in Design.

119 focused tests passed, including [video lifecycle, capability, measurement and transparent rendering checks](tests/camera99.test.ts). Production builds and both SDK distribution checks passed. Interior entry compressed to 30,429 bytes against 30,720. A simulated browser stream exercised the duct and canopy controls, a 3.75 m section at 120% zoom, a 1.17 m cabinet height through confirmation, and room width application. Screenshot capture timed out. Verify the live composite, permissions and orientation changes on phones. Physical AR tracking remains an open hardware check.

### v98 · Duct Planner 0.8.1

The plan now precedes the estimate and shows segment lengths. On phones the parameters and additional tools can collapse. Browser checks at 320, 390 and 550 CSS pixels included the hosted profile control, mode changes and expanded inputs. The [50,000-case audit](src/addins/duct/SPEC.md#quantity-and-drawing-audit) found a one-paisa overcharge at an exact pack boundary in case 13,073. The [estimator](src/sdk/estimate.ts) now accounts for floating-point noise at whole packs and rounds the integer price product once. The rerun passed with 225,000 faces and 6,250 circular openings. 145 focused tests passed, including the [boundary regressions](tests/duct98.test.ts). The lifecycle exerciser now includes mixed estimate and transition histories.

[v98 validation results](src/addins/duct/SPEC.md#validation-on-25-december-2026) include 3,294 successful synthetic project checks across two overlapping runs, 1,098 of them in Duct Planner. An offscreen rendering check covered 1,288 camera views. Hardware AR validation remains open.

### v97 · Duct Planner 0.8.0

[Estimate](src/addins/duct/SPEC.md#exhaust-estimate) uses the shared estimator for measured pipe, sheet, an adapter and optional components. The 140 focused tests include [the mixed price, takeouts, stock, charges and v4 migration](tests/duct97.test.ts). Browser checks confirmed ₹5,130 and ₹9,128.12 with the default hood. Undo removed the hood from scope. Mixed lengths are a takeoff only. The room route remains a separate study mode and does not verify a connected mixed assembly.

### v96 · Duct Planner 0.7.0

[Transition and panel drawings](src/addins/duct/SPEC.md#transition-and-panel-drawings) share hood pricing, Inputs, 3D and the [Sketch drawing writer](src/sdk/drawing-output.ts). The 126 focused tests include [T1 and v3 migration](tests/duct96.test.ts). Browser checks verified the two aligned offsets, the mirrored 500 / 538.52 mm developments, identical ₹649.24 totals and undo. Corrected the outside-face identification of left and right hood panels. Size copy is a snapshot. Verify receiving CAD, tabs and allowances before fabrication.

### v95 · Duct Planner 0.6.0

[Shared tracking and spatial rendering](src/sdk/SPEC.md#shared-tracked-surfaces) power Duct Planner's [interactive 3D and camera previews](src/addins/duct/SPEC.md#3d-preview-and-live-placement). The 114 focused tests include [geometry and simulated XR lifecycle checks](tests/duct95.test.ts). Browser review verified software rendering, the aperture and underside, zoom, bend and support markers, and the manual fallback. WebGL2 and immersive AR were unavailable on the test browser. Verify a real phone, drift and recovery separately. Session-local marks are discarded on exit. No real-world occlusion or saved anchors.

### v94 · Duct Planner 0.5.0

The [host launch policy](src/workspace/startup.ts) opens Duct Planner by default. Viewer bookmarks, explicit app links and the standalone Viewer retain their behaviour. [Hood sheets and By length](src/addins/duct/SPEC.md#measure-and-sketch) share Inputs, history, reports, cost allocation and study files. V1 and v2 studies migrate to v3. The [86 focused checks](tests/duct94.test.ts) include the H1 geometry and price, invalid edits and [launch fallbacks](tests/room-scan.test.ts). Browser review opened the root, switched modes and tested a 400 to 500 mm height edit and Undo. Both builds passed. The lifecycle exercise now includes hood and straight studies. Shop-specific allowances, connected equipment and live camera placement are pending.

### v93 · Duct Planner 0.4.0

[Section and Rates](src/addins/duct/SPEC.md#pipe-and-sheet-pricing) price purchased pipe by length and sheet by area or weight. Supports, airflow and clearances reflect the selected shape. [Focused cases](tests/duct93.test.ts) cover a five-metre fixture, stock allowance, optional installation, rejected edits and v1 migration. 71 focused tests, the standalone and hosted builds and a short recovery exercise passed. Browser review checked profile changes, Undo and the ₹5,000 rectangular estimate. This is one level run, with sample rates. Mixed profiles, actual cut lengths, hood generation and live AR remain open.

### Design draft 0.2 · Duct Planner and shared AR

The [roadmap](ROADMAP.md#duct-planner) maps competitor workflows to 15 planned increments. The [design study](src/addins/duct/HOOD_CANOPY.md) adds the [FieldFab face-alignment example](https://www.fieldfab.net/how-to/), an original [T1 diagram](src/addins/duct/transition-fit.svg), equipment, calculations, estimating, shop handoff and installation review. [CAP-03](ARCHITECTURE.md#live-3d-placement) now specifies a solid 3D pipe that stays registered to a real wall or ceiling as the viewer moves. Today Duct Planner still imports a reviewed room snapshot. Implementation, phone tracking tests, engineering review and shop validation remain open. No runtime, checklist or release status changes.

### v92 · Signed-in saves, guest activity and recent registrations

- The [hosted save check](site/worker.mjs) requires a verified Google or ChatGPT session. Guests can edit. The [save prompt](src/workspace/save-invite.ts) no longer offers a guest download. Project saving, recovery downloads and preset saving use the gate. Hosted save checks fail closed when the service is unreachable. Standalone and local SDK hosts retain local saving.
- [Owner analytics](site/analytics.mjs) adds estimated guest browsers per day, guest hits, blocked attempts and the 50 latest registrations in the selected period with signup time and provider only. The guest cookie contains just the date. There is no historical guest breakdown. See [metrics and limits](site/README.md).
- 164 focused checks and both builds passed with the Interior entry at 30,428 compressed bytes. A browser fixture verified a direct signed-in download followed by a blocked guest save after logout and checked the new report. Real provider sign-in and the live owner view remain unverified. The 17 existing checklist items remain open. This release includes the v91 toolbar and supersedes its guest save behavior before public deployment.

### v91 · Session-aware saves and profile menu

- The hosted workspace mounts [Profile](src/workspace/Profile.svelte) on the active toolbar. The menu shows session status, account and privacy links, sign-out for authenticated visitors and analytics for the managed owner only. Account pages keep the project open in its original tab.
- The [save flow](src/workspace/access.ts) checks for a signed-in provider independently of explicit membership. Only confirmed guests see the invitation. Session responses omit account identifiers and email. [Tests](tests/profile91.test.mjs) cover stale session responses, repeat clicks and disposal.
- 145 focused tests and both builds passed. A browser fixture verified direct download for a signed-in visitor without membership, sign-out, guest prompts and the owner menu. Checked the toolbar at 360 px. Real provider login and logout remain unverified. The 17 existing checklist items remain open.

### v90 · Owner analytics and direct Google sign-in

- [Owner reporting](site/analytics.mjs) shows 7, 30 or 90 days in IST. Conversion counts new memberships per 100 page hits. App rankings count successful activations beginning with v90. The [owner gate](site/worker.mjs) checks the managed identity before reading the database.
- [Direct Google sign-in](site/google.mjs) for visitors requires [owner setup](site/README.md). Provider accounts remain separate. Google sign-in cannot grant owner access. Guest downloads stay available.
- 143 focused tests passed including [access, aggregation, configuration and simulated Google credentials](tests/analytics90.test.mjs). Both builds passed. The Interior entry is 30,473 compressed bytes. Dashboard layout checked with sample data. Real owner sign-in and live Google signup still need verification. The 17 existing checklist items remain open.

### v89 · Hosted signup, visit counts and search metadata

- The hosted workspace offers [optional signup](site/README.md) on project saves, with direct local downloads for guests. The provider is ChatGPT. Google is an option on eligible provider login screens. Direct Google OAuth and an end-to-end real-account trial remain unverified.
- The [Worker](site/worker.mjs) records one daily aggregate in Indian time and stores memberships separately. No model data, search terms or visitor IDs are stored by the page counter. Titles, descriptions, structured data, social tags, sitemap and robots are configured for the public origin. Search positions are unknown.
- 138 focused checks passed including the epic register and [SQLite cases](tests/access89.test.mjs). Both builds passed with the Interior entry at 30,472 compressed bytes, 248 below its limit. Browser checks covered Save, cancel, Ctrl+S and the guest download without a working account backend. The 17 existing checklist items remain open.

### v88 · P0 and P1 first delivery

The [ten product priorities](PRIORITIES.md) have separate acceptance criteria from the 215-entry checklist. P0 and P1 are active. The original 17 entries stay open. Production approval, physical AR measurements and original-code licensing remain pending.

- **P0** loads workspace panels, placement controls, saved presets and simulation playback on demand. The render worker reuses scene geometry between camera moves. Preview thumbnails cannot overwrite the active room. The name and geometry catalog stays out of the startup imports.
- **P1** brings Interior 0.27.0 to [516 built-in components](COMPONENTS.md). The six starters and 30 previous models retain their identifiers. The 480 additions use 24 families with four designs each and five geometry options per design. Search supports multiple terms. Discovery publishes three validated pages atomically. The visible library shows 12 results at a time. Saved presets and finish or size edits do not increase the built-in count.
- **Verification** covered 189 focused tests and two epic register checks, boundaries, Svelte, standalone and hosted builds, SDK examples, notices and worker fixtures. The [catalog tests](tests/collection88.test.ts) check independent geometry and selectable, distinct rendered images for all 510 on-demand models. All 480 additions went through dimensions, pricing, collision, rotation, push setup, project and preset round trips. See [limits](src/addins/interior/SPEC.md) for cost assumptions and the 32-item room cap.
- **Browser check** found a repeated refresh with a stored preset. After isolating provider reads, reopening the panel showed 516 built-ins on 43 pages and personal presets separately. The last page, five *globe lamp* thumbnails, 90° preview, placement, 125% zoom, saving a preset, reopening, Apps and Inputs worked in Chromium. Undo and redo switched the sample estimate between ₹1,25,361.78 and ₹1,26,678.62.

| Hosted build measure | v87 | v88 |
| --- | ---: | ---: |
| Initial JavaScript graph, gzip bytes | 74,534 | 69,487 |
| Interior entry, gzip bytes | 30,669 | 30,456 |
| Optional catalog, gzip bytes | 5,383 | 13,975 |
| Render worker, raw bytes | 86,670 | 86,936 |

The [budget check](scripts/interior-budget.mjs) uses Node gzip on each generated JavaScript file, starting from the hosted shell, Interior entry wrappers and static imports. Initial JavaScript fell by 5,047 bytes (6.8%). The Interior entry has 264 bytes of headroom. This comparison excludes workers, styles and dynamic imports. Actual network time, frame latency and memory still need device measurements.

### v87 · Fourteen field entries advanced, 17 still open

- Interior 0.26.0 reviews incoming library revisions and supplier quotation metadata. Compare camera or tracked readings against a declared tape or laser dimension before applying. Home 0.3.0 aligns opposing measured doors without rescaling either snapshot.
- Viewer .km v5 retains view state, including the section and visible selection. The local inspection package can produce a receipt for a second reviewer. The native CAD tool exports world-plane sections with per-part status. The browser lists cap issues by part.
- The [isolated device workload](tools/device/index.html) uses a glTF worker, the SDK renderer and real placement handler. The [validation record](VALIDATION_V87.md) distinguishes requested trials from observed results. The software browser completed 100k and 1M assemblies with six matching mask probes each. No physical GPU, phone, AR sensor, external designer, supplier or shop-floor evidence was available. Release remains on hold.
- Focused checks passed for 125 JS/TS tests, the separate epic register, native import and section fixtures, twelve motion comparisons, boundaries, Svelte checks, production builds and SDK, study and survey smoke checks. Interior entry gzip is 30,454 bytes of 30,720. No new dependency or budget changes. Full regression stays on its morning schedule.
- Audit with `node scripts/roadmap-audit.mjs 251bd45 0 HEAD` on GitHub history. The previous release closed seven entries, leaving seventeen. All original scopes and statuses are preserved in v87. No project license was selected.

### v86 · Seven roadmap closures, 24 → 17 open

The requested ten closures were limited to seven validated entries. No entry was renamed, added or split. P5 stays open by owner decision. [Reproduction guide](tools/cad/README.md) and [reference results](tools/cad/VALIDATION.md) cover the optional local tools and benchmarks.

- Room Services 1.0.0 used the shared room and cost model for three 5.40 m runs, totalling ₹7,569.45. Undo restored the offset plan at ₹11,383.65. Cabinet Studio 0.4.0 used eight sheets instead of nine for 29 pieces. The browser downloaded the kitchen CSV and the Sketch Workshop 1.2.0 CAD recipe.
- Native XDE exchange and measurement checks used FreeCAD and CadQuery STEP exports, IGES and BREP. Both exporters use the OCCT family. Twelve rotational estimates matched the analytic and native references. Local tools produce native STEP from recipes and a display GLB. The website does not bundle Python or a new kernel.
- The packaged hybrid SDK kept focus and the old drawing on a 99 mm error. Migration converted 120 × 60 cm to 1200 × 600 mm. Preview, apply and restore returned from 1250 to 1200 mm. The hybrid example measured 26,577 bytes raw and 10,051 gzip.
- 122 focused tests passed before the two epic checks. Both builds, Svelte diagnostics, boundaries, notices, distribution inventories, offline SDK checks and built study workers passed. Interior measured 30,377 gzip bytes under the 30 KiB limit. Full regression stays on its morning schedule.
- The mobile performance entry remains open. A 390 × 844 software canvas on a shared computer reached 188.7 ms p95 at 28,860 triangles. This gives no physical phone or GPU qualification. The public preview is manually deployed. Automatic hosting, physical AR and mobile checks, supplier and shop trials, and a pinned rebuild with redistribution review remain outstanding. Production remains on hold.

### v85 · Five roadmap closures, 29 → 24 open

[Roadmap audit](scripts/roadmap-audit.mjs) against d84600b preserves 215 entries. E33 moves from Planned to Partial. This batch closes five checklist entries while the wider engineering epics retain their separate exit criteria.

- [Beam Lab 0.4.0](src/addins/beam/SPEC.md) adds separate transient load cases to the worker. The steel example gave 58.633 Hz. Four step sizes compare response, residuals, reactions, stress and friction with independent calculations. Limits are optional SDK inputs. No life or safety rating is given. A separate 32-element mass and stiffness solution agreed within 0.000004 Hz.
- [Climate Lab 1.0.0](src/addins/climate/SPEC.md) exposes three environmental models. The browser showed 400 W and 1,400 lx for the reference case. Hot exterior reversed the heat flow to −300 W. Deep shaft reduced illumination to 269.23 lx.
- [Sketch Workshop 1.1.0](src/addins/sketch/SPEC.md) retains drawing settings, tolerance notes and annotations. The sheet rendered and the browser downloaded a DXF. Independent parsing found 142 entities for the extrusion and 344 for the turned profile with no audit errors.
- [Assembly Lab 1.0.0](src/addins/assembly/SPEC.md) gave 200 mm between the jaws. The clash case produced 40 mm interference and a blocked route. Independent mode gave 190 mm. Preview and Cancel retained 190 mm. Applying the compact jaw gave 205 mm, and Undo restored 190 mm.
- [S26.1](examples/assembly-v1/README.md) compares the native assembly with a newly generated STEP export. Three placements matched after explicit mapping of two affected paths. Missing part, changed transform and unauthorized translation checks passed. Proprietary translation remains disabled.

156 focused tests passed alongside the independent STEP, DXF and numerical checks. Both builds, type checks, notice inventories, packaged SDK and built beam, stock and survey workers passed. Interior measured 30,382 bytes compressed against 30 KiB. The existing Three.js chunk warning remains. Keep v84 for preview rollback. Full regression stays on the 08:00 India schedule. No phone, AR or supplier validation was performed.

### v84 · Five roadmap closures, 34 → 29 open

Unlike v82 and v83, this release closes five existing [roadmap entries](ROADMAP.md). The [comparison script](scripts/roadmap-audit.mjs) checks all 215 original descriptions, order and prior statuses. From this revision, run `node scripts/roadmap-audit.mjs c2d7b1c 5 HEAD`. Broader epic exit gates are separate.

- Interior Designer 0.25.0 records contact sources and exports the five current load cases. The [engineering tests](tests/engineering84.test.ts) compare a published tipping case and 1,056 independent equilibrium cases. The sample gave 235.4 N on each opposing edge under gravity.
- Beam Lab 0.3.0 adds the signed stress map to the view and worker report. The reference steel preset matched both nominal values and displayed a peak magnitude of 8.3095 MPa. The worker reproduced the independent third-point case and six grid levels.
- Duct Planner 0.3.0 pairs the sample route's two elbows with their losses. The example's fan estimate was 1,078.2 m³/h. Both dated extract tables opened and the bath rows retained the separate fan listing warning. See [scope and source editions](src/addins/duct/SPEC.md). Engineering estimates cannot certify a design.
- [SDK 1.0.0](examples/sdk-v1/README.md) ships a module, browser bundle and three offline examples in both builds. In the managed preview, the hybrid template migrated a v1 drawing to 1,200 × 600 mm and restored a saved 900 × 450 mm document.
- [Proposal review](tests/agent84.test.ts) enforces caller, binding, revision, unit and change limits. Preview left the panel at 900 mm, the separate approval changed it to 950 mm, and Undo restored 900 mm. No agent transport or autonomous execution is enabled.

306 focused tests passed. Type checks, both builds, inventories, [SDK compatibility](scripts/sdk-smoke.mjs), beam, stock and survey worker checks passed. Interior used 30,387 bytes compressed with gzip -nc against the 30 KiB limit. The Three.js chunk warning remains. Keep v83 for preview rollback. The full scheduled matrix and device checks remain separate from these results.

### v83 · Stock comparisons, shelf cases, beam analysis and duct supports

Five different [open entries](ROADMAP.md) gained software changes. Cabinet Studio 0.3.0 compares five shelf load cases and sheet purchase options. Beam Lab 0.2.0 adds three normalized bending modes and a cancellable grid comparison. Duct Planner 0.2.0 checks ceiling drops against obstacles and reports nominal straight steel weight per support. Saved study formats stay at v1. Cabinet Studio and Beam Lab now declare worker access.

Managed preview checks covered the example cabinet estimate changing from ₹7,657 to ₹8,269 and back with Undo. The left-quarter case gave a 96.7 N left reaction. In the third-points example the third mode had nodes at 3 and 6 m. The worker returned a 15.525 mm analytical peak and six grid levels. A subsequent edit cleared the report. Lower run added a fourth ceiling drop. The beam check and duct CSV downloaded successfully.

146 focused tests passed including [12 new cases](tests/roadmap83.test.ts). Both builds, Svelte diagnostics, license inventories and [built worker checks](scripts/study-smoke.mjs) passed. Interior remains under 30 KiB compressed. The existing Three.js chunk warning remains. Run the full matrix on its normal schedule. These calculations use example assumptions and simplified geometry. Independent material, load, fabrication and field checks remain open.

### v82 · Recovery, room plans and capture review

The [first five open entries](ROADMAP.md) each gained a tested change. Interior 0.24.0 and Home Designer 0.2.0 share eight plan templates. Recovery now exports committed edits after a quota failure. The component tray ignores delayed clicks after cancelled placement. Opening a different .kmi now binds recovery and Inputs to the incoming project ID before refresh. See the [new checks](tests/roadmap82.test.ts) and [recovery tests](tests/studio-recovery.test.ts).

In the hosted preview, an exported and reopened 5 × 4 m project retained an offset column and 18.8 m² floor. A sideways 0.62 × 1.5 m scan matched a wardrobe, then Undo review restored the object. Three synthetic scans with 7 mm maximum width error and 3 mm reference uncertainty met a 10 mm review limit. Setting 9 mm flagged width for review.

256 focused tests passed along with Svelte diagnostics, both production builds, license inventories and the emitted survey worker check. Interior measured 29,918 bytes with gzip -nc under 30 KiB. Vite still flags Three.js chunk size. The scheduled regression suite, physical device testing, supplier verification and designer feedback remain separate. Ruler differences and scan summaries cannot certify fabrication accuracy.

### v81 · Thirty more Interior components

Interior Designer 0.23.0 keeps six tray shortcuts and adds 30 original models via Library discovery. See the [room collections](ROADMAP.md) and [design limits](src/addins/interior/SPEC.md). Components support manual placement, configuration, replacement, linked copies, preset backups, scan correction and project reopening. Their [parameterized geometry](src/addins/interior/collection/model.ts) supplies material allowances. Costs omit appliances, plumbing, mirrors and accessories. Physics uses one box per piece. The original Cabinet retains its articulated studies.

227 focused tests passed, including [35 collection tests](tests/collection81.test.ts). Both builds, Svelte diagnostics, release inventories and the emitted survey worker smoke check passed. The Interior entry measured 29,801 bytes with gzip -nc under 30 KiB. The dynamically imported catalog measured 5,341 bytes separately. Vite still flags the large Three.js chunk.

A 320 CSS pixel browser preview showed 36 Atelier components plus one saved preset. Filtering Kitchen yielded six results. The Sink unit added ₹11,742.76 and one undo restored four items and ₹1,25,361.78. The active grid switch now has white text on a dark background. The 32-object room limit is unchanged. Physical AR and device testing, supplier prices, manufacturing validation and the scheduled regression matrix remain separate checks.

### v80 · Placement, recovery, benchmarks and room scans

Interior Designer 0.22.0 advances the [first five open entries](ROADMAP.md). Placement cancels on a second touch and announces changes. A failed workspace save can retry its original slot, including at capacity. The timings panel runs a repeatable sample scene. The AR ruler shows horizontal distance, signed rise and endpoint spread. Review a smaller rectangular scan against matching items before applying it. Live scan diagnostics track worker delays and provide an error-only export.

186 focused tests passed. Both builds, inventory checks, Svelte diagnostics and the emitted depth worker smoke check passed. After a mobile CSS correction the hosted build was repeated. The compressed Interior entry measured 29,380 bytes with gzip -nc against 30 KiB. Vite still flags large chunks.

In a browser preview at 320 CSS pixels all eight placement buttons measured at least 44 × 44 pixels. The benchmark and error-only downloads worked. In a synthetic project two anchors aligned a smaller scan, adding one existing item while retaining 24.64 m² and ₹84,366.37. Undo restored the original three items. Device touch and accessibility, physical AR accuracy, battery and memory, broader scan geometry, supplier verification and the scheduled regression matrix remain unverified. All five parent entries stay open.

### v79 · Faster depth reports and missing-surface checks

The shared depth worker now reuses compact plane votes, shares a median buffer across six plane searches, rasterizes all four walls together and caches reports until the confirmed point set changes. A previously unobserved ceiling produced a false 2.35 m room height in a synthetic room with missing doorway returns. Floor and ceiling candidates now need a contiguous 3 × 3 patch of occupied 250 mm cells. This can require more coverage in sparse sweeps. It cannot rule out every false surface.

139 focused tests passed. The [regressions](tests/survey79.test.ts) cover missing surfaces at three angles, bit boundaries, frame limits, cache invalidation and isolation. Both builds and inventories passed with zero Svelte diagnostics. After building, run `node --import tsx scripts/survey-smoke.mjs` to exercise the emitted worker in Node. The browser preview showed the no-depth fallback and tape/laser comparison controls.

On Node 24.24.0, eight synthetic 384-packet sweeps yielded 512 matching raw and readiness-filtered report pairs against f209d44. Median of the eight scenario median report times fell from 30.85 to 12.7 ms in one local comparison. Timing varies with machine load. Maximum final dimension error was 20 mm on these generated examples. To compare reports, run `KERFMESH_TRACE_REPORTS=1 node --expose-gc --import tsx scripts/capture-replay.mjs 8 384` with the same script on both revisions and compare stderr. Actual devices, physical accuracy, energy and the scheduled regression matrix remain unverified.

### v78 · Preview and price room finish schemes

Interior Designer 0.21.0 loads comparison tools on demand. Preview four curated schemes, the lowest listed rate for each eligible piece or a match to enabled scan colours. The visible swatches and the renderer use the same base colours. Registered finish changes go through one proposal, with an item-by-item review and a comparison CSV. Existing pieces and sets linked to them stay unchanged. RGB proximity does not identify physical materials or verify supplier prices.

169 focused tests passed. Both builds, inventory checks and Svelte diagnostics passed. Browser preview confirmed the sample ₹1,25,361.78 estimate, export, cancellation of the ₹1,28,335.99 walnut and sage proposal, application of the ₹1,22,737.91 lowest-rate proposal and restoration of the initial estimate in one undo. [Tests](tests/finishes78.test.ts) cover linked exclusions, enabled and missing scan tones, validation, pricing, zero and missing rates, reopening and undo.

### v77 · Cabinet sheet comparisons and cut sequence

Cabinet Studio compares 30 deterministic guillotine plans including the earlier layout. Sheets displays the selected layout, yield, stock cost change, cut order, blanks, trim, kerf and residual pieces. Separate CSV exports cover passes and offcuts. The default example uses two sheets instead of three, saving ₹2,450 at the sample rate. Planning estimates only. Verify grain, trim, tools and machine constraints before fabrication.

99 focused tests passed. The independent [cut replay](scripts/panel-audit.mjs) reconstructed 772,739 passes and checked 388,973 panels across 12,000 generated jobs. Of 10,800 jobs with every panel placeable, 6,520 needed fewer sheets. The replay exposed a floating-point sliver with fractional kerf, now covered by [regression cases](tests/panel77.test.ts). Both builds and release inventories passed with zero Svelte diagnostics. In the browser preview the sample showed 15 passes and seven offcuts, the diagram advanced and both CSV downloads worked.

### v76 · Stale tracking, wall coverage and repeatability

Eight synthetic 384-packet sweeps found an early 2 m width error under incomplete coverage. The SDK now waits for samples on each wall and three steady estimates. Pauses expire previous readings. [Replay](scripts/capture-replay.mjs) showed a maximum review-time dimension error of 40 mm and a final maximum of 20 mm across these generated rooms. Width of the 0.9 m door still varied by 0.1 m. This is an algorithm check only.

Compare up to 12 same-method local scan files against a separate Tape or Laser reference. [Tests](tests/accuracy76.test.ts) cover signed and absolute differences, bias, repeatability, manual orientation, duplicate times and export filtering. Browser preview verified a deliberate mismatch of 600/400/50 mm, duplicate rejection, axis change, JSON export and clear. 162 focused tests passed. Both builds passed with zero Svelte diagnostics. Hardware, actual user measurements, battery and physical accuracy remain open.

### v75 · Home Designer and room exchange

[Home Designer](src/addins/home/SPEC.md) hosts drag placement, rotations, four schematic levels, vertical sections, shared walls and floor and wall finish estimates. Local .kmspace snapshots now optionally carry door and window geometry. Home can review and refresh an offline snapshot or detach its room shell. Interior can import a shell with a replacement preview and undo. Furniture bounds do not identify recipes. Revision IDs are scoped to a source session. No structural or stairs assessment. E30 moves to Partial, yielding 30 Partial, 2 Planned, 2 Deferred, 1 Example and 0 Accepted.

[Focused evidence](tests/home75.test.ts) includes all five plan types and legacy snapshot compatibility. 180 affected tests passed, Svelte produced no diagnostics and both builds passed the inventory check. The browser preview verified 46 m² and 8 m of shared walls initially, then 58 m² after adding a room on level 1. Verified a 1.2 m drag, section, home/CSV/cost downloads and actual room export → Interior import → undo. The hosted package retains generated lazy assets reachable from the current and previous three entry pages. Earlier builds stay in history.

### v74 · Door and window suggestions from depth

[Review and limitations](src/addins/interior/SPEC.md) and [synthetic depth checks](tests/openings74.test.ts). Added wall coverage, evidence beyond the measured plane, opt-in door/window placement, rotation and review undo, approximate dimension provenance and scan round trips. Tied wall bins now prefer directly measured samples. A generated 5 × 4 × 2.8 m room with a 0.9 × 2.1 m door and 1.6 × 1.2 m window reconstructed exactly on-axis. Coverage is not a measure of accuracy. No phone or camera hardware was tested.

142 focused tests passed. Both distributions built with zero Svelte diagnostics. Browser preview covered no-depth fallback, local .kms import, choosing two openings, rotation, review undo, creating a room, checking dimensions, saving and restoring the previous design. Existing openings are excluded from purchasing. CAP-02 and physical validation remain open.

### v73 · Beam Lab and recovery identity

[Beam Lab](src/addins/beam/SPEC.md) adds a lazy single-span workspace, material source and revision, section stresses, seat pressures, shear jumps, sag and equilibrium checks. Interior and Cabinet Studio share the model. The independent published third-point case agrees within 0.05% using exact section dimensions. It does not verify a supplier rating, a real installation or arbitrary structures. E10 and E31 are now Partial, with 29 Partial, 3 Planned, 2 Deferred, 1 Example and 0 Accepted overall. Checklist totals stay at 141 checked and 34 open.

94 focused tests passed, both builds completed, Svelte diagnostics were clean and the release inventory passed. Browser preview confirmed selected cabinet worker results, Beam Lab presets, diagrams, undo, CSV, project and report downloads. A per-write generation prevents a stale recovery selection from reopening or deleting a newer same-millisecond save. Older copies remain readable. The optional Node endurance check runs with `node --expose-gc --import tsx scripts/workspace-soak.mjs 5280 10` and uses memory storage. Physical devices and scheduled regression remain separate checks.

### v72 · Room geometry, Cabinet Studio and Duct Planner

The [50 changes](ROADMAP_V72.md) are smaller tasks within the earlier 35 open roadmap entries. The bounded manual room workflow now meets its checklist scope, giving 141 checked and 34 open. E13, E14 and E29 move to Partial. There are 27 Partial, 5 Planned, 2 Deferred, 1 Example and 0 Accepted epics.

A 6 × 5 m plan with a 2 × 1.5 m cut has 27 m² of floor. Expected and observed perimeters for L, front notch, right notch and column were 22, 25, 26 and 29 m. Reference rooms created manually and through simulated depth matched after a width correction, replacement, undo, redo and offline reopen. Physical camera testing remains open. The selected part support model records the first loss of static equilibrium and drawer effects separately from rigid-body playback.

The cabinet reference yields nine panels and 11.22 m of edge tape. The duct reference routes 7.402 m around a beam and the quadratic reference gives 4 Pa loss at demand. Browser transfer of a notched room blocked the initial outlet. A straight alternative cleared and Undo restored the warning. Initial browser checks also exposed inherited Viewer styles obscuring study controls. Scoped the add-in layouts, including the Sketch canvas and Layout controls.

Keep independent validation, approved routing rules, supplier data, field measurements, broader room modelling, automatic deployment and licensing review open. The full regression stays scheduled at 08:00 IST.

### v71 · Sketch Workshop, shared inputs and room tools

The [30-item review](ROADMAP_V71.md) records three completed roadmap increments, 22 partial results and five outstanding validation or deployment items. There are 35 unchecked items overall. Epic acceptance stays unchanged.

Interior Designer 0.17.0 adds opening and recess editing, scan corrections, sheet estimates and an illustrative cabinet study. Layout Lab 1.1.0 supports provider drag placement in both projections. Sketch Workshop 1.0.0 opens on demand with reversible commands. Viewer adds opt-in local project copies, import evidence and pick comparisons. The build verifies the optional chunks and generates both license inventories.

Prioritize physical device checks, supplier evidence and further manual room modelling. Automatic deployment, external CAD comparisons and license approval remain open. Keep the full regression on its 08:00 IST schedule.

### v70 SDK follow-up · Sketch geometry

Profile schema 2 preserves line, signed arc and cubic Bézier definitions.
Version 1 files migrate with no curve overrides. Headless commands edit the
plane, snapped vertices, dimensions, extrusion depth and pattern. One simple
counterclockwise contour can be concave. Caps and intersection checks use
a sampled mesh with 24 segments per curve, unsuitable for machining. The
interactive authoring surface and general geometric constraint solver remain
open. [Tests](tests/profile.test.ts) cover migration, curve controls, face IDs,
volume, invalid commands, regeneration and undo. All 196 focused tests passed.
Prebuild checked 217 source files. Import from the dedicated sdk/profile entry
to keep the geometry sampler out of the default browser bundle.

### v70 · Shared document views, room budgets and joint studies

The [40-entry review](ROADMAP_REVIEW.md) maps the first 40 unchecked v69
requirements to evidence and missing checks. Eleven closed, 17 advanced
partially and 12 remain open without new implementation. Nine later entries
were outside the batch. The roadmap has 137 of 175 increments checked.

Layout Lab exercises linked plan and spatial views, scoped contributions,
three component providers, keyboard placement, offline quantities and SVG
export. Interior adds plan resizing, placement review and multi-room costs.
Headless studies cover local joint frames, load cases, mesh containment and
convex profiles. These are limited examples. Tracked placement tests use
synthetic hits. Independent exports, physical device and engineering checks,
owner licensing decisions and larger application work remain outstanding.

194 focused tests passed. Standalone and hosted builds passed with zero Svelte
diagnostics. Prebuild checked 216 sources, 12 SDK entries and three notices.
Browser checks covered plan width and live cost, multiple Layout Lab sessions,
disable and reload, library placement, component sizing and SVG download.
A separate host build without optional add-ins opened Viewer and Drawing.
The earlier scheduled run failed on a fixed Section search position. Verified
the revised keyboard sequence in preview. The next 08:00 IST scheduled run
still needs to confirm the full suite.

### v69 · Shared workspace, room plans, estimates and physics

The [roadmap](ROADMAP.md) records 20 delivered features across active epics.
These are narrower than the existing acceptance gates. Room shape support
covers one rectangular corner recess. A rescan requires confirmation before
changing existing items. Static offset estimates do not change the dynamic
body model. Frame times include dispatch and drawing, not display latency.

Focused checks cover project migration, room area, directional loads, motion
limits, rescan review, budget comparison, catalog permissions, input proposals,
recovery failures and sample retention. See [room tests](tests/interior-plans.test.ts)
and [workspace tests](tests/studio-recovery.test.ts). Physical camera and touch
validation, representative performance measurements and independent supplier
prices remain open. Full regression stays on its scheduled run.

109 focused tests passed. Svelte diagnostics were clean and both production
builds passed. The hosted Interior chunk measured 29,976 bytes gzip.
In the managed desktop preview, a 1 cm nudge moved the cabinet to 2.66 m.
The 1.2 × 1 m recess reduced the sample floor to 23.44 m². Discarding the
width edit preserved a 2.9 m height edit. A separate recovered workspace
retained those values, the door-only selection and right hinge. The temporary
test snapshot was removed. No real-device performance result is implied.

### v68 · E1, E2, E15, E16, E25, E28, E34 · Linked furniture and library presets

1. Place a linked copy by button or Shift+D.
2. Link matching independent pieces already in the room.
3. Navigate a group and detach an individual member.
4. Filter linked inputs and review all affected fields before a single commit.
5. Narrow the catalog by material, source or supplier when metadata is available.
6. Configure size, finish and mass before placement using a scoped SDK binding.
7. Save a versioned revision of a local preset.
8. Review fit and cost before adopting revised dimensions and finish.
9. Compare available finishes for the selected piece or group and stage a choice.
10. Export group labels and preset versions with the furniture inventory.

93 focused checks passed, including linked edit rejection, version conflicts,
workspace lifecycle, room capture, costing and joint physics. Both production
builds passed. Interior entry measured 29.70 kB gzip in Vite. Cabinet rendering
reads panel dimensions directly. Push and joint adapters load independently.

Desktop browser checks covered a 1.14 m Sage sofa, matching cabinets, linked
field discovery, finish comparison and Undo. Two Walnut cabinets changed to
Oak reduced the illustrative room total by ₹3,266.14. Drawer travel was
376.0 mm. Physical phones, full regression and remote libraries remain open.
Presets keep only their latest version on this device. Existing projects
retain local snapshots. No marketplace or external agent execution.


### v67 · E1, E2, E15, E16, E28 · Opening add-in projects in separate workspaces

ADD-01 / ADD-02 / DOC-01. Apps resolves a bounded JSON project against
trusted local manifest metadata. Validate extension, owner when present,
version and permission before invoking the add-in. A fresh instance
validates content before mounting. Closing the manager cancels pending
file reads. Built-in Viewer archives keep their existing loader.

77 focused checks and both production builds passed. Browser preview
saved a 1.65 m cabinet, edited it to 1.70 m and reopened the file from
Apps. The reopened design showed ₹1,25,361.78 and the edited workspace
retained ₹1,25,643.48 and Undo. Pushing and solver code now load on
request. Remaining work includes phone file handling, recovery after
process loss and package installation policy.

### v66 · E1, E15, E16, E18 · Add-in download recovery

ADD-01 / ADD-02. A first visit to v65 reported a failed entry download.
A reload succeeded. The host now retries recognized add-in entry fetch
failures once after 650 ms through a second bundled entry. Both entries
share the implementation. No URL from the error is executed. Activation
is outside the retry boundary. Persistent outages, broken shared chunks
and evaluation failures can still require manual recovery.

74 focused checks and both builds passed. With the primary JS entry
omitted in a local production preview, Interior opened on its own with
Lens and the original ₹1,25,361.78 estimate. Restored and checked both
deployment copies against the build before publication.

### v65 · E3, E4, E18, E28 · Perspective room view

Lens adds a perspective camera with a fixed eye distance relative to
the room. The renderer corrects depth, normals and surface sampling.
Furniture grain follows the object. Plan, Front and Room retain their
previous projections. The same camera drives the selection overlay.

70 focused tests passed. Both builds passed. Desktop preview selected
the sofa directly in Lens and retained selection after orbit and 125%
zoom. Entry JS measured 30.58 kB gzip, the renderer worker 86.66 kB raw.
Phone frame timing, touch gestures and cross-device visual checks remain
open. No calibrated camera matching or walkthrough mode.

### v64 · E9, E25, E28 · Selected component support estimates

A separate static preview projects a selected component’s weight and
horizontal force onto the assumed rectangular support area. It reports
friction and edge margins, including loss of contact. Each component and
library copy stores its own support inset and static push height.

68 focused tests passed. Both builds passed. Browser checks covered a
cabinet at rest, the forward load warning and switching to a sofa.
The 120 Hz slide model still locks rotation. No structural checking,
dynamic tip simulation or independent validation is claimed. E10 stays
planned until structural analysis work begins.

### v63 · E11, E25, E28, E34 · Supplier comparison and project charges

Budget loads on demand. Review a complete local INR rate card, then apply
prices and provenance in one history entry. Installation, discount,
contingency, tax, component quantities and subtotal rows appear in the
budget and CSV. Older projects keep their original totals.

64 focused tests passed. Both production builds passed. In the desktop
preview a ₹2,500 installation charge changed ₹1,25,361.78 to ₹1,27,861.78.
Undo restored both the charge and total. Live supplier feeds, conversion
between currencies and validated nesting remain outside this increment.

### v62 · E5, E12, E25, E28 · Tracked measurements and scan merging

AR hit testing supports a two-point ruler, three floor marks and a ceiling
mark for a rectangular room, or a projected furniture outline with model
clearance checks. Versioned .kms files transfer geometry and observations
only. Review the orientation, then merge new objects or replace the layout.
CSV generation loads on demand.

60 focused tests passed. Both builds passed. The Interior entry is under
30 KiB gzip. Tracking, drift, privacy indicators and placement accuracy on
phones remain unverified. No arbitrary-room or full object recognition claim.

### v61 · E1, E2, E15, E16, E25, E28 · Reusable components and scoped edits

The launcher filters by category and running status. Library adds grid and
paged results, local recents, saved component copies and material search.
Inputs exports descriptors and JSON Schema without field values, checks
the binding instance and previews atomic changes. Interior validates
dependencies against a copy before Apply. No agent execution is enabled.

53 focused checks passed. Desktop preview saved and placed a cabinet,
rejected a 2.9 m width and previewed 1.65 to 1.70 m. Undo restored the
original estimate. Both production builds passed. Linked live updates,
remote providers, touch hardware and full legacy migration remain open.

### E5, E12, E28 · Interior Designer 0.7.0 · CAP-02 preview

Hosted and development startup prefer Interior Designer. Disabled add-ins,
Viewer bookmarks, explicit app routes and standalone Viewer keep their paths.
Scan room checks capabilities before requesting camera or AR access.
The local depth worker estimates rectangular bounds and clusters, followed
by a reviewable plan with suggested chairs, sofas, tables or generic boxes.
Accepted layouts replace the room via one undoable Inputs transaction.
Existing objects carry no purchase cost. Openings and staging start off.
A separate live sweep can tint walls and flooring, including without AR.
The optional ruler pauses live video. Removed the photo picker.

44 focused checks include noisy synthetic depth, a rotated furnished room,
incomplete coverage, cancellation, edits, scope, price and round trips.
Both production bundles built. Desktop preview confirmed default startup,
non-AR guidance and chair placement with physics and undo. No physical
depth device or camera feed was available for validation. All three epics
remain Partial. Verify tracking, coverage, false positives, measurements
and battery use on phones. Irregular plans, openings from depth, exact
furniture recognition and automatic style matching are still outstanding.

### E5, E12, E28 · Interior Designer 0.6.0 · CAP-01 preview

Design now offers a lazy camera ruler for room dimensions, openings and
the selected component. A granted host provider requests video on demand.
Measure against a known reference on a flat surface. The user reviews
each estimate before a single Inputs transaction updates its field,
provenance and budget. Raw frames stay local and out of the project.
Manual corrections remove the affected reading. Other fields retain
their own source. Tracked scanning and physical accuracy are unverified.

33 focused capture, Interior, Studio and epic checks passed on Node 24.
The browser photo fixture gave 1.80 m from a 300 px reference of 1 m
and a 540 px target. Applying it to Cabinet 1 changed the illustrative
total from ₹125,361.78 to ₹126,206.90. Undo restored width and cost.
Camera lifecycle tests used mock streams. The full suite remains on the
08:00 IST schedule. The preceding scheduled run failed at the standalone
desktop and phone Viewer smoke step on an earlier commit.

### v58 · E9, E28 · Interior Designer 0.5.0

Physics follows the active occurrence. All five component kinds support
directional push previews against the room and other furniture. Rotation
is held fixed. A validated final placement can be committed through Inputs.
Selection, navigation to another panel and edits discard simulation output.
Cabinet door and slider tests follow the selected cabinet. Room door is
an explicit target. Legacy cabinet payloads migrate to instance fields.
The checks in tests/interior-physics.test.ts cover contact labels, rotation,
scope, undo, pricing and local file migration. Box and friction assumptions
need physical validation. Both epics remain Partial.

### v57 · E12, E25, E27, E28, E34 · Interior Designer 0.4.0

11. Start an empty, unstaged room or measure a furnished layout.
12. Select width and depth labels on the plan to edit dimensions.
13. Set door width, height and jamb gap with a matching swing arc and physics.
14. Adjust window size, sill and offset and recalculate paintable area.
15. Record design, tape or laser source and uncertainty for the room and individual items.
16. Exclude existing furniture from purchases while keeping its physical footprint.
17. Duplicate an independent proposed copy and preview the budget change.
18. Replace an occurrence with another library item and review the price difference.
19. Align a rotated footprint to a wall or the centre and check for conflicts.
20. Export furniture dimensions, measurement metadata and allocated cost to CSV.

E12 moves from Planned to Partial for CAP-05. The register has 24 Partial,
8 Planned, 2 Deferred and 1 Example. No production acceptance changes.
Manual support is rectangular with one back door and one left window.
The uncertainty field records a user estimate, with no automatic tolerance
propagation. Arbitrary walls, multiple openings, camera and scan paths,
independent accuracy validation and physical-device performance remain open.

### CAP-01–05 · Camera capture and manual room modelling planning

Expanded existing E12/E27/E28 scope with shared optional camera measurement, reconstruction, AR placement and device-validation requirements. Manual/hybrid modelling is mandatory and first: empty, furnished and unbuilt rooms, editable measured walls and components, existing/proposed distinction, no camera dependency, common document/Inputs/physics/costing integration. No camera provider, new manual runtime features or deployment delivered by this documentation change; existing manual rectangular room workflow remains. Epic totals unchanged.

### v56 · E4, E9, E28 · Interior Designer 0.3.0

1. Drag the selected occurrence’s rotation handle.
2. Turn by ±90° with buttons or R and Shift+R, or reset the angle.
3. Edit an exact degree value through Properties and Inputs.
4. Choose free, 15°, 45° or 90° snapping.
5. Orient a library preview before committing.
6. Inspect the projected footprint and named conflict during placement.
7. Find the closest valid 50 mm grid point and confirm relocation.
8. Check oriented furniture, wall and doorway clearances.
9. Simulate cabinet joints with rotated obstacle boxes.
10. Migrate old projects and save orientation and snapping in version 2.

Browser checks covered a blocked sofa turn, suggested placement, a table
handle drag and undo. Focused tests cover geometry, history and Rapier.
Clearance uses rectangular footprints at the candidate pose. No continuous
swept-volume guarantee. Physical-device gestures remain unverified.

### v55 · E4, E25, E28 · Interior Designer 0.2.0

The shared SDK exposes provider thumbnails and pointer placement. The
add-in supplies thumbnails rendered from the actual parts, validates
floor drops, records existing-object moves through Inputs and recalculates
the estimate on insert. A tap still opens precision placement. Navigation
includes Move, Orbit, Pan, anchored wheel and pinch zoom, and Fit.
Room scale stays fixed across orbit. Interactive frames retain the meshes
and material shaders, with fewer pixels and occlusion samples. The worker
reuses the last sun map and interrupts final shading when navigation resumes.

Focused checks cover projection, fit, pinch, render consistency, cabinet
previews, clearance, pricing and undo. Desktop and narrow browser previews
cover navigation and placement. Physical touch devices and sustained frame
rates remain unverified. E4, E25 and E28 remain Partial.


### v54 · E9, E25, E27, E28, E34 · Interior Designer 0.1.0

The separately versioned trusted add-in at ?app=kerfmesh.interior registers
five definitions. Place or move independent copies on a 50 mm grid and edit
room and furniture dimensions in metres. Day and evening cutaways, front
and plan views, wood grain, shadows and ambient occlusion run on demand in
a software raster worker. The physical study uses a separate on-demand
Rapier 0.12.0 worker. Estimates aggregate net quantities, round purchases,
price in paise and report limits and alternatives. Save the versioned .kmi
project locally, or export CSV or print. E25, E27, E28 and E34 remain Partial.

Verified the E34 fixture at ₹4,920, ₹4,040 and ₹4,920 after undo. Exercised
free fall, torque, force, rest, two step sizes, joint stops, blocked motion,
stable IDs, invalid placements, rendering and saved prices in focused tests.
Chromium preview opened the add-in from Viewer. The sample oak edit dropped
₹1,25,361.78 to ₹1,23,728.71. Inputs, undo, redo, the CSV download and a
second-instance .kmi reopen agreed. The hinge reached 90°, the slider reached
376 mm with a 3 kg payload and disabling both instances preserved the Viewer.
Svelte checks returned zero diagnostics. Entry JS 26.79 kB gzip, optional
app JS 15.37 kB gzip. Renderer worker 85.17 kB and physics worker 2.05 MB
before compression. Roll back to v53 and retain .kmi files for v54 or later.

Open work includes mobile device profiling, multi-room and rotated placement,
offline provider caching, independent hardware and designer validation,
full material sourcing and manufacturing data. Simulation uses single-body
proxies. Prices are examples. Production promotion remains on hold.

### v53 · ADD-01/02, INPUT-01 and LIB-01

Hosted builds load each registered app on demand. Apps opens the launcher,
inputs and provider browser. Separate trusted scopes, explicit release and
local disable preferences support optional packages. Drawing display controls
and STEP assembly density and gravity begin the legacy migration. The new
registry stores usage metadata only. Search boxes are transient shell filters.
The existing single-file build remains Viewer and Drawing only.

19 focused tests plus 2 epic checks. Hosted entry JS under 40 KiB gzip.
External installs, untrusted sandboxing, complete legacy migration, linked
catalog variants and agent execution remain outside this increment. Restore
site v52 to roll back. Morning full regression schedule unchanged.

### INPUT-01 · Semantic input registry and Recent Inputs planning

Added P0 shared input registration, origin-based Recent/Frequent/Pinned/All Inputs tree, editable proposals via original commands, revision/permission checks, local usage metadata and AI-ready typed discovery schema to E1/E2/E15/E16/E22. All new controls register; legacy controls migrate incrementally. E22 agent execution remains deferred. Updated roadmap, architecture, requirements, design system, agent instructions and epic checks. No runtime input registry, recent panel or AI execution delivered; no deployment. Epic totals unchanged (35).

### ADD-02 · Platform Add-in Manager planning

Added P0 requirements for a discoverable Apps/Add-ins entry, generic manifest catalog, installed/available listing, compatibility states, scoped lifecycle actions and application launcher. Trusted local packages first; external distribution remains gated. Updated E15/E16, roadmap, architecture, UI design and register checks. No runtime manager, package installation, external marketplace or deployment delivered by this documentation change. Epic totals remain 35.

### LIB-01 · Platform component-library toolbar planning

Added P0 generic toolbar/browser and public catalog/placement contracts to E25/E16/E15, before INT-01 and alongside shared physics work. Add-ins supply content and capability-scoped placement adapters, not duplicated UI; acceptance spans mechanical, architectural and 2D fixtures, permissions, undo and offline pinned definitions. Updated design system, architecture, requirements, roadmap and register checks. No runtime toolbar, provider, new dependency or deployment delivered in this planning change. Epic totals remain 35.

### COST-01 · Material-driven budget planning

Added component-level material quantity takeoff, rate cards, waste and purchase units, live budget rollups, alternatives, target variance and itemized quotations to E34/E28 and the first Interior Designer release path. Generic costing stays in the SDK; add-in owns the UI. Added a synthetic acceptance fixture and documentation checks. No runtime calculator, market pricing data, new dependency or deployment delivered by this planning change. Epic totals unchanged (35).

### E27–E34 · Platform-only and physics priority decision (documentation)

Owner approved prioritizing shared physics and an independent Interior Designer add-in. The register preserves E0–E26 and adds eight Planned scopes (35 total: 19 Partial, 13 Planned, 2 Deferred, 1 Example, 0 Accepted). ADD-01 and PHY-01/02/03 take priority over new Viewer-only features; INT-01 follows the shared dependencies. Existing Viewer/Drawing remain independent, Duct Planner stays in scope, and dedicated server investment remains conditional on customer demand. Viewer-specific prescribed motion work stays paused. No runtime, new dependency, new app, deployment or physics solver is delivered by this planning change. Site v52 remains the preceding runtime release. The register tests now require the added scopes; full regression remains scheduled for morning.

### MEAS-02, DOC-01, E9, E11 and E24 · Engineering inspection

Site v52 delivers ten increments.

1. Match eligible rotated STEP occurrences using local bounds in v7.
2. Check native face boundary loop and edge counts before proposing.
3. Inspect component origin and axes in CAD properties and JSON.
4. Search saved dimensions and filter by status or visibility.
5. Filter revision results by changes, limit failures or unresolved rows.
6. Show signed deviations, margins and solver proximity for native gaps.
7. Opt in to a local recovery copy of the last nonempty dimension list.
8. Show principal moments and unique directions for parts and assemblies.
9. Reuse browser-local material names and densities in either panel.
10. Export included occurrences and missing inputs as a parts CSV.

Chromium preview matched both cylinders after the roller turned 90°.
Open CASCADE returned 23 mm and 90° against 25 mm and 0°. Both proposals
remained unchecked. Verified the rotated placement, principal values,
bulk preset application, CSV download and removal without losing either
assignment. Focused tests passed (59). Svelte reported zero errors and
warnings. Production HTML is 1,366,333 bytes (+16,528), with 1,558 more
bytes of STEP scripts. No dependencies added. Full regression stays on
the morning schedule. The expanded Python STEP scenario was syntax checked.

Unique paths and comparable local geometry are still required. Confirm
all suggestions. Keep JSON and project backups separately. Recovery is
limited to dimensions on this browser. Redeploy v51 to roll back, retaining
v7 measurement files and projects containing them for v52 or later.

Next validate independent STEP exports and ambiguous repeated parts.
Physical mobile devices and industrial assemblies remain unverified.
Motion remains deferred.

### MEAS-02 and DOC-01 · STEP revision review and portable dimensions

Site v51 delivers five increments.

1. Dimension JSON v6 stores review hints for eligible STEP faces.
2. Remeasure proposes current trimmed areas, radii and diameters.
3. Paired review recomputes minimum gaps and supported analytic angles.
4. Revision CSV includes changes, limits, selections and unresolved rows.
5. Project v4 carries committed dimensions, notes, visibility and links.

Choose Measure → Saved → Save JSON before switching to a revision. Use
Open JSON → Remeasure, check the suggested faces, tick Include and use
Add selected. Export Revision CSV before closing review. Use Repair when
a hint fails. Save project as includes committed dimensions. Annotations
restore against the embedded model with a clean history. Earlier project
and dimension formats stay readable. Redeploy v50 to roll back, keeping
v4 projects and v6 measurements for v51 or later.

51 focused tests passed across revision, repair, CAD inspection, dimension
and project exchange, and the epic register. Type checks and production
build passed with zero diagnostics. Standalone HTML is 1,349,805 bytes
(+7,193 within 16 KiB). Full regression remains on the morning schedule.

In Chromium preview, Open CASCADE remeasured three saved readings after
the STEP roller moved 10 mm along X. The minimum rose from 25.00 to
34.57 mm, radius stayed 5.00 mm and axis angle stayed 0.00°. No proposal
was preselected. Revision CSV downloaded. A downloaded project reopened
with all three Linked CAD faces labels and both history buttons disabled.

Hints require unique named paths and distinct normalized bounds, up to
100,000 triangles per part. They cannot prove persistent engineering
identity. Ambiguous, incomplete and unsupported cases need manual review.
Physical phones, exporter diversity and industrial scale remain unverified.
Next improve native matching for rotated placements using validated local
frames. Keep motion deferred.

### MEAS-02 · Native CAD measurement repair

Site v50 adds manual repair for saved STEP face area, radius, diameter,
minimum gap and supported plane and axis angles. On a changed model use
Saved → Open JSON → Review CAD readings. Use Remeasure for mixed lists
with mesh links. Repair CAD in Saved replaces one reading in place.
Pick the new faces, choose Review, compare the values and limits, tick
Include and confirm. Undo restores the prior list. Save the revised JSON.

The active B-Rep session checks face ownership and repeats the kernel
query. The recorded kernel must match. A larger distance solver tolerance
is flagged separately from design limits. No automatic matching of CAD
faces, schema changes, added dependencies or motion work. Redeploy v49
to roll back.

52 distinct focused checks passed across native repair, CAD inspection,
kernel, analytic references, mesh revision and repair, annotations,
features and the epic register. Production build and type checks passed
with zero diagnostics. Standalone HTML is 1,342,612 bytes (+6,552 within
16 KiB). Full regression remains on the morning schedule.

Chromium preview used Open CASCADE on the sample and a second STEP with
the roller moved 10 mm along X. The 25.00 mm original gap became
34.57 mm, outside 25 ± 0.1 mm. Both solver tolerances were 1e-10 m.
Review started unchecked. In-place replacement kept one saved row.
Undo and Redo restored the expected list counts. Properties and angles
have focused SDK coverage. Physical phones and industrial scale remain
unverified.

Next investigate stable native reference identity across revisions,
including repeated occurrences and ambiguous candidates. Never trust a
face number across files. Keep motion deferred.

### MEAS-02 · Manual mesh reference repair

Site v49 allows fresh picks for failed links or a questionable automatic
match after Open JSON → Remeasure. Select Repair or Pick again, use the
same feature or ordered pair and method, then choose Review. Verify the
parts and readings, tick Include and choose Add selected. Replacements
preserve the annotation text, visibility and limits. A new pick removes
previous approval for that row. Cancel keeps the previous proposal.
No dependency, archive, dimension schema or motion changes. Redeploy
v48 to roll back.

31 distinct focused tests passed for annotation exchange, linked features,
paired revisions, repair and the epic register. The production build had
zero type errors or warnings. Standalone HTML is 1,336,060 bytes
(+4,454 within 16 KiB). Full regression remains on the morning schedule.

Chromium preview detected a change from two triangles to four. Repair
changed a 6,000 mm² area to 7,500 mm² and flagged it outside 6,000 ± 5 mm².
Cancel retained selection, a second pick cleared approval, and Add selected,
Undo and Redo moved the count through one, zero and one. Paired repair
has SDK coverage. Physical devices and large assemblies remain unverified.

Only linked unsectioned mesh measurements qualify. Next MEAS-02 work is
manual native CAD face replacement with kernel and tolerance checks.
Persistent CAD identity remains open. Keep motion deferred.

### MEAS-02 · Linked mesh pairs

Site v48 adds revision review for distance and angle annotations with
two compatible mesh references. Save an unsectioned measurement, verify
Linked mesh pair in Saved and export the list. On a changed model, use
Open JSON, Remeasure and Add selected. Original part order, snap modes,
anchor locations relative to each feature, method, limits, notes and
visibility carry forward. Missing projections remain unavailable.
Version 5 carries paired references. Versions 1–4 remain readable.
No new dependencies, project archive changes or motion work. Redeploy
v47 to roll back and keep v5 files for v48 or later.

39 distinct focused checks passed across paired and single revision
review, annotations, mesh features, projections, dimension layout and
epic registration. Production build and type checks passed with zero
diagnostics. Standalone HTML is 1,331,606 bytes (+6,701 within 16 KiB).
No full suite rerun.

Chromium preview saved a 29.93 mm perpendicular and a 90° line angle
on a 100 × 60 mm rectangle. The same JSON on a skewed 145 × 90 mm
bounding box yielded 44.89 mm on extension, 89.46 mm offset, 100.09 mm
diagonal and 63.43°. No rows were preselected. Undo and Redo changed the
list count from two to zero and back to two.

Check symmetric features manually. Remeshed models, native CAD identity,
sectioned picks and older snapshot-only pairs require a fresh pick.
Physical phone and large-assembly performance remain unverified.
Next MEAS-02 work is manual reference repair after incompatible edits
with an explicit before and after review. Keep motion deferred.

### MEAS-02 · Explicit remeasurement of linked mesh features

Site v47 gives new unsectioned mesh edge lengths, planar face areas,
fitted radii and diameters a feature reference when within budget. Open
the previous dimensions JSON on a revised model, choose Remeasure and
review before adding selected results. A mismatch never imports the
previous markers automatically. Added results preserve limits and notes
and remain linked. Other measurements still require a fresh pick after
changes. Files with links require v4. Keep the old file for comparison.
Redeploy v46 to roll back. No motion, dependency or archive changes.

33 focused checks passed including incompatible connectivity, distorted
rims, translated and resized parts, cancellation, backward compatibility
and epic checks. Production build and type checks passed with zero
diagnostics. Standalone HTML is 1,324,905 bytes (+8,729 within 18 KiB).
No full suite rerun.

Chromium preview saved a 100 × 60 mm plate face at 6000 ± 5 mm².
Opening that JSON on a 125 × 60 mm revision kept the list empty.
Remeasure proposed 7500 mm² outside tolerance. Add selected was disabled
until checked. Selection added one row and Undo and Redo restored counts
of zero and one. Physical phones and large-assembly timings are unverified.

A structural match cannot prove design intent. Check symmetric features
before accepting. Limits are 100,000 triangles per part, 2,048 outline
segments and a 30 second remeasurement timeout. Next MEAS-02 work is
two-feature mesh distance and angle revision review. Native CAD identity
and remeshed geometry remain open. Keep motion deferred.

### MEAS-02 · Single feature annotations

Site v46 adds Save after one supported feature pick. Edge and Midpoint
use a mesh boundary segment. Circle offers radius and diameter. Face
saves a connected flat mesh area. CAD face uses the full native face
area and supports radii and diameters of cylinders and spheres. CAD
properties do not expose a distance solver tolerance. Captures share
the existing list, overlay, visibility and undo history. Save JSON
before leaving. Lists with features use v3, pair-only lists remain v2.
CSV keeps area and length columns separate. No changes to motion, project
archives or dependencies. Redeploy v45 to roll back and keep v3 files
for v46 or later.

39 focused checks passed across single features, annotations, CAD
inspection, dimension layout, mesh geometry, projection and epic status.
Production build and type checks passed with zero diagnostics. Standalone
HTML is 1,316,176 bytes (+5,827 within 16 KiB). No full suite rerun.

Chromium preview on a 64-sided disc OBJ showed R 50.00 mm, Ø 100.00 mm,
A 7841.37 mm² and L 4.91 mm together after Clear. File and tolerance
logic were tested through the SDK. CAD properties were checked with a
fixture adapter. Physical phones and live STEP remain unverified.

Next MEAS-02 work is associating saved readings with stable features
and detecting changes before explicit remeasurement. Current annotations
are snapshots. Keep motion deferred.

### MEAS-02 · Persistent perpendicular triangles and angle annotations

Site v45 retains the third point and foot of new perpendicular triangles.
Save distance and angle separately for supported direction pairs. Angles
use 0–90° and separate degree limits and CSV columns. The viewer projects
the saved triangle and angle with the camera and omits ambiguous glyphs
edge-on. Save JSON before leaving the model. The v2 reader accepts v1
values without inventing missing geometry. No project archive, motion or
dependency changes. Redeploy v44 to roll back and keep v2 files for v45.

38 focused checks passed across annotations, kernel inspection, dimension
geometry, feature resolution, projection, analytic measurements and the
epic register. Build and type checks passed with zero errors or warnings.
Standalone HTML is 1,310,349 bytes (+8,250). No full suite rerun.

Chromium preview on a 100 × 60 mm right triangle OBJ recorded 40.03 mm
perpendicular, 30.07 mm offset, 50.07 mm diagonal and an independent
90° line angle within 90 ± 0.1°. Both overlays remained after Clear
and switching to isometric. Exported both dimensions in a single JSON.
Kernel references were checked with a fixture adapter. Live STEP and
physical phone verification remain open.

Next MEAS-02 work is saving single-feature measurements such as radius,
diameter, edge length and face area. Saved values remain snapshots.
Automatic remeasurement after geometry changes is still open.

### MEAS-02 · Saved distance annotations and combined reports

Site v44 adds Save and Saved to Measure. Capture completed mesh and
kernel distances, edit titles, notes and optional nominal ± limits in mm,
and show numbered labels on the assembled model. Undo and redo operate on
the annotation list. Save JSON before leaving the model. A matching file
appends as one undoable edit. CSV includes hidden rows and explicit units.
No changes to project archives, dependencies or motion. Redeploy v43 to
roll back.

29 focused checks passed across annotations, kernel inspection, dimension
geometry, view projection, review packages and the epic register. Production
build passed with zero errors or warnings. Standalone HTML is 1,302,099
bytes (+17,918 within 18 KiB). No full suite rerun.

Chromium CPU preview measured rollers 5–6 at 8.00 mm and 4–7 at 112.00 mm.
Both labels followed the front view. Hiding roller 4 suppressed only the
second label. Edited its title, removed it and recovered it using Undo.
Verified both downloads and reopened the downloaded JSON on a fresh
conveyor. Both distances, the title edit and the 8 ± 0.1 mm comparison
survived. Kernel witness capture was tested with a fixture adapter.

Imported records are snapshots. They do not track edited geometry or
restore native face handles. Section, motion preview, explosion and Review
suppress labels. Crowded or offscreen dimensions remain available from the
list. Physical phone testing, live STEP annotation exchange, persistent
triangle diagrams and independent angle annotations remain open.

### E26 / S26.4 · Local review handoff

Site v43 adds **Open review package** and **Save review package** to
Review (Shift+Q). Each companion carries one camera, hidden set, optional
section, comment and anchored inspection. The recipient supplies the
same model and source revision. The viewer checks geometry and remeasures
before applying the view. This leaves the report export, project format,
motion and dependencies unchanged. Redeploy v42 to roll back.

27 focused tests passed, including a separate conveyor import, changed
occurrence paths and hidden geometry, oversized and malformed packages,
mismatched dimensions, cancellation and a final partial digest block.
Production build and type checks passed with zero errors or warnings.
Standalone HTML is 1,284,181 bytes (+7,860 within 12 KiB). No full rerun.

Chromium CPU preview downloaded a commented revision A inspection and
reopened the actual file on a fresh 19-part conveyor. It restored two
visible rollers, two section caps and the comment. Rechecked dimensions
were 200.000 mm and 8.000 mm with +0.500 mm clearance margin. Revision B
rejected the file without changing the 19-part view. Reopening on A
after a different camera preset and zoom reproduced both marker screen
coordinates after ending the section.

The geometry check is conservative. A different triangulation may need
a new review. The file is editable, local and unsigned. Hosted discussion
remains conditional on E19. Validation with actual reviewers, a permitted
customer model and target devices remains open across E26.

### E26 / S26.3 · Supplier inspection review

Site v42 adds Review (Shift+Q) and a roller example at `?demo=review`.
Select two visible occurrences, optionally isolate and section them,
then compare the full world-axis extent of A and the static surface gap.
The local JSON record includes user limits, source and view revisions,
mesh provenance, elapsed review time and closest points. Input and
revision changes invalidate prior readings. No new dependencies, motion
features or project schema changes. Redeploy v41 to roll back.

The generated 19-part conveyor gave Roller 5 a Z extent of 200.000 mm
and an 8.000 mm gap to Roller 6. Both errors were below 0.001 mm.
Chromium CPU preview showed two capped sections. The 7.5 mm minimum
gave +0.500 mm and changing it to 9 mm cleared the first result and
gave −1.000 mm after rechecking. The first automated check took 12.9 s
from opening the panel, including browser control overhead. Restoring
visibility brought back all 19 parts. On the final build the same
sectioned check took 12.7 s. Verified sidebar field placement, two
projected gap markers after ending the cut and a JSON download event.

38 focused checks passed. Production build had zero errors or warnings.
Standalone HTML is 1,276,321 bytes (+13,504 within 18 KiB). No full suite rerun.
All results use display meshes, including STEP. No containment test or
accuracy guarantee. Reference measurements, task times and device trials
with a supplier and a shop-floor reviewer remain open. Next is S26.4,
local handoff of a saved view, comments and anchored measurements.

### E26 / S26.2 · Progressive loading and CPU navigation

Site v41 adds a non-interactive bounds preview during large glTF and GLB
imports. Counts reflect decoded parts and triangles. Staging yields for
input between groups. The previous document and history remain active
until a complete candidate commits. Fixed missing repeated-geometry
recognition in the image-free GLB adapter. No change to file limits,
project schema, dependencies or motion. Redeploy v40 to roll back.

Fast navigation is on by default for eligible CPU assemblies. Use
Formats → Import report to turn it off. The temporary clustered mesh
can lose small features. Shaded navigation restores full detail after
160 ms of inactivity plus scheduling and drawing time. Sections, selected
parts, close-ups, measurements and the pick ray keep the original meshes.

Ran the [CPU benchmark](examples/assembly-benchmark.ts) on Linux Node
24.24.0, AMD EPYC 7763, 10,451,402,752 bytes reported RAM, 640 × 480 at
DPR 1. Twenty camera poses per mode on each 500-spacer fixture. Times
are milliseconds, with median and p95 separated by a slash.

| Triangles | Preview triangles | Full draw | Navigation draw | First bounds callback |
| --- | --- | --- | --- | --- |
| 100k | 56,000 | 46.9 / 67.0 | 38.8 / 70.0 | 34.7 |
| 1M | 64,000 | 244.7 / 436.8 | 33.6 / 64.4 | 58.9 |

One run per size. The smaller fixture's navigation p95 increased.
Both settled pixel checksums matched v40, and 10M stopped at the import
limit. The callback starts from in-memory bytes and excludes browser
delivery and painting. This benchmark exercises synchronous staging to
preserve the earlier comparison. It cannot establish first interactive
view, frame rate on a pilot laptop or device-specific cancellation latency.

68 focused checks passed, including cancellation during partial staging,
recovery, GLB reuse, 44 mm picks, close-up detail and pixel restoration.
Production build passed with zero errors or warnings. Standalone HTML is
1,262,817 bytes (+8,084 within 16 KiB). No full regression rerun.

Chromium CPU preview showed 128 decoded parts and 256,000 triangles
mid-import. Early Cancel and Escape after the preview preserved the
previous hidden gear, 5/6 visibility and R1. Automated pointer attempts
after the preview sometimes reached the viewer after commit. Cancellation
is available only during loading. A fully deterministic late-click test
and measured latency on target devices remain open. The report counted
one reduced zoom and no additional reduced draw after disabling Fast
navigation. GPU, physical mobile and customer assembly validation remain
pending. Motion stays paused.

### E26 / S26.2 · Shared WebGL geometry for repeated parts

Site v40 adds shaded WebGL instancing for compatible static glTF and
GLB placements. The worker compares each proposed copy against original
world coordinates. Selection stays independent, with full-resolution
meshes retained for inspection. Formats → Import report identifies
repeated parts, active WebGL batches and the last shaded draw count.
CPU rendering remains individual. No format, dependency or project
schema change. Motion remains paused. Roll back by redeploying v39.

Ran `node --expose-gc --import tsx examples/instance-benchmark.ts` on
the Node 24.24.0 EPYC 7763 host. Both paths used the same decoded parts.
Medians cover six preparations per path after one warmup pair with
alternating order. Initial model vertex buffers include retained world
positions and computed normals. Each batch also holds 32,000 matrix
bytes. Individual normals are allocated as needed when leaving shaded
mode, making the initial savings workload-dependent.

| 500 parts | Individual preparation | Instanced preparation | Initial vertex buffers |
| --- | --- | --- | --- |
| 100k triangles | 71.33 ms | 30.60 ms | 7,200,000 → 3,607,200 B |
| 1M triangles | 353.84 ms | 111.33 ms | 72,000,000 → 36,072,000 B |

Each spacer assembly produced one Three.js batch. These are CPU-side
preparation times. The benchmark excludes parsing, driver calls and
GPU execution. The CPU render benchmark matched both v39 pixel CRCs
and rejected 10M triangles. Its 1M decode took 305 ms versus 197 ms in
the earlier v39 run. Worker validation adds a scan and the runs were
not paired. No end-to-end speed claim follows from these figures.

67 focused checks passed including a 44 mm measurement, the farthest
instance triangle, isolated and hidden copies, transparent exclusions,
a textured conveyor, precision fallback, cleanup and the epic register.
Production build reported zero errors and warnings. HTML is 1,254,733
bytes (+6,597 within 12 KiB). Chromium preview used CPU and showed 500
matches. Verified neighbor hide, independent selection, isolation and
undo. The available browser lacked WebGL. Added a scheduled SwiftShader
check for actual draw calls, pending the next morning run. No full
regression rerun. Real GPU performance, device validation, progressive
loading and detail reduction remain open.

### E26 / S26.2 · Large assemblies, first CPU baseline

Site v39 adds [500 spacers](https://kerfmesh.ideallily8192.chatgpt.site/?demo=assembly)
and a [1M variant](https://kerfmesh.ideallily8192.chatgpt.site/?demo=assembly&detail=high).
Use Formats → Import report or Commands → Viewport performance. CPU
staging skips redundant normal generation. Transformed bounding boxes
let the CPU skip offscreen and fully clipped parts. Fit and dimension
queries reuse exact bounds at rest. Rotation keeps the precise scan.

Ran `node --expose-gc --import tsx examples/assembly-benchmark.ts` on
Linux, Node 24.24.0, AMD EPYC 7763, 10,451,402,752 bytes reported RAM.
Compared the v38 code (f46b446, staging extracted for the harness) with
the optimized code. Both used 640 × 480 shaded software draws, DPR 1,
20 poses at each zoom and 20 bounds queries. First draw starts with
in-memory bytes and includes decoding, staging and a bounds query.
The final paired run used corrected glTF accessor bounds metadata.
Times below are milliseconds, before → after.

| Metric | 100k · 40,159 B | 1M · 61,766 B |
| --- | --- | --- |
| First draw | 214 → 191 | 1,087 → 536 |
| Full median | 39.7 → 39.3 | 334 → 244 |
| Full p95 | 65.6 → 51.2 | 623 → 311 |
| 6× zoom median | 41.8 → 18.2 | 348 → 73 |
| 6× zoom p95 | 95.8 → 28.7 | 477 → 99 |
| Bounds median | 9.88 → 0.37 | 109.15 → 0.69 |
| Model vertex buffers, decimal MB | 7.2 → 3.6 | 72 → 36 |

CRC32 over all 40 pixel buffers matched both implementations at each
size (89717872 and 2589980544). Both rejected 10M triangles (277,772 B)
at the existing limit. An earlier pair with identical geometry showed
1M medians of 350 → 227 full and 366 → 66 zoomed. At 100k the earlier
p95 rose from 51 to 56 full and 49 to 55 zoomed. Short runs vary.
Sampled process ArrayBuffer counts include unrelated allocations and GC
timing. They cannot establish peak memory or rule out leaks.

55 focused checks passed, including the epic register. Svelte reported
zero errors and warnings. Standalone HTML is 1,248,136 bytes (+5,240
within 14 KiB). No new dependencies. Chromium CPU preview opened both
examples with 500 parts and 20 groups. The 1M report showed 34.33 MiB
of vertex buffers. Verified the 100k report on the public deployment.
Redeploy v38 to roll back. The scheduled morning browser check matched
both footers after switching workspaces. Scoped the assertion to the 3D
viewer and confirmed one match after a 2D round trip. The next scheduled
run will check the full flow. No full suite rerun.

S26.2 stays partial. Full-view CPU speed remains below the proposed
30 fps at 1M. GPU, physical devices, cold and warm loads, memory release,
cancellation latency, customer assemblies, instancing and progressive
loading need separate validation. Motion stays paused.

### E26 / S26.1 · File compatibility and import diagnostics

Site v38 adds the [file guide](https://kerfmesh.ideallily8192.chatgpt.site/?guide=formats)
to the footer and Commands. Search an extension, filename or format name.
The import report separates a rejected selection from the current model
and identifies loaded parts, source units policy, companions, appearances,
preview warnings and omitted STEP parts. No new native reader, remote
upload or conversion service was added. E26 is partial. Comparing a
permitted native assembly with its neutral export and testing external
reference fidelity remain open. Motion stays paused. Previous site v37.

51 focused tests passed across compatibility, projects, sessions, mesh
imports, commands and the epic register. Production build reported zero
errors and warnings. Standalone HTML is 1,242,896 bytes (+17,365 within
20 KiB). No new dependencies. Full regression stays on the morning schedule.

Chromium CPU preview initially exposed a disabled Formats action. Fixed
its initial state and verified opening it after reload. A drive.SLDASM
search gave conversion guidance. Conveyor.gltf showed 19 parts, 2 groups,
2 companions and 1,272 triangles. The spacing.step confirmation displayed
AUTOMOTIVE_DESIGN and cancelling retained 19 parts at R0. Actual native CAD
files, translated assemblies and physical phones were not tested.

### E26 · Engineering Tool Friction

Added a planned supplier and shop-floor review epic. The register now
tracks 27 IDs, keeping the original E0–E25. Its four scenarios cover
CAD access and conversion, large assemblies, browser inspection and
revision-aware collaboration. This planning change adds no proprietary
translator, hosted service or performance guarantee.

### VIEW-03 · Section caps and hatching

Site v37 adds [cross-hatched sections](https://kerfmesh.ideallily8192.chatgpt.site/?section=cross).
Choose Open, Solid, Hatch or Cross-hatch. The default Viewer fill is Hatch.
Wireframe hides caps. Picks continue to target retained source geometry.
Open boundaries, non-opaque parts and budget limits can leave cuts unfilled.
These fills use mesh estimates. Exact CAD sections and robust handling of
overlapping or self-intersecting shells remain open. Motion stays paused.
The previous deployment is v36.

34 focused checks passed across section geometry, rendering, inspection,
measurement and the epic register. A nested 8 × 8 fixture with a 4 × 4 hole,
a 2 × 2 island and a disjoint 2 × 2 square returned 56 square units within
0.0001. An open tube produced no cap. The production build had no errors
or warnings. Standalone size is 1,225,531 bytes (+8,518 within 20 KiB).
No dependencies added. Full regression stays on the morning schedule.

Chromium CPU preview showed five capped parts on the centre X and Z cuts
and three on Y. Tested all fill choices, Flip and hidden-line mode with
history at R0. Reviewed CPU renders and compiled the hatch shader snippet
with Mesa GLES 3.2. Physical phones and hardware GPU output remain untested.

### VIEW-02 · Hidden-line drawing views

Site v36 adds [Hidden lines removed](https://kerfmesh.ideallily8192.chatgpt.site/?display=hlr)
and [Hidden lines visible](https://kerfmesh.ideallily8192.chatgpt.site/?display=hlv)
to Display mode and Commands. Press Shift+R or Shift+T. Both modes
preserve visible strokes at crossings and show clipped section contours.
The second adds dashes behind retained surfaces. These mesh views use
screen-space silhouettes and treat partial transparency as solid. Exact
B-Rep curves, section caps and hatching remain open. Motion stays paused.
The previous site version is v35.

33 focused tests passed across drawing, display, commands, layout,
surface, camera, inspection and epic tracking. The production build
reported zero errors and warnings. Standalone HTML is 1,217,013 bytes
(+8,084 within 24 KiB). No dependency changes. Full tests stay on the
morning schedule.

Reviewed CPU renders of the six-part demo and corrected silhouette gaps
at narrow bevels. Chromium CPU preview retained the selected gear, X
section and R0 across both modes. Verified keyboard commands separately.
Both shader pairs compiled and linked on Mesa GLES 3.2. Device GPU
rendering and physical phone checks remain unverified.

### VIEW-01 · Viewport display modes

Site v35 adds [Shaded with edges](https://kerfmesh.ideallily8192.chatgpt.site/?display=edges)
and [Wireframe](https://kerfmesh.ideallily8192.chatgpt.site/?display=wireframe)
beside default Shaded. Select the cube menu next to Views, use Commands
or press Shift+D, Shift+E or Shift+W. A new model opens in Shaded.
Wireframe prioritizes open and sharp edges over lighter triangle lines.
Picking still uses the nearest retained surface. The 25° crease threshold
is a mesh display choice. Exact silhouettes and hidden-line views remain
open. Motion stays paused. Site v34 is the previous build.

29 focused tests passed for display, commands, layout, camera, surface,
inspection and epic tracking. The production build reported no diagnostics.
Standalone HTML is 1,208,929 bytes (+9,399 within 20 KiB). No dependencies
added. The full suite remains scheduled for the morning.

Reviewed the CPU output for the 65,312-triangle assembly in all modes.
Chromium CPU preview retained the selected gear, cut and visibility
through display changes. Undo restored the hidden part in Wireframe.
The live edges URL loaded all six parts after a refresh. Isolated shader
snippets compiled and linked under Mesa OpenGL ES 3.2. Full browser WebGL
and physical phone checks remain open. Extended the scheduled smoke test
and checked its syntax.

### IO-06 · Local OBJ materials and textures

The [textured vise](https://kerfmesh.ideallily8192.chatgpt.site/?demo=mtl)
is live on v34. OBJ imports accept local MTL libraries and PNG/JPEG
diffuse maps in one selection or in stages. Geometry only remains
available. Projects retain the original companions. See the
[contract](ARCHITECTURE.md#wavefront-companions-io-06). Motion remains
paused. Roll back to Site v33 if needed.

28 focused tests passed across OBJ, MTL, glTF, projects and epic tracking.
A separate worker handler check exercised both missing-file stages,
material transfer, legacy geometry and centimetre scale. Build diagnostics
were clean. Standalone HTML is 1,199,530 bytes (+7,317 within 24 KiB).
No new dependencies.

Chromium CPU preview reported 100.00 mm for the base, 32 × 32 px for the
insert texture and two companion files in the prepared save. The public
demo opened with 14 parts and 968 triangles. Screenshot capture timed
out. Physical devices, GPU rendering and independent exports remain
unverified. Browser picker and cancel cases were added to the scheduled
morning checks and syntax checked here. The full suite was not rerun.

### IO-05 · glTF and GLB surface shading

[Guarded conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=materials)
adds three translucent panels and four uprights. Expand a selected
material name to inspect its factors. Source colors toggles between
the original finish and solid inspection shading. See the
[rendering contract](ARCHITECTURE.md#surface-shading-io-05).
The project format is unchanged. Motion stays paused.

39 focused checks passed across surface shading, appearance, glTF,
Viewer, camera, inspection and the epic register. Build diagnostics
were clean. Standalone HTML is 1,192,213 bytes (+8,463 within 40 KiB).
No new dependencies. The scheduled browser script was extended and
syntax checked. The full suite remains on its morning schedule.

Chromium CPU preview loaded all 26 parts and 1,356 triangles. The guard
reported 22% opacity. Roller 5 reported 85% metallic and 23% roughness.
The neutral toggle retained all 26 parts. Preview screenshot capture
timed out. Separate software pixel tests checked mask holes, seams,
scalar channels and depth sorting. Verify independent exports, WebGL
and physical phones separately. Intersecting transparent surfaces can
have ordering artifacts. Roll back the demo to Site v32 if needed.

### IO-04 · Imported base colors and textures

[Conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gltf) on v32
shows the Ocean blue frame and Banded steel rollers. Toggle Source colors
for neutral inspection. Static glTF and embedded GLB can display PNG and
JPEG base maps. Project files keep their existing layout. See the
[appearance contract](ARCHITECTURE.md#source-appearance-io-04).
Motion remains paused. Site v31 is the previous build.

31 focused tests passed across appearance, glTF, Viewer, camera, inspection
and epic tracking. Build diagnostics were clean. Standalone HTML is
1,183,750 bytes (+8,601 within 32 KiB). No new dependencies.

Chromium CPU preview showed the blue frame, amber texture bands and both
material labels. The live toggle retained 19 parts and a 480 mm width.
Neutral screenshot capture timed out. The morning matrix includes a CPU
pixel comparison and WebGL UI checks. Live GPU and physical phone behavior
remain unverified. IO-05 subsequently added transparency and metallic
and roughness shading.

### IO-03 · Multipart glTF and companion files

The [roller conveyor](https://kerfmesh.ideallily8192.chatgpt.site/?demo=gltf)
is live on v31. Two external buffers supply 19 parts and 1,272 triangles.
The browser reported 480.00 mm across the frame. The sample command
also exercises missing-file recovery and cancellation. Local glTF
projects embed original JSON, buffers and supported images. Geometry
uses neutral shading. Texture display and material fidelity remain open.
Motion remains paused. The previous hosted build is v30.

Twenty-eight focused tests passed across glTF, OBJ, Viewer, projects
and the register. The build had no diagnostics. Standalone HTML is
1,175,149 bytes, up 16,182 within 32 KiB. No new dependencies.
Chromium verified both missing file names, cancellation, successful
retry and project download with one hidden part. The browser disconnected
during reopen. A separate worker-handler check reloaded all 19 parts and
the saved hidden ID. Python ZIP inspection verified all member CRCs and
companion lengths. The scheduled morning run covers the extended picker
and browser reopen cases. Physical phones remain unverified.

### IO-02 · Local OBJ import and mesh format discovery

Motion work is paused. E5 now supports local polygonal OBJ. The Viewer,
worker and project validator share the SDK format list. The unit chooser
supports mm, cm, m and in. Each named block can be selected and hidden.
Projects preserve source bytes, scale and visibility. Existing project
versions are unchanged. Older builds cannot read embedded OBJ files.

[Bench vise](https://kerfmesh.ideallily8192.chatgpt.site/?demo=vise) loaded
14 parts and 968 triangles on site v30. Chromium CPU preview verified
cancel, 100.00 mm Base plate width and the save summary with one hidden
part. Twenty-one focused tests passed across OBJ, projects, Viewer and
the epic register, including malformed inputs and a .km round trip.
The build reported zero diagnostics. The standalone file is 1,158,967
bytes (+15,374 within 24 KiB). No new dependency. Site v29 is the
previous build.

The scheduled morning run covers the new browser file-picker and download
cases. Physical phone checks remain open. IO-03 added multipart glTF
and IO-06 subsequently added OBJ material support. Independent
round-trip validation remains open. See [the contract](src/sdk/SPEC.md).

### ASM-07 · First mesh contact through a rotation

Clearance → Motion range checks the whole angle interval for a first
touch, including linked shafts and reverse rotation. Inspect first
contact previews the driver angle and witnesses. The sampled minimum
and first crossing remain independent. The worker returns unresolved
if a search cannot establish a result within its limits. See the
[rotation contract](ARCHITECTURE.md#first-surface-contact-on-a-rotation-asm-07).

The analytic 0–180° test found the 90° touch between two clear endpoints
within 0.00001°. The 25-output gear fixture first touched at 26.20586°
and crossed at the 30° sample. Single-pose checks on either side of
the estimate found separation and crossing respectively. Chromium CPU
preview verified both readings, contact inspection, keyboard return to
sample 3 and Off restoring the 90° draft.

Nineteen focused checks passed across rotation, slides, ranges, gears
and the epic register. Zero build diagnostics. Standalone size 1,143,593
bytes (+3,918 within 16 KiB). No new dependency or project fields.
Site v28 is the previous build. The full regression matrix remains
scheduled for the morning. Physical devices and independent industrial
assemblies remain unverified. Playback is sampled. Enclosure and forces
are outside this surface test.

### ASM-06 · Collision detection switch

The Joint motion switch starts off. When enabled, the Viewer checks all
visible pairs involving at least one moving occurrence within existing
worker limits. Edits settle for 160 ms. During playback a new sample
can start 250 ms after the previous check finishes. The label identifies
the checked pose. Only paused results can place contact markers. Opening
Clearance temporarily replaces automatic checks. Switching off aborts
active work. No new SDK, dependency or archive fields.

Six focused Node checks passed for pair selection, ranking and clearance.
Chromium CPU preview verified Space to enable, a 0.319 mm gap at 90°,
a crossing after changing the last output to 25, sampled playback,
disabling during playback and cancellation of a 61-position scan with
the 90° draft restored. Zero build diagnostics. Standalone 1,139,675
bytes (+3,475 within 8 KiB). The extended phone and WebGL regression
scenarios await the morning suite. No physical device test. The previous
hosted version was v27. Sampling can miss contact between positions.

### ASM-05 · Contact anywhere along a straight slide

Motion range now reports the first surface contact of a sliding driver
independently of the sampled minimum. Inspect first contact previews the
pose and points. Return to sample restores the selected reading. Editing
the inputs clears the result. No new dependency or project format.

A plane travelling from −10 to +10 mm with two clear samples first met
a ±1 mm foil at −1 mm and at +1 mm in reverse (within 0.000001 mm).
The 13 focused Node 24 clearance, motion range and sweep cases passed,
as did the two epic checks. Chromium passed the gear workflow at 390×844
CPU and 1280×800 WebGL, including the X slide, return to sample, marker
cleanup and project reopen. The phone was emulated. Zero Svelte diagnostics.
Standalone size 1,136,200 bytes, up 4,092 bytes within 16 KiB. Site v26
is the prior release. Continuous rotation, containment, independent CAD
validation and physical phone checks remain open.

### E23 · Morning regression schedule

One daily GitHub Actions schedule at 02:30 UTC (08:00 India time) runs
the full Node 22/24 matrix and all 12 browser scenarios. Manual dispatch
keeps the same coverage. During development only run relevant checks.
[Push verification](https://github.com/KerfMesh/KerfMesh-/actions/runs/51127896359)
ran just the Node 24 build, epic register checks and artifact upload.
Both full test steps were skipped. First scheduled run still pending.

### E23 · Parallel browser regression suite

The ASM-04 baseline [run 45](https://github.com/KerfMesh/KerfMesh-/actions/runs/51123939603)
took 162.5 s from first job log to last. About 98 s went to serial browser
checks. Compare completed runs using the same interval across both jobs,
excluding queue and hosting time. Keep both Node builds, all 121 tests per
version, both artifacts and all 12 browser scenarios. Compare the actual
browser flags and case arguments against the baseline, including both
gear workflows. The runner now logs each duration and rejects incomplete
coverage. A local test with an injected layout assertion verified that a
worker failure reaches the parent process. No viewer or SDK changes.

### ASM-04 sampled motion clearance

ASM-04 adds **Clearance → Motion range** for rotation and sliding, including
reverse scans and chosen stationary pairs. A worker samples 2–61 positions
and reports minimum surface distance and first observed crossing separately.
Scrubbing previews the measured geometry and witnesses. Returning restores
the user's draft. The current-pose workflow and .km versions are unchanged.
The [E8 register](EPICS.md) keeps continuous collision, enclosure and general
assembly constraints open. A narrow crossing between clear endpoints has
an explicit regression test. Restrict a scan to 1,000,000 input triangles
times poses, 100,000 input triangles per pose, 12 pairs and 30 seconds.

Node 24 passed 121 tests and the build had zero Svelte diagnostics.
The standalone viewer is 1,132,108 bytes (+10,977 bytes, within 24 KiB).
Local Chromium at 390×844 CPU and 1280×800 WebGL passed the gear workflow,
including cancel, sample inspection, reverse slide and project reopen,
on rerun with a longer browser startup allowance. The phone was emulated.
The release preview with Follower 2 output set to 25 and seven samples
from 0° to 90° showed the first idler/output crossing at 30° and minimum
input/idler gap of 0.291 mm. No physical device or industrial assembly
qualification. Roll back to site v25 if needed.

## ASM-03 single-pose clearance and acceptance register

The [acceptance register](EPICS.md) maps the original 26 epic IDs and
revisions to repository evidence and exit tests. At c5279da plus ASM-03,
18 have partial implementations, five are planned, two deferred and
one is a design example. None has passed full professional acceptance.
CI checks the scope IDs, state totals and evidence paths. Keep real
assembly testing, device measurements and independent pilot sign-off open.

ASM-03 adds Clearance in Joint motion. Pause at a pose, check linked
pairs or pick two visible parts, then select a result to see its location.
The worker checks at most 12 pairs and 100,000 unique input triangles
per run with a 30 s deadline. Results use render meshes even for STEP.
Gaps can miss containment or crossings at other poses. No contact forces,
tooth strength or safety verdicts are computed.

The old example's simplified teeth crossed at the starting pose. The
bundled demo now has narrower teeth. At 90° the two gaps are 0.319 and
0.325 mm. Changing Follower 2 output from 24 to 25 changes the drive
ratio while keeping the mesh fixed and flags the idler/output crossing.
Existing .km files retain their original geometry and format support.

Node 24 passed 117 tests. The build had no Svelte diagnostics and added
13,643 bytes to the standalone viewer (1,121,131 bytes total). Chromium
gear checks including project reopen passed at 390 and 1280 px. The
desktop rerun allowed more time for initial WebGL drawing. The 390 px
STEP suite passed with the pinned local reader after the intercepted
asset run timed out. Phone sizes were emulated. Roll back to site v24
if needed. Next is ASM-04, a bounded scan across a motion interval.

## ASM-02 connected drives

ASM-02 adds an editable tree of parallel rotational drives and a bundled
three-gear project. Open ?demo=gears or choose Motion → Try 3 gears on
the initial sample. Each of up to 12 followers can use the driver or an
earlier follower. The SDK rejects ambiguous, cyclic and disconnected
drives. Project v3 stores trees. Saves with fewer than two followers
keep the earlier formats. Future work includes local attachment frames,
general constraints and geometric clearance checks. The example illustrates
prescribed ratios without contact forces or design validation.

Node 24 passed 111 tests and the build had no Svelte diagnostics. HTML is
1,107,488 bytes (+34,834 bytes including the embedded example, below the
48 KiB budget). Chromium WebGL playback, editing and downloads ran at
320, 390 and 1280 px. The 390 px CPU test reopened an edited v3 project
at 180°, −90° and 150°. The STEP smoke test with local pinned reader
assets passed at 390 px. Phone viewports were emulated.

## ASM-01 first motion preview

ASM-01 adds Joint motion (Shift+J) for one visible driver and an optional
parallel follower. The SDK computes absolute poses in SI units. The viewer
supports a world axis through the display bounds center or a STEP cylinder
axis, position entry, playback, reset and return to rest. Apply retains
one study in memory. Save As writes .km v2 with the study or v1 without it.
The next engineering dependency is a joint graph with local attachment
frames. Geometry checks, contact, loads and failure diagnosis remain open.

Node 24 passed 107 tests. Svelte reported zero errors and warnings. The
standalone HTML is 1,072,654 bytes, up 18,722 bytes within the 22 KiB
budget. Chromium CPU tests at 1280 and 390 px compared the actual canvas
before travel, during travel and after reset and cancel. At 390 px the
GLB project reopened with a 90° driver and −45° follower. The STEP test
used pinned local reader assets and restored the picked Guide pin cylinder
axis, 90° rotation, both materials, gravity and visibility. The embedded
STEP matched the source bytes. Phone layouts were emulated.

## DOC-01 project filename compatibility

DOC-01 now saves .km and continues to accept .kerfmesh. The unrestricted
picker and bounded header check cover suffix changes by file providers.
The project archive version and validation are unchanged. JSON reports
produce a specific message explaining that a project is required.

The previous deployment sent a real .kerfmesh download with .zip appended
to the GLB/STL reader. The new build reopened that download as .kerfmesh,
.kerfmesh.zip, .KM, .km.bin, .km and without a suffix. The new .km copy
matched the old download byte for byte. The 390 px Chromium STEP round
trip restored materials, gravity and visibility and rejected a truncated
file. Node 24 passed 103 tests and the build had zero Svelte diagnostics.
Standalone HTML grew 833 bytes to 1,053,932 bytes. No physical Android
device or user project file was available for this reproduction.

## DOC-01 initial portable format

DOC-01 now supports explicit Save As and reopen for version 1 .kerfmesh
projects. A single local file holds the original STEP, STL or GLB bytes,
import scale, ordered IDs, applied materials, gravity and current visibility.
The generated sample has no CAD source. JSON reports remain optional.
Use the hosted STEP sample to test the full workflow. The materials,
physics and project libraries live in src/lib with separate entry points.
Reopening validates integrity and occurrence IDs before replacing the model.

Node 24 passed 101 tests. The production build had zero Svelte diagnostics.
Standalone HTML grew 15,757 bytes to 1,053,099 bytes. The 390 px CPU and
1280 px WebGL STEP checks used the pinned local reader. Both verified
exact embedded source bytes, assignment and gravity recovery, hidden parts
and a damaged project leaving the active scene intact. The desktop save
test substituted a file handle from Chromium's origin-private storage for
the OS prompt and checked cancellation, retry, writing and STL restoration.
A physical Android device, native OS chooser and original rotor were
unavailable. Annotations, automatic recovery and future schema migrations
remain open.

## ENG-04 physical properties

ENG-04 shares materials across internal STEP parts and assembly studies.
Open the information button on any leaf. Apply keeps the material name
and density and model gravity for this import. Mass and weight are visible
by default. Expand Inertia & gravity for the signed centroidal tensor and
force, plus a shaft moment on a cylindrical pick. Both reports use SI.
The headless engineering entry point supports a separate ideal gear pair
example. The Viewer does not drive joints or predict faults.

Node 24 passed a clean install, 95 tests and a production build with zero
Svelte diagnostics. HTML grew 9,867 bytes to 1,037,342 bytes. The pinned
local OCCT reader passed the 45° placed cylinder tensor check. Chromium
at 390 px CPU and 1280 px WebGL verified shared edits, zero and −Z gravity,
the pin's 0.1209 N weight and 1.5413 × 10⁻⁷ kg·m² axial moment, translated
copies, assembly tensor, cancellation, replacement and an open sheet.
A physical phone and the original rotor file were unavailable. Next,
establish versioned attachment frames and joint constraints before dynamics.

## ENG-03 assembly mass

ENG-03 adds Assembly mass to STEP properties, Commands and Shift+B. Assign
a material label and density per occurrence, copy across included solids or
study just the visible subset. Assignments survive panel closure after Apply
and clear on successful replacement. The SI report records the contributing
parts, volume, mass, center of gravity, scope and assumptions.

Node 24 passed 89 tests with zero Svelte diagnostics. Standalone HTML grew
14,701 bytes to 1,027,475 bytes. Chromium at 390 px CPU and 1280 px WebGL
verified the sample's 20.64 g mixed-density estimate and unrounded SI
coordinates. Isolating the guide pin gave 12.33 g with Visible only. The
four-part translated fixture at 7,850 kg/m³ gave 73.00 g and world X of
63.18 mm. This uses the pinned local reader in tests. A physical phone and
the original rotor file were unavailable. Multi-solid leaves, persistent
materials, overlap detection and inertia remain open.

## Studio workspace

The Viewer and Drawing use a shared graphite frame around a light or dark
working surface. Structure has direct hide/show controls with undo and redo.
Viewer adds a responsive camera rail, projected world axes and a switchable
screen grid. The demo uses a closer camera fit and a procedural metal finish
in WebGL. Imported geometry keeps its original appearance and camera fit.
The CPU renderer retains flat shading.

83 Node 24 tests passed and the production build reported zero Svelte
diagnostics. Standalone HTML grew by 18,881 bytes to 1,012,774 bytes. Checked
both app headers across 18 viewport widths, CPU Viewer regressions at desktop,
portrait and landscape sizes, four layout cases including eye-button history,
WebGL appearance and the 390 px STEP smoke test with pinned reader assets.
No physical phone or customer model was used.

## Analytic STEP inspection

ENG-02 adds native STEP plane, cylinder and sphere parameters, unsigned axis
and plane angles and reference distances. The bounded face minimum remains
the primary measurement. Properties and measurement JSON retain SI values.
Unsupported surfaces do not receive synthetic references. No new dependency.

Node 24 passed 82 tests with clean Svelte diagnostics. Entry HTML increased
by 5,855 bytes to 993,893 bytes. Native tests passed for a rotated 90° STEP
pair with 35 mm axis spacing, a 20 mm plane offset and a 12 mm radius
sphere. Chromium at 390 px CPU and 1280 px WebGL verified 37 mm axis spacing
versus a 25 mm gap, 80 mm versus 70 mm on translated copies, unit changes,
export and open-sheet handling. Tests used pinned local engine files. No
physical Android or independent industrial model validation.

## Viewer layout

P2 Viewer layout adds an always-available layout entry in the ready 3D
workspace. Users can dock and resize Structure, reorder or hide tools and pin
Visibility & history. The Viewer stores preferences separately from documents
and keeps independent sizes and edges for stacked and side-by-side layouts.
General extension registration and additional dockable panels remain open.

Node 24 passed 75 tests. The build reported zero Svelte errors and warnings.
The standalone HTML grew by 14,322 bytes to 988,038 bytes, under the 15 KiB
growth budget. Chromium passed layout checks at 1280×800, 820×390, 390×844
and 320×640, including a pending measurement pick, rotation, history revision,
toolbar shortcuts, cancellation, reload and reset. An emulated touch drag
resized the panel from 283 to 333 px and survived reload. No physical Android
device was used.

## STEP properties

ENG-01 adds CAD properties to the STEP toolbar and command palette. Shift+G
opens a report for a picked face or placed part. Native area and volume use
Open CASCADE integration in the worker. A uniform-density center of mass is
available for one verified solid. An optional positive density adds estimated
mass. The JSON report preserves SI values and any preview warning.

Node 24 passed 72 tests and the build with clean Svelte diagnostics. Entry
HTML is 973,716 bytes, within the 15 KiB growth budget. The 5 mm radius × 20 mm
guide pin gave 628.32 mm² lateral area, 785.40 mm² surface area and 1,570.80 mm³
volume. The 390 px CPU browser test confirmed 12.33 g at 7,850 kg/m³ and SI
export after switching to inches. The WebGL test checked the 80 mm translated
occurrence and an open sheet with no volume. No physical phone test or
independent industrial CAD validation. Multi-body mass and inertia remain open.

## STEP display recovery

The STEP preview now counts triangles before allocating typed buffers, retries
at reduced display detail above one million triangles and retries faces without
triangulation. Missing faces and omitted parts are reported in the Viewer and
measurement JSON. Completely undrawable models leave the existing document intact.

An 80-pair fixture reproduced the former combined error under the 200k limit.
The updated worker returned 490,560 triangles, 160 parts and a 25 m kernel gap.
A second WebGL case retained all 340 parts at 465,800 triangles using lower
detail. Local Node 24 passed 69 tests and the build. The reported rotor file
and physical Android device were unavailable for direct verification.

## STEP memory recovery

The STEP reader now grows from 32 to 512 MiB of WASM linear memory per
worker, releases its temporary file after parsing and retires workers on
native memory traps. The 25 MiB file limit and geometry budgets are unchanged.
A generated 4,979,766-byte, 720-part case reproduced the out-of-bounds
trap at the old 128 MiB cap. The new reader returned all 73,440 triangles
and a 25 mm B-Rep gap with 200,081,408 bytes of linear memory after import.
A second parser stress case (20,941,512 bytes with 450,000 extra point records)
also loaded in Node 24. All 65 unit tests and the production build passed.
The reported user file and physical phone have not been tested.

The assembly preview builds on b166c84 (Actions 50819099291). Named STEP
occurrences and nested groups now use the existing Structure tree, part
selection, visibility history and properties. Measurements export the part
path and native face ID for each witness. Unverified structure falls back to
generic geometry labels. This remains a read-only subset of STEP.

Node 24 passed 65 tests and the production build with clean Svelte diagnostics.
The standalone HTML is 962,854 bytes (+193). No runtime dependencies changed.
With the pinned reader assets, desktop WebGL and phone-size CPU Chromium
measured the 25 mm sample gap and 70 mm between guide pins in repeated
subassemblies. The sample used 32 MiB WASM linear memory after import.
The phone-size test also confirmed viewport selection and generic solid
fallback. The separate OCCT box and cylinder evaluation passed again.
Independent exporter files, colors, general unit handling and physical phones
still require validation.

## First STEP preview

The STEP preview builds on 6ffa02b. See [runtime setup and replacement](experiments/occt/PREVIEW.md).
The hosted Viewer accepts trusted STEP Part 21 files with an explicit engine
download. It maps triangles to native faces and displays minimum distance with
ordered witnesses. The 25 mm cylinder example used 32 MiB of WASM linear memory
after import, down from 100 MiB in the first experiment. This excludes other
browser memory. Assemblies are flattened, and IGES remains pending.

Local Node 24 passed 61 tests and the production build. The entry HTML is
962,661 bytes, up 11,166 bytes. The STEP smoke test passed at phone width
using the system proxy and a private compressed build, and on desktop WebGL
using the verified local upstream files. A fresh raw Chromium download was
blocked by the executor's network path. The opt-in tests are separate from
normal Viewer CI. Physical phone tests and full C++ rebuild evidence remain open.

## Earlier evaluation

The E6 browser evaluation builds on 1eb0bcb, which passed Actions run 50800361282.
The [optional experiment](experiments/occt/README.md) exchanges generated STEP
between real OCCT builds. A 40 × 30 × 25 mm solid produced six faces and twelve
triangles. Ordered witnesses matched a 25 mm gap in both directions. The curved
case returned 25 mm between two cylinders while the projected mesh separation
was at least 25.02086 mm. The reader allocated 100 MiB of linear memory.
That experiment kept the public Viewer mesh-only. No vendor binaries were committed.

The E6 interface increment builds on 9d5eb36. The previous build passed Actions run 50751962369. The Viewer now displays Mesh estimate and includes measurement provenance in saved JSON.

## B-Rep interface

- The standalone SDK kernel entry point exposes a cancellable session, validated per-instance triangle maps and face references tied to a model revision. Distance replies include ordered witnesses and a tolerance in metres. Queries reject stale or foreign picks.
- A test adapter uses two parallel faces 25 mm apart. It exercises the SDK boundary only. No CAD translator or WASM dependency is bundled. The Viewer continues to inspect mesh geometry.

DOC-01 landed directly on main at d6ddf75. Actions run 50751482042 passed Node 22 and 24 and all six WebGL and CPU scenarios. The compact display follow-up keeps the triangle count visible at 320 px. The hosted preview is deployed separately.

## Mesh document and visibility

- DOC-01 — one Viewer-owned SDK session publishes revisioned snapshots. The tree, Viewer and modal share the same document. File replacement starts a new generation, cancels obsolete jobs and rejects late results. Preparation validates new geometry before releasing the current assembly.
- The clock in the footer or Shift+V opens Visibility & history. Selecting Hub and hiding matches in the sample hides two parts in one undoable change. Restore keeps forward history until a new edit. Up to 50 changes are held in memory, with mesh buffers shared across revisions.
- The session covers mesh visibility. The independent drawing, persistent edits, exact B-Rep and STEP/IGES import remain open.

## Command palette and tools

- SDK-01 and UI-01 — each application owns an independent command scope with typed IDs, lifecycle events, disabled reasons, live toggle state, cancellation and teardown.
- Search from the Commands button or Ctrl/⌘ K. Keyboard bindings, contributed toolbar slots and the palette share action handlers. Text entry, file dialogs and the hidden app keep their own input.
- Viewer contributes 17 commands covering inspection, camera, structure and visibility history. Drawing contributes eight, including hiding the inspector and reversing the order of two holes to inspect signed offsets.
- Current registrations are fixed at mount. The existing panels are toggled by commands. Dynamic panel registration, docking, persisted preferences and external plugins remain open.

## Workspace baseline

- HOST-01 and SDK-01 — two bundled applications register against a framework-neutral host. Each visited ID gets its own retained surface. The 3D Viewer keeps its imported model, camera, selection, visibility history and inspection state while Drawing is visible. The theme is shared. Global keyboard actions are limited to the foreground app.
- Viewer receives renderer, sample and reader services from the browser entry point. Existing consumers can still use the SDK facade. Public data and service types are separate from Three.js, Svelte and worker implementations.
- Drawing uses a dimensioned 160 × 100 mm plate fixture, independent of 3D data. Select hole centres, inspect signed offsets and spacing, change units, hide dimensions, zoom, pan and fit. A to C is 134.16 mm. See src/platform/WORKSPACE.md and README.md.
- Retained apps consume memory until the workspace closes. Reload discards both sessions. No general 2D importer, hybrid viewport, simultaneous split view, shared document or untrusted extensions yet.

## Verification

Local Node 24 passed all 58 unit tests. Svelte diagnostics were clean. The standalone HTML grew from 950,818 to 951,495 bytes (+677 bytes against a 10 KiB budget). No package changes. The Chromium suite covers two renderers and three viewport sizes, including a JSON download after switching to inches. See the push workflow for final results.

## Next

1. Rebuild from C++ with audited sources and toolchain, test physical phone memory, validate units with independent STEP fixtures and expand assembly metadata coverage. See experiments/occt/PREVIEW.md.
2. Add adapter registration and explicit document lifetime across multiple views. Define transaction boundaries for edits beyond visibility.
3. Extend the toolbar slots to panel contributions and user layouts. Add multiple instances and a hybrid sample with explicit document sharing.
4. Preserve the backlog for annotations, reports, Duct Planner, generic routing and engineering validation.

Release gates include physical-device benchmarks, dependency notices, owner choice of outbound license, production deployment verification and independent CAD validation.
