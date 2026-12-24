# Duct Planner 0.1.0

Open **Apps → Duct Planner**. The sample places a 250 mm duct at 2.45 m in a 6 × 4 × 3 m room. The 400 × 2000 mm beam drops 650 mm. The direct run intersects it. Two 90° bends give a 7.402 m centreline with a 75 mm clearance band and a further millimetre of separation. Lower the run or move an endpoint to compare alternatives.

Import a local .kmspace file to use room dimensions, cut geometry and conservative furniture bounds. Endpoints and diameter start at example values. The sample beam is disabled. Detach removes snapshot constraints and obstacles but retains dimensions. Import is undoable and independent of later room edits. Save the result as .kmduct and reopen it from Apps. The v1 project limit is 64 KB.

The solver considers level paths with up to two elbows. It checks bounding volumes along the centreline. A blocked result only establishes that no candidate cleared. Flexible ducts, branches, penetrations, detailed fitting geometry, supports carrying actual loads and approved rule packs remain open. Sheet mass uses an example density of 7850 kg/m³ and a longitudinal seam. Blank lengths are centreline allowances. Check actual bend takeouts and connections separately.

Loss uses constant Darcy friction and local K coefficients. The illustrative fan curve uses shutoff pressure times one minus the squared ratio of flow to free flow. Diameter candidates depend only on a speed target. This model excludes leakage, transitions, elevation changes and networks. Estimates carry no regulatory or fabrication approval.

[Tests](../../../tests/studies72.test.ts) cover room transfer, beam routes, blockages, pressure terms and a reference fan intersection.
