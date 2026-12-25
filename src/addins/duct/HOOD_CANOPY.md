# Duct Planner · Hood and canopy design

**Design draft 0.3 · 25 December 2026** · [Current capabilities](SPEC.md) · [Engineering acceptance](../../../EPICS.md) · DUCT-01 · E12–E14 · E32

A designer should be able to survey a kitchen once, place a canopy over the cooking line, route its exhaust around a beam and see how a change affects fit, airflow and cost. The same design should work from manual measurements on a desktop or from a reviewed room scan on a phone.

**Extend `kerfmesh.duct`. Keep one KerfMesh capture workflow.** Interior Designer and Duct Planner should use the same measurement, scan review and AR placement tools. Each add-in owns its own equipment and design decisions. No second scanner, room model, routing engine or app registration.

The first design case is a commercial kitchen wall canopy with one top outlet. Island canopies follow once the exposed sides and replacement air can be reviewed. General duct routing stays available without a hood. Industrial extraction needs its own assessment of the process, contaminants and worker exposure. Kitchen sizing rules do not transfer to those cases.

**First camera milestone** · [Place a pipe on a wall or ceiling and walk around it in live 3D](#live-3d-camera-placement). See [delivery order](../../../ROADMAP.md#duct-planner) and [competitor benchmarks](#competitor-benchmarks-and-reuse).

## 1 · What the designer does

| Step | Proposed interaction | Result to inspect |
| --- | --- | --- |
| Survey | Choose **Use room**, **Scan room** or **Enter dimensions**. Mark the back wall, floor, ceiling, beams, shafts and candidate discharge location. | A dimensioned room with a list of unmeasured areas. Check critical spans with tape or laser. |
| Define the cooking line | Select existing objects or draw appliance footprints. Set working height, appliance type, duty, fuel, emissions and operating schedule. | An editable line in plan and section. Confirm every appliance. A detected box cannot establish duty or fuel. |
| Create the canopy | Select the line and choose **Fit canopy**. Adjust front, back and side projections, lower edge height, top profile, filter bank, service space and outlet. | A live plan, section and 3D preview. Show actual coverage on each side and expose differences from any applicable listing. |
| Place and route | Preview at real scale in AR or drag in the model. Snap the first duct to the collar. Pick a destination, add waypoints and compare paths. | Highlight the affected segment, obstruction and remaining gap. Show the filter removal path and access to cleanouts. |
| Review and issue | Compare flow, losses, replacement air, supports, sheet quantity and estimate. Recheck after moving a beam or appliance. | One revision for drawings, quantities, assumptions and open issues. Drafts remain visibly marked for review. |

Use the existing Inputs tree, for example **Duct Planner → H1 → Collar C1 → Width**. Every numeric edit, drag and accepted measurement goes through a typed command with the same constraints, stable IDs and undo history. Let the user select an issue in the report to locate the corresponding part in plan or section.

## 2 · One survey shared across KerfMesh

**Available today at [v92](https://github.com/KerfMesh/KerfMesh-/commit/f7df202e0403c1f1e459f1a20d24d0eaa6a42adf).** In Interior Designer, review the room, then use **Living room → Send to Duct Planner → Export room snapshot**. In **Apps → Duct Planner**, choose **Import room**. The [snapshot](../../sdk/room-exchange.ts) carries a metre-based plan, room ID, revision, conservative obstacle boxes and optional openings. Duct uses the plan cut and boxes for the route. It disables the sample beam. An opening is not authorization for a penetration. Later Interior edits require a fresh snapshot.

The [Duct manifest](manifest.ts) declares hybrid mode, Inputs, camera and local files. Its [model](model.ts) previews one level run in round pipe or round, square or rectangular sheet, up to two bends, ceiling supports, losses and a sample fan curve. [By length and Hood sheets](SPEC.md#measure-and-sketch) now cover a measured run and a five-piece nominal canopy with editable template assumptions. [Live straight placement](SPEC.md#3d-preview-and-live-placement) uses the shared tracker. Hardware validation, roof risers, connected hood routing, equipment sizing and fabrication allowances remain open. Interior's [tracked and depth previews](../interior/SPEC.md) still need physical validation.

### Ownership and migration

| Owner | Reuse now | Proposed change |
| --- | --- | --- |
| KerfMesh host | [Studio](../../sdk/studio.ts) exposes optional `camera`, `tracker` and `depth` through the [active workspace](../../workspace/suite.svelte.ts). | Enable camera and worker grants for Duct only with the feature. Keep session ownership, permission, cancellation and disposal in the host. |
| Shared SDK and UI | [Planar ruler](../../sdk/capture.ts), [hit tests and spans](../../sdk/tracking.ts), [depth sweep](../../sdk/depth.ts), [survey](../../sdk/survey.ts) and room exchange. | Extract generic prompts, review, alignment and overlay controls from Interior's [Scan](../interior/Scan.svelte) and [Tracked](../interior/Tracked.svelte) views. Publish a neutral interface for reviewed surfaces, measurements and placement previews. |
| Interior Designer | Room editing, furnishing and [furniture placement](../interior/tracked.ts). | Switch existing controls to the shared workflow first. Retain furniture recognition, catalogue matching and finish choices here. |
| Duct Planner | Room import, [routing](../../sdk/lanes.ts), [airflow](../../sdk/airflow.ts), [supports](hangers.ts) and estimating. | Supply equipment anchors, collar orientation, proposed geometry and clearance volumes. Evolve the same add-in to hybrid views. Keep its calculations independent of camera availability. |

Do not import Interior internals from Duct or require Interior to be active. Keep the SDK framework-neutral. Reuse host UI components separately. Load capture and rendering only on demand. Preserve the 30 KiB gzip Interior entry budget. Check that opening a manual duct project loads no camera worker or Interior catalogue.

### Review and placement contract

1. **Reuse before scanning.** Offer an already reviewed room by ID and revision through the host, with the existing `.kmspace` import as the portable path. Show the selected revision before attaching it. Keep `.kms` scan drafts separate. Never relabel an imported snapshot as a calibrated scan.
2. **Survey on request.** Start only after an explicit tap. Guide a slow sweep when depth is available. Otherwise allow tracked two-point marks or manual dimensions, including empty and unbuilt rooms. Keep the planar ruler limited to one calibrated plane. Always allow entry without a photograph.
3. **Align and verify.** Use room-local metres, X across the back wall, Y up, Z into the room. Confirm origin, direction and a check distance. Transform tracked points into that frame before placement. Reject unknown scale, ambiguous orientation or stale tracking. Preserve source, time, uncertainty when known and manual overrides alongside the reviewed geometry. Snapshot v1 lacks per-field evidence. Treat missing provenance as unknown.
4. **Preview the actual assembly.** Anchor the lower rim to the selected line and elevation. In AR display the rim, outlet axis, duct envelope and access zones. Distinguish observed, proposed and conflicting geometry by outline and label. Suspend placement after tracking loss. Require realignment on a new session. Never infer hidden services or structural capacity from visible surfaces.
5. **Apply once.** Preview changes on rescan, including deleted obstacles and conflicts with manual dimensions. Keep unrelated edits and locked values. Apply selected changes as one undoable transaction. Cancel leaves the project intact. End sessions on hide, app switch, cancellation or disposal. Retain no raw imagery or depth frames in the project.

### Live 3D camera placement

**v100 · Connected site drawing** · [Field workflow and constraints](SPEC.md#site-drawing). Room coordinates now survive save and reopen. Matching uses three measured floor marks in tracked AR or two visual references on the normal camera. A single drawing includes ceiling support pairs, column detours, the hood connection and a grill table. Automatic room recognition, measured drift on physical hardware, multi-branch routing and attachment design remain open.

**v99 shared camera** · The normal camera uses the shared [placement controls](../../sdk/ui/CameraPlacement.svelte) and [video lifecycle](../../sdk/capture.ts). It displays existing 3D duct, canopy and transition geometry over live video. Enter measured sizes for the model and its estimate. Screen alignment is temporary and has no physical scale. The same controls accept furniture or room bounds from Interior Designer. Walk-around registration remains specific to tracked AR.

**v95 status** · Manual 3D and in-session wall and ceiling placement of independent straight sections have been implemented. The following describes the full acceptance target, including hardware work, depth occlusion and room re-alignment that remain unverified or pending.

**AR1 · Place a pipe and walk around it.** Open the live camera, choose a pipe or duct and tap a confirmed wall or ceiling. Pick the first point, trace the run, then set diameter or section, bends, finish and mounting gap. Preview brackets or hangers. Confirm once. Leave selection mode and keep the camera open. The pipe should look installed in the real room, even when the user aims at something else.

- Show solid geometry at 1:1 scale over the live camera feed. Use the shared materials, perspective, shading and depth buffer for round pipes, rectangular ducts, elbows, joints, supports and the canopy. Walking sideways reveals another face. Approaching makes the part appear larger. Looking up shows the underside. A line, label, camera-fixed image or isolated 3D viewer cannot satisfy this requirement.
- Lock the assembly to the room. Moving the phone updates the view only. Keep the pipe in place when the reticle leaves the surface, when the pipe leaves the frame and when the user returns. Keep several placed runs visible together. Reposition, resize, reconnect or remove a part only through an explicit edit with Undo.
- Hide parts behind observed beams, columns or other real foreground geometry when reliable aligned depth or a verified room mesh is available. Show the remaining visible portions in front. Without occlusion data, label the limitation. Keep any see-through inspection mode separate and off by default.
- Distinguish **no new surface hit** from **lost tracking**. The first disables new placement while existing geometry remains visible with a valid pose. On lost pose, hide unreliable geometry, pause edits and guide realignment. After reopening a saved room, verify alignment against known marks before revealing the saved assembly. Never attach it to the new camera origin.

**Acceptance scene.** In a 3.00 m high room, use a 200 mm outside diameter and 50 mm surface-to-pipe gap. The ceiling run centreline is 2.85 m above the floor. Against a wall at Z = 0 facing into +Z, the wall run centreline is at Z = 0.15 m. Connect the runs with a compatible elbow and preserve its tangencies. These are synthetic display inputs, not installation clearances.

1. Replay fixed camera poses from the front, below and to the side. Compare projected connector centres and silhouettes to reference projections. Check that the object transforms, dimensions, connections and document revision remain unchanged during navigation.
2. On a supported phone, walk sideways, approach, turn 180°, return, then look down and back up. Use independent marks on both planes to record registration error and drift. Pass only inside a predeclared device tolerance. Verify partial hiding behind a beam, depth unavailable, tracking reset, re-entry and a second pipe. Record device, browser, lighting and failures.
3. Refuse camera access or use an unsupported device. Offer manual design and normal 3D review. Do not label either as live AR. A preview cannot establish measured fit or installation approval.

See the [shared placement contract](../../../ARCHITECTURE.md#live-3d-placement) for host responsibilities. Duct Planner owns profiles, joints, mounting rules and the route. Room Services can supply pipe geometry through the same contract. Interior Designer keeps its furniture tools.

## 3 · Constructing the hood

![H1 in plan and centre section with a 2700 × 1200 mm canopy, three appliances and one top outlet](canopy-study.svg)

**H1 is a synthetic geometry test.** Its dimensions and the flow example below are arbitrary inputs for verification. They carry no installation recommendation.

1. Project the selected work surfaces onto the floor in the cooking line's local axes. Use their union for coverage and its bounding rectangle for the starting rim. Add the four independent projections. For three adjacent 800 × 900 mm appliances, the line is 2400 × 900 mm. Adding 150 mm at each end, 300 mm in front and zero behind gives **2700 × 1200 mm**.
2. Set the rim at 2100 mm above the floor. Above a 900 mm surface the vertical gap is **1200 mm**. Check each surface separately if heights differ. For an island expose all four sides and remove the wall constraint.
3. Place a 2100 × 800 mm top at 2500 mm, centred along the length and flush to the back. Join corresponding corners to form the rear, front and two end panels. Equal profiles give a box canopy. Reject inverted faces and self-intersection.
4. Project a 400 × 300 mm rectangular collar opening onto the top. Its centre is 1350 mm from the left rim edge and 450 mm from the back. Store the outlet centre, normal, clear section and connection plane separately from the cutout. Check flange margins, seams and filter interference before subtracting the opening.
5. Add plenum, removable filter bank, collection channel, mounting points and service zones as configurable parts. Preserve manufacturer constraints for a listed assembly. Flag a custom modification for renewed review. Keep exact geometry and display meshes separate.

When an appliance moves, show the resulting coverage first. Refit an unlocked hood on confirmation. A locked hood retains its position and shows any uncovered edges. Moving the outlet invalidates the connected route and dependent schedules.

### Field transitions · D03

**v96 status** · [Transition](SPEC.md#transition-and-panel-drawings) implements the seven mm measurements, adjacent face alignment, an explicit one-time size copy, four developments, 3D view, pricing and nominal SVG and DXF output. The panel exporter also covers H1. Inch display, persistent connector links, constraints on surveyed ports, clash review, tabs and verified shop patterns remain open. The face buttons and keyboard controls use KerfMesh commands.

An installer replacing a fitting can start with two openings and a measured separation, without creating a room or a hood. A designer can instead select the canopy collar and the first downstream connector. Both paths create the same editable fitting. Display the source of each dimension and warn before detaching a connector.

The [FieldFab tutorial](https://www.fieldfab.net/how-to/) and its [13-second clip](https://www.fieldfab.net/wp-content/uploads/2020/12/RPReplay_Final1609164992-1.mp4) are the interaction reference. Around 0:03 the clip asks about the left face, around 0:08 it asks about the right, and by 0:11 the opposite side is straight. The guide describes long press, seven measurements, tabs and outside-face cutting layouts. Room scanning and installation checks are KerfMesh proposals. The clip demonstrates face alignment.

**Seven inputs.** For parallel, untwisted rectangular ends, collect inlet width and depth, outlet width and depth, axial length, signed width offset and signed depth offset. Show millimetres or inches, store metres and reject non-finite values or nonpositive sizes. For skewed axes or rotated ends, explain that this fitting cannot directly join the ports. Keep both ports fixed.

![Three front elevations of T1 showing the centred outlet and left or right alignment](transition-fit.svg)

Use a local front view with the inlet below and outlet above. Positive width goes right, positive depth goes away from the viewer. Offsets move the outlet centre relative to the inlet centre. Transform this frame through the connector pose. Orbiting the camera never swaps the part's named faces.

| Face to align | Constraint on the centre offset | T1 example |
| --- | --- | --- |
| Left or right | Left uses `(Wout − Win)/2`. Right reverses the sign. | 600 → 400 mm gives −100 or +100 mm. |
| Front or back | Front uses `(Dout − Din)/2`. Back reverses the sign. | 300 → 300 mm gives zero on either face. |

1. Select a face by touch and hold, pointer or keyboard. Offer **Align face**, **Centre** and **Release constraint**. Preview the changed dimension, fixed edge, affected connections and any new clash. Confirm once, cancel without mutation or undo the complete change.
2. Allow two adjacent constraints. For equal end widths, both side faces can align at zero offset. For unequal widths, offer to replace an opposing constraint explicitly. Apply the equivalent rule to depth. When two surveyed endpoints are fixed, flag incompatible edits and offer an intermediate offset fitting. Never move a measured endpoint silently.
3. Recompute linked dimensions after resizing, update all four developments and refresh the price from the revised quantities. In the 500 mm long T1 example, each side has developed height 509.90 mm when centred. Left alignment changes these to 500.00 mm and 538.52 mm. Right alignment exchanges them. A mirrored part can have the same total price.
4. Keep **Model**, **Patterns** and **On site** on the same revision and selection. Use the shared AR overlay where available. Keep manual editing, dimensioned 2D output and the 3D preview available without a camera.

## 4 · Routing, airflow and safety review

**Route from the physical connector.** Extend the existing routing service with elevation changes, rectangular sections, elbows and round-to-rectangular transitions. Use actual fitting takeouts and outside envelopes, including insulation or enclosure. Test the swept solid, supports and maintenance zones against the room, beams and other services. Only allow a wall or roof crossing at a reviewed penetration. Report which constraint blocks each attempted path. A failed candidate search does not prove that every path is impossible.

**Establish demand independently.** Record the equipment schedule, grease or heat and moisture service, wall or island arrangement, hood listing, mounting range and governing design basis. Use a verified manufacturer duty point or an applicable reviewed calculation. If a source specifies a rate per unit length, record which length and units it uses. Never infer exhaust flow from canopy area alone or substitute Duct Planner's domestic extract tables. Show missing demand as unknown.

**Check the proposed path.** For internal area `A` and flow `Q` in m³/s, speed is `Q/A`. For a rectangular section use hydraulic diameter `2wh/(w+h)` for the Darcy calculation. Sum straight losses `f(L/Dh)ρv²/2`, fitting losses `Kρv_ref²/2` at each fitting's stated reference section, and documented equipment losses at the same flow. Record filter condition, pressure basis and data sources. Avoid counting the same hood or filter loss twice.

| Independent arithmetic check | Expected result |
| --- | --- |
| 2160 m³/h through a clear 400 × 300 mm section | 0.600 m³/s, 0.120 m², 5.000 m/s |
| Air density 1.2 kg/m³, length 6 m, Darcy factor 0.020 | Velocity pressure 15 Pa, hydraulic diameter 0.342857 m, straight loss 5.25 Pa |
| One example fitting with K = 0.60 at that speed | Fitting loss 9.00 Pa, subtotal **14.25 Pa** before hood, filters, discharge and other equipment |

Compare the system curve with a documented fan curve at compatible density and pressure basis. Report a missing or out-of-range intersection. Balance dedicated makeup, supply and transfer air against exhaust and return flows at the room boundary. Flag drafts across the capture area. Predicted flow cannot establish capture and containment on site.

**Require an explicit review record.** Store jurisdiction, edition, clause or listing, applicable conditions, inputs, result and reviewer for each check. Separate geometry conflicts, unmet criteria and unassessed items. Review grease drainage and slope, cleanout access, duct construction, fire separation, suppression, interlocks, support capacity, discharge location and commissioning with the responsible professionals. Keep unresolved items visible in every draft. Never issue automatic certification or machine-ready output from a scan.

### Network and equipment selection · D04–D06

- **Route alternatives.** Start in the browser from room geometry or a locally imported plan with a verified scale. Trace supply, makeup and extract paths separately. Support straight sections, round and rectangular bends, offsets, reducers, transitions, tees, branches, terminals and cleanout access. Respect locked segments, compatible services, slope, penetrations and separation rules. Rank feasible alternatives by pressure loss, purchased material and installed cost. Show length, bend count, access and clashes side by side. Keep blocked options diagnostic.
- **Live calculations.** Offer sizing by flow and target speed in SI or CFM/FPM. Check continuity at branches, losses along every path, critical path, terminal flow against target and balancing adjustments. Recompute affected paths in a cancellable worker. Label older results stale until the matching revision returns. Show arrows, velocity and pressure in plan and 3D with numeric labels, units, legend and reduced motion. Label the view as a network calculation. It cannot predict capture plumes or certify ventilation.
- **Automatic shortlist.** Filter authorized fan and blower records by application, flow, pressure, density, speed range and connection compatibility. Compare operating margin, sound, power, dimensions and cost only when supported by data. Show curve source, edition and rejection reasons. Require designer selection. Include makeup air equipment, controls, accessories and a specialist-specified fire suppression allowance in the package. Keep fire design and sign-off with qualified reviewers. Missing evidence prevents a verified selection.
- **Scope boundary.** Reuse the space exchange for residential supply and return layouts. Keep residential load assumptions and commercial grease exhaust criteria in separate, versioned profiles. Unsupported systems retain a geometric layout with a clear list of missing calculations.

## 5 · Fabrication and cost

### Pipe and sheet alternatives

[Duct Planner 0.8.1](SPEC.md#pipe-and-sheet-pricing) prices one profile per run. Compare purchased pipe by metre with fabricated sheet by developed area or weight. The same route drives the plan, quantities, support weights, flow and estimate. Switch the profile to compare and use Undo to return. All rates are editable examples.

**v97 measured mixed estimate.** [Estimate](SPEC.md#exhaust-estimate) prices two measured straight sections, one purchased adapter, user-entered takeouts and optional components. A connected network with arbitrary segments remains planned. Give each segment a supply method, size, material, rate source and net cut length. Require a compatible transition where the shape changes. Count the transition once and remove its takeouts from adjoining straights. Do not charge a purchased pipe for sheet as well. Sample check with no waste or extras — 2 m of pipe at ₹900/m, 3 m of 300 mm square sheet duct at ₹800/m² with zero seam, and one ₹450 transition total ₹5,130.

### Developed parts

- Develop each planar panel in its own plane using true edge lengths. For H1 the sloping front has a developed height of `√(400² + 400²) = 565.69 mm`. Each end has a developed height of `√(400² + 300²) = 500.00 mm`. The four bare side panels total **3.3176 m²**. The separate top contributes **1.5600 m²** after the collar aperture. Both figures exclude allowances and internal parts.
- Give every blank a stable part ID, material, thickness, finish direction, bend lines, seam, flange, relief and quantity. Apply the shop's validated bend data once. For a square-to-round transition, triangulate between corresponding profiles and check true lengths and closure. Keep offset halves distinct. Separate centreline route length, straight cut length and developed sheet area.
- Produce plan, section, 3D view, fitting and support schedules, bill of materials, draft flat patterns and a calculation report from one revision. Use shared costing for purchased sheet, waste, filters, hangers, fittings, fan, labour and installation in INR with dated rates. Exclude existing equipment. Show unpriced rows. Compare the proposed cut list with a fabricator's independent takeoff before releasing shop drawings.

### From a face to a priced job · D07–D11 and D14

| Stage | Required result |
| --- | --- |
| Flat pattern | Select any face in 3D to see its outside view with true cut lengths, overall blank size, sheet side, seams, edge tabs, taper, reliefs, bend direction, radius and allowances. An inward fold points away from the viewer. Show the unfolded blank and folded preview. Separate cuts, etch marks, bends, dimensions and construction lines. Default to excluding centre guides from production. |
| Stock optimization | Compare sheet and roll layouts with gauge, finish, grain, allowed rotation, trim, kerf, spacing and reusable offcuts. Test actual cut polygons including tabs. Bounding boxes may overlap only where material and tool clearance remain disjoint. Report unplaced parts, usable remnants, scrap and sheet count. Never claim a global optimum from a bounded search. |
| Live INR estimate | Reprice on changes to geometry, stock, equipment or supplier revision. Distinguish net area, purchased sheets, mass and fitting counts. Convert a ₹/kg rate via documented thickness and density before using the area contract. Charge stock or consumed material once. Avoid adding waste twice after nesting. Include labour, installation, delivery, discounts, contingency and user-configured tax. Keep unknown prices visible. |
| Customer quotation | Generate a numbered, revisioned PDF draft and itemized CSV with quantities, options, validity, assumptions, exclusions and totals in paise. Keep internal supplier costs out of the customer copy. Show what changed since the prior quote. Preserve issued snapshots. Require a new revision after design changes. Block issue on missing prices, obstructed routes or expired rates. Never send automatically. |
| Configured drawings | Create dimensioned plans, elevations, sections, assembly and part sheets, equipment schedules, cut lists and support locations. Export PDF/SVG and layered DXF in explicit units. Provide an exchange path for AutoCAD and Revit users through validated DXF and BIM data, with separate adapter tests for native DWG or RFA support before advertising it. Preserve part IDs, connector positions, units and revision on exchange. |
| Shop handoff | Generate part labels and optional QR or barcodes using local part and revision IDs. Group released parts into work orders and track cut, formed and installed status. Gate each CNC postprocessor on independent geometry checks, machine limits, a simulated toolpath and a witnessed sample. Unsupported machines receive drawings only. |

### Design alternatives and installation checks · D12–D13

**AI-assisted optimization.** On explicit opt-in, propose changes to allowed Inputs such as duct section, collar position or route choice. Compare pressure, sheet waste, price and service access against the original. Retain locked items, show assumptions, reject stale or infeasible proposals and provide a before/after preview. Keep raw camera data and private supplier terms out of proposals. E22 remains deferred. Until that gate is met, use deterministic comparisons only. Any future application requires explicit approval and a single reversible command.

**Installation verification.** Before cutting, overlay the proposed assembly in the surveyed room at full scale. After installation, align independent reference points and remeasure accessible collar centres, end sizes, elevations, support positions and service clearances. Report design, observation, signed difference, uncertainty, tolerance source and revision per point. Mark unobserved, ambiguous or drifting measurements for manual review. Keep the as-built record separate from the design. A fit check cannot replace commissioning or fire inspection.

## 6 · Delivery and acceptance

These six baseline scenarios remain required alongside the [full roadmap](../../../ROADMAP.md#duct-planner). They describe proposed checks. No engineering acceptance state changes here.

| Scenario | Deliverable | Acceptance example |
| --- | --- | --- |
| 1 · E12 | Shared room review and measurements | Manual, snapshot and simulated capture of the same room agree in SI coordinates. Refusing permission, changing apps mid-scan or cancelling leaves no stream, worker or partial edit. Check Interior regressions. |
| 2 · E13 | One wall canopy in Duct Planner | Reproduce H1, drag a side, undo and reopen. Moving the outlet beyond the top face blocks the connection. Increasing A3 width by 100 mm with the left edge fixed makes the refitted hood 2800 mm wide. |
| 3 · E12/E13 | Full-scale preview | Pass AR1 for wall and ceiling runs. Place H1 in the same room without loading Interior. Compare two known spans and the collar position against independent tape or laser controls on supported phones. Record drift, device, repeated error and unsupported cases before making accuracy claims. |
| 4 · E13/E32 | One connected 3D path | Preserve the existing 7.402 m beam example. Add a riser and offset. Move a beam into the fitting and verify that the route, supports, quote and report become stale together. |
| 5 · E14 | Airflow and review | Reproduce the 14.25 Pa subtotal within 0.01 Pa. A missing filter curve, unmatched fan or inapplicable rule must remain unresolved. Test a complete reference system independently. |
| 6 · E13 | Fabrication review | Reconcile the H1 panel areas, seam allowances, cut lengths, parts, supports and cost with shop calculations. Check that reopening and a room revision regenerate consistent schedules. |

**Persistence.** The [study reader](../../sdk/studies.ts) upgrades v1 round runs to v2 and validates the complete field set. Version future changes before storing mixed runs, assemblies, anchors or evidence. A legacy run opens without an invented hood. Reject malformed IDs, non-finite geometry, oversized files and unsupported versions before applying changes. Honour the host's save permissions.

### Competitor benchmarks and reuse

The references below identify workflows to test. Use original interactions and licensed data. A vendor feature is not evidence of a KerfMesh implementation. The [Duct Planner roadmap](../../../ROADMAP.md#duct-planner) gives the order and acceptance criteria.

| Reference | Workflow to evaluate | KerfMesh starting point and gap |
| --- | --- | --- |
| [CoolCalc](https://www.coolcalc.com/) | Survey a space, then size residential ducts. | D01, D04. Reuse [room exchange](../../sdk/room-exchange.ts) and [Room Services](../services/SPEC.md). Add reviewed device imports and 3D routes. |
| [ETS NORD KITCHENiQ](https://www.etsnord.com/products/kitcheniq-dimensioning-program/) | Resize a canopy in 3D, relocate outlets and produce a product report. | D02. Use [profiles](../../sdk/profile.ts) and [catalogue search](../../sdk/catalog-search.ts). Add canopy constraints, configurable accessories and a schedule. |
| [FieldFab](https://www.fieldfab.net/) | Check the shape on site before cutting. | AR1, D03, D07. Extend [Studio](../../sdk/studio.ts) and shared tracking for live 3D. Add face alignment and developments to Duct Planner. |
| [Vortia 3D](https://www.vortia3d.com/en/) | Draw and balance networks in a browser and inspect airflow visually. | D04, D05. Extend [routing](../../sdk/lanes.ts) and [airflow](../../sdk/airflow.ts) beyond a level run and a quadratic example. |
| [Greenheck CAPS](https://www.greenheck.com/resources/software/caps) and [Halton eHIT](https://www.halton.com/ehit/info/) | Select equipment against performance data and exchange configured drawings. | D06, D11. Use LIB-01 and extract reusable drawing operations from [Sketch Workshop](../sketch/SPEC.md) into public APIs. Validate each export format independently. |
| [HoodMart](https://www.hoodmart.com/hood-builder.html) | Configure and quote a complete hood package. | D06, D09, D10. Reuse [INR estimates](../../sdk/estimate.ts) and [supplier rates](../../sdk/rate-sheet.ts). Keep customer quotations in the add-in. |
| [Let'sFab](https://letsfab.in/our-apps/) | Size round and rectangular ducts, develop transitions and account for bends. | D05, D07. Reuse unit-aware Inputs and drawing geometry. Add shop-specific bend rules and test true lengths. |
| [Autodesk CAMduct](https://help.autodesk.com/cloudhelp/ENU/Fabrication-UsersGuide/files/GUID-62214B3B-15BD-4884-A41F-46D3FEC0C284.htm) | Nest material, cost jobs, label parts and hand off to machines. | D08, D09, D14. Extend the [rectangular panel planner](../../sdk/panel-planner.ts) for irregular blanks. Keep [Cabinet Studio](../cabinet/SPEC.md) working on existing stock. |
| KerfMesh extensions | Review an optimization proposal and compare the installation with the model. | D12, D13. Use [proposal review](../../sdk/agent-review.ts) and extend [room accuracy checks](../../sdk/scan-accuracy.ts) to individual control points. |

## Design references

| Source | How it informs the design |
| --- | --- |
| [ASHRAE Handbook, HVAC Applications, ch. 34](https://handbook.ashrae.org/handbooks/A23/IP/A23_Ch34/a23_ch34_ip.aspx) | Appliance duty and position, overhang, island exposure, capture and replacement air. |
| [ASHRAE Fundamentals, ch. 21, SI](https://handbook.ashrae.org/handbooks/F25/SI/F25_Ch21/F25_Ch21_si.aspx) | Duct resistance and reference velocities for fittings. Use independently sourced, licensed coefficient data. |
| [BIS National Building Code of India 2016](https://www.bis.gov.in/standards/national-building-code/?lang=en) and [NFPA 96](https://www.nfpa.org/product/nfpa-96-standard/p0096code?l=221) | For Indian projects, start with NBC Part 4 and Part 8 Section 3, then verify local adoption, amendments and fire authority conditions. NFPA is a separate reference where applicable. |
| [BCcampus pattern development](https://opentextbc.ca/patterndevelopment/chapter/way-off-centre-square-to-round/) and [Autodesk bend tables](https://help.autodesk.com/cloudhelp/2024/ENU/Inventor-Help/files/GUID-27FD9757-5B40-4528-B361-D9BDFDB2EA4D.htm) | Asymmetric transition development and material-specific bend data. |
