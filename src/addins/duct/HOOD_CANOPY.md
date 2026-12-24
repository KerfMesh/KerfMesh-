# Duct Planner · Hood and canopy design

**Design draft 0.1 · 24 December 2026** · [Current capabilities](SPEC.md) · [Engineering acceptance](../../../EPICS.md) · DUCT-01 · E12–E14 · E32

A designer should be able to survey a kitchen once, place a canopy over the cooking line, route its exhaust around a beam and see how a change affects fit, airflow and cost. The same design should work from manual measurements on a desktop or from a reviewed room scan on a phone.

**Extend `kerfmesh.duct`. Keep one KerfMesh capture workflow.** Interior Designer and Duct Planner should use the same measurement, scan review and AR placement tools. Each add-in owns its own equipment and design decisions. No second scanner, room model, routing engine or app registration.

The first design case is a commercial kitchen wall canopy with one top outlet. Island canopies follow once the exposed sides and replacement air can be reviewed. General duct routing stays available without a hood. Industrial extraction needs its own assessment of the process, contaminants and worker exposure. Kitchen sizing rules do not transfer to those cases.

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

The [Duct manifest](manifest.ts) currently declares 2D, Inputs and local files. Its [model](model.ts) previews a single level round run, up to two bends, ceiling supports, losses and a sample fan curve. Direct AR, roof risers, hood design and developed patterns below are proposed work. Interior's [tracked and depth previews](../interior/SPEC.md) still need physical validation.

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

## 3 · Constructing the hood

![H1 in plan and centre section with a 2700 × 1200 mm canopy, three appliances and one top outlet](canopy-study.svg)

**H1 is a synthetic geometry test.** Its dimensions and the flow example below are arbitrary inputs for verification. They carry no installation recommendation.

1. Project the selected work surfaces onto the floor in the cooking line's local axes. Use their union for coverage and its bounding rectangle for the starting rim. Add the four independent projections. For three adjacent 800 × 900 mm appliances, the line is 2400 × 900 mm. Adding 150 mm at each end, 300 mm in front and zero behind gives **2700 × 1200 mm**.
2. Set the rim at 2100 mm above the floor. Above a 900 mm surface the vertical gap is **1200 mm**. Check each surface separately if heights differ. For an island expose all four sides and remove the wall constraint.
3. Place a 2100 × 800 mm top at 2500 mm, centred along the length and flush to the back. Join corresponding corners to form the rear, front and two end panels. Equal profiles give a box canopy. Reject inverted faces and self-intersection.
4. Project a 400 × 300 mm rectangular collar opening onto the top. Its centre is 1350 mm from the left rim edge and 450 mm from the back. Store the outlet centre, normal, clear section and connection plane separately from the cutout. Check flange margins, seams and filter interference before subtracting the opening.
5. Add plenum, removable filter bank, collection channel, mounting points and service zones as configurable parts. Preserve manufacturer constraints for a listed assembly. Flag a custom modification for renewed review. Keep exact geometry and display meshes separate.

When an appliance moves, show the resulting coverage first. Refit an unlocked hood on confirmation. A locked hood retains its position and shows any uncovered edges. Moving the outlet invalidates the connected route and dependent schedules.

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

## 5 · Fabrication and cost

- Develop each planar panel in its own plane using true edge lengths. For H1 the sloping front has a developed height of `√(400² + 400²) = 565.69 mm`. Each end has a developed height of `√(400² + 300²) = 500.00 mm`. The four bare side panels total **3.3176 m²**. The separate top contributes **1.5600 m²** after the collar aperture. Both figures exclude allowances and internal parts.
- Give every blank a stable part ID, material, thickness, finish direction, bend lines, seam, flange, relief and quantity. Apply the shop's validated bend data once. For a square-to-round transition, triangulate between corresponding profiles and check true lengths and closure. Keep offset halves distinct. Separate centreline route length, straight cut length and developed sheet area.
- Produce plan, section, 3D view, fitting and support schedules, bill of materials, draft flat patterns and a calculation report from one revision. Use shared costing for purchased sheet, waste, filters, hangers, fittings, fan, labour and installation in INR with dated rates. Exclude existing equipment. Show unpriced rows. Compare the proposed cut list with a fabricator's independent takeoff before releasing shop drawings.

## 6 · Delivery and acceptance

These are proposed increments under the existing epics. Current priorities and acceptance states stay unchanged.

| Order | Deliverable | Acceptance example |
| --- | --- | --- |
| 1 · E12 | Shared room review and measurements | Manual, snapshot and simulated capture of the same room agree in SI coordinates. Refusing permission, changing apps mid-scan or cancelling leaves no stream, worker or partial edit. Check Interior regressions. |
| 2 · E13 | One wall canopy in Duct Planner | Reproduce H1, drag a side, undo and reopen. Moving the outlet beyond the top face blocks the connection. Increasing A3 width by 100 mm with the left edge fixed makes the refitted hood 2800 mm wide. |
| 3 · E12/E13 | Full-scale preview | Place H1 in the same room without loading Interior. Compare two known spans and the collar position against independent tape or laser controls on supported phones. Record drift, device, repeated error and unsupported cases before making accuracy claims. |
| 4 · E13/E32 | One connected 3D path | Preserve the existing 7.402 m beam example. Add a riser and offset. Move a beam into the fitting and verify that the route, supports, quote and report become stale together. |
| 5 · E14 | Airflow and review | Reproduce the 14.25 Pa subtotal within 0.01 Pa. A missing filter curve, unmatched fan or inapplicable rule must remain unresolved. Test a complete reference system independently. |
| 6 · E13 | Fabrication review | Reconcile the H1 panel areas, seam allowances, cut lengths, parts, supports and cost with shop calculations. Check that reopening and a room revision regenerate consistent schedules. |

**Persistence.** Keep existing `.kmduct` v1 studies readable. The [study reader](../../sdk/studies.ts) validates a fixed field set. Introduce a versioned migration before storing assemblies, anchors or evidence. A legacy run opens without an invented hood. Reject malformed IDs, non-finite geometry, oversized files and unsupported versions before applying changes. Honour the host's save permissions.

## Design references

| Source | How it informs the design |
| --- | --- |
| [ASHRAE Handbook, HVAC Applications, ch. 34](https://handbook.ashrae.org/handbooks/A23/IP/A23_Ch34/a23_ch34_ip.aspx) | Appliance duty and position, overhang, island exposure, capture and replacement air. |
| [ASHRAE Fundamentals, ch. 21, SI](https://handbook.ashrae.org/handbooks/F25/SI/F25_Ch21/F25_Ch21_si.aspx) | Duct resistance and reference velocities for fittings. Use independently sourced, licensed coefficient data. |
| [BIS National Building Code of India 2016](https://www.bis.gov.in/standards/national-building-code/?lang=en) and [NFPA 96](https://www.nfpa.org/product/nfpa-96-standard/p0096code?l=221) | For Indian projects, start with NBC Part 4 and Part 8 Section 3, then verify local adoption, amendments and fire authority conditions. NFPA is a separate reference where applicable. |
| [Greenheck CAPS](https://www.greenheck.com/resources/software/caps) and [Halton eHIT](https://www.halton.com/ehit/info/) | Product selection, dimensioning and configuration-linked drawings. Use original KerfMesh interactions and authorized data. |
| [BCcampus pattern development](https://opentextbc.ca/patterndevelopment/chapter/way-off-centre-square-to-round/) and [Autodesk bend tables](https://help.autodesk.com/cloudhelp/2024/ENU/Inventor-Help/files/GUID-27FD9757-5B40-4528-B361-D9BDFDB2EA4D.htm) | Asymmetric transition development and material-specific bend data. |
