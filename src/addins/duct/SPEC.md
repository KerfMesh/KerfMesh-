# Duct Planner 0.3.0

**Planned extension** · [Hood and canopy design](HOOD_CANOPY.md) covers [live 3D pipe placement on walls and ceilings](HOOD_CANOPY.md#live-3d-camera-placement), canopy sizing, offset fittings, network calculations, costing and shop drawings. See the [delivery roadmap](../../../ROADMAP.md#duct-planner). The following sections describe the current preview.

Open **Apps → Duct Planner**. The sample places a 250 mm duct at 2.45 m in a 6 × 4 × 3 m room. The 400 × 2000 mm beam drops 650 mm. The direct run intersects it. Two 90° bends give a 7.402 m centreline with a 75 mm clearance band and a further millimetre of separation. Lower the run or move an endpoint to compare alternatives.

Import a local .kmspace file to use room dimensions, cut geometry and conservative furniture bounds. Endpoints and diameter start at example values. The sample beam is disabled. Detach removes snapshot constraints and obstacles but retains dimensions. Import is undoable and independent of later room edits. Save the result as .kmduct and reopen it from Apps. The v1 project limit is 64 KB.

The solver considers level paths with up to two elbows. It checks bounding volumes along the centreline. A blocked result only establishes that no candidate cleared. Flexible ducts, branches, penetrations, detailed fitting geometry, supports carrying actual loads and jurisdiction-specific approvals remain open. Sheet mass uses an example density of 7850 kg/m³ and a longitudinal seam. Blank lengths are centreline allowances. Check actual bend takeouts and connections separately.

Loss uses constant Darcy friction and local K coefficients. The illustrative fan curve uses shutoff pressure times one minus the squared ratio of flow to free flow. Diameter candidates depend only on a speed target. This model excludes leakage, transitions, elevation changes and networks. Estimates carry no regulatory or fabrication approval.

[Tests](../../../tests/studies72.test.ts) cover room transfer, beam routes, blockages, pressure terms and a reference fan intersection.

## Ceiling support review

Each section starts with the number of supports required by Max spacing, centred in equal tributary lengths. The vertical lines from the top of the duct to the ceiling are checked against bounding boxes expanded by Clearance. Where needed the planner tries one through eight additional positions per section, redistributing all positions evenly on every trial. The first clear candidate updates the quote. A failure preserves the original conflicts for review and blocks the estimate and schedule download.

Choose Lower run in a fresh project. Three drops would put one inside the beam. Expect four drops, each carrying the estimated straight sheet weight of 1.25 m of duct. Set the beam width to 6 m and expect the ceiling check to fail despite a clear duct path. Export support schedule records section and drop index, room coordinates, drop distance, tributary length and nominal straight steel weight in newtons. Fittings, insulation, brackets, anchor geometry, ceiling capacity, load combinations and approved spacing rules require separate review.

## Local exhaust references and fittings

**Elbow schedule** identifies the adjoining straights, centre, bore, angle, coefficient and pressure loss for each turn. Change the route and compare the new fitting losses with the pressure balance. Save and reopen to regenerate the schedule. Both the fitting list and the following versioned comparison tables are included in the JSON report.

- [England Approved Document F, volume 1, 2021, Table 1.1](https://assets.publishing.service.gov.uk/media/61deba42d3bf7f054fcc243d/ADF1.pdf#page=16) covers five intermittent extract cases in L/s.
- [2021 IRC Table M1505.4.4](https://codes.iccsafe.org/content/IRC2021V3.0/chapter-15-exhaust-systems) covers four intermittent or continuous cases in cfm. Bath and toilet rows require separate fan listing evidence.

[Tests](../../../tests/engineering84.test.ts) check the published values, conversions, threshold equality, margins, unsupported routes, missing fan data and the separate listing requirement. Compare the applicable row with both demand and operating flow. A missing fan point or unresolved support prevents a positive comparison. These editions are explicit references only. They do not establish local adoption, measured performance, current law, Indian requirements or installation approval.
