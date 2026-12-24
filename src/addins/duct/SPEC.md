# Duct Planner 0.4.0

**Planned extension** · [Hood and canopy design](HOOD_CANOPY.md) covers [live 3D pipe placement on walls and ceilings](HOOD_CANOPY.md#live-3d-camera-placement), canopy sizing, offset fittings, network calculations, costing and shop drawings. See the [delivery roadmap](../../../ROADMAP.md#duct-planner). The following sections describe the current preview.

Open **Apps → Duct Planner**. The sample places a 250 mm duct at 2.45 m in a 6 × 4 × 3 m room. The 400 × 2000 mm beam drops 650 mm. The direct run intersects it. Two 90° bends give a 7.402 m centreline with a 75 mm clearance band and a further millimetre of separation. Lower the run or move an endpoint to compare alternatives.

Import a local .kmspace file to use room dimensions, cut geometry and conservative furniture bounds. Import sets example endpoints and preserves the selected section. Check its clearance before import. The sample beam is disabled. Detach removes snapshot constraints and obstacles but retains dimensions. Import is undoable and independent of later room edits. Save the result as .kmduct and reopen it from Apps. The v2 project limit remains 64 KB. Existing v1 files open as round sheet with their previous diameter, thickness and rates.

The solver considers level paths with up to two elbows. It checks bounding volumes along the centreline. A blocked result only establishes that no candidate cleared. Flexible ducts, branches, penetrations, detailed fitting geometry, supports carrying actual loads and jurisdiction-specific approvals remain open. Sheet mass uses an example density of 7850 kg/m³ and a longitudinal seam. Blank lengths are centreline allowances. Check actual bend takeouts and connections separately.

Loss uses constant Darcy friction and local K coefficients. The illustrative fan curve uses shutoff pressure times one minus the squared ratio of flow to free flow. Diameter candidates depend only on a speed target. This model excludes leakage, transitions, elevation changes and networks. Estimates carry no regulatory or fabrication approval.

[Tests](../../../tests/studies72.test.ts) cover room transfer, beam routes, blockages, pressure terms and a reference fan intersection.

## Pipe and sheet pricing

Choose **Straight run** for a 5 m example in the initial room. Adjust inlet and outlet coordinates in **Route**, or tap the plan in Set inlet and Set outlet modes. Length follows the routed centreline, including detours. Each study has one profile and material.

| Section | Quantity | Price input |
| --- | --- | --- |
| Round pipe | Purchased length in metres. Enter the supplier mass per metre separately for support weight. | ₹/m |
| Round sheet | Circumference plus total seam, multiplied by length | ₹/m² or ₹/kg |
| Square sheet | Four times the side plus total seam, multiplied by length | ₹/m² or ₹/kg |
| Rectangular sheet | Twice the sum of width and height plus total seam, multiplied by length | ₹/m² or ₹/kg |

Use **Section** to set size, material label and thickness or pipe mass. **Rates** controls density and pricing. Changing a label leaves the physical properties and rates unchanged. Verify them against the supplier. For sheet mass use net m² × thickness in metres × density in kg/m³. The shared estimator converts ₹/kg into a rate per m² rounded to paise. Extra stock increases only the material purchase. Elbows and supports are priced individually. Optional installation uses the centreline length before waste. **Export estimate CSV** gives the cost breakdown. **Export CSV** gives quantities by segment. A blocked route or support withholds the estimate.

The [regression cases](../../../tests/duct93.test.ts) use example rates only. With 300 × 200 mm sheet duct, 25 mm combined seam and no waste, 5 m consumes 5.125 m². At ₹800/m² plus three ₹300 supports the estimate is ₹5,000. A square 300 mm section needs 6.125 m². At ₹900/m, 5 m of purchased pipe plus the same supports costs ₹5,400. Taxes, machine-specific allowances and exact fabrication lengths are outside this estimate.

Plan width and vertical clearance follow separate dimensions. Rectangular flow uses nominal width × height and hydraulic diameter 2wh/(w+h). Verify clear sizes, insulation, fitting coefficients and actual fan data independently. Nominal wall thickness is used in the mass estimate only.

## Ceiling support review

Each section starts with the number of supports required by Max spacing, centred in equal tributary lengths. The vertical lines from the top of the duct to the ceiling are checked against bounding boxes expanded by Clearance. Where needed the planner tries one through eight additional positions per section, redistributing all positions evenly on every trial. The first clear candidate updates the quote. A failure preserves the original conflicts for review and blocks the estimate and schedule download.

Choose Lower run in a fresh project. Three drops would put one inside the beam. Expect four drops, each carrying the estimated straight sheet weight of 1.25 m of duct. Set the beam width to 6 m and expect the ceiling check to fail despite a clear duct path. Export support schedule records section and drop index, room coordinates, drop distance, tributary length and nominal straight steel weight in newtons. Fittings, insulation, brackets, anchor geometry, ceiling capacity, load combinations and approved spacing rules require separate review.

## Local exhaust references and fittings

**Elbow schedule** identifies the adjoining straights, centre, bore, angle, coefficient and pressure loss for each turn. Change the route and compare the new fitting losses with the pressure balance. Save and reopen to regenerate the schedule. Both the fitting list and the following versioned comparison tables are included in the JSON report.

- [England Approved Document F, volume 1, 2021, Table 1.1](https://assets.publishing.service.gov.uk/media/61deba42d3bf7f054fcc243d/ADF1.pdf#page=16) covers five intermittent extract cases in L/s.
- [2021 IRC Table M1505.4.4](https://codes.iccsafe.org/content/IRC2021V3.0/chapter-15-exhaust-systems) covers four intermittent or continuous cases in cfm. Bath and toilet rows require separate fan listing evidence.

[Tests](../../../tests/engineering84.test.ts) check the published values, conversions, threshold equality, margins, unsupported routes, missing fan data and the separate listing requirement. Compare the applicable row with both demand and operating flow. A missing fan point or unresolved support prevents a positive comparison. These editions are explicit references only. They do not establish local adoption, measured performance, current law, Indian requirements or installation approval.
