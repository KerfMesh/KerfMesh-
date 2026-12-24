# Local assembly exchange check · S26.1

This repository-owned [native fixture](fixture.kmassembly) contains three occurrences and references two [external catalog definitions](../../src/addins/assembly/parts) by name and revision. It uses no customer model. Open it in Assembly Lab or run the following from the repository root.

```sh
node --import tsx scripts/compare-step.mjs
```

The [fixture writer and reader](../../scripts/fixture-step.py) resolves only the trusted fixture and generates a temporary STEP assembly using CadQuery 2.7.0. The Open CASCADE XDE reader in cadquery-ocp 7.8.1.1.post1 reopens the file, extracts declared units and traverses the actual occurrence labels. It composes the parent and child transforms, checks valid solids and measures local extents and volumes. The [comparison](../../scripts/compare-step.mjs) checks fresh results against the [recorded observation](step-observed.json) and the separate KerfMesh implementation. Ordinary Node tests use the observation without requiring Python.

| Native attachment path | STEP occurrence path | World centre in mm | Rotation around Z | Volume in mm³ |
| --- | --- | --- | --- | --- |
| fixture/rail | fixture/rail | 300, 0, 10 | 0° | 1,200,000 |
| fixture/rail/left | fixture/4/left | 160, 0, 50 | 0° | 360,000 |
| fixture/rail/right | fixture/4/right | 440, 0, 50 | 90° | 360,000 |

The model uses SI poses, the STEP file declares millimetres. The export groups the moving pieces under a separate slides assembly. Its occurrence returned as 4. Both paths appear missing in a direct path comparison. Two explicit aliases identify the expected reparenting. The reversed comparison leaves zero unmatched occurrences. Both jaws refer to a single STEP definition named left. Reject repeated paths, unrecognized units or changes of at least 0.000001 mm in position or size, 0.000000001 in rotation coefficients or 0.0001 mm³ in volume. The partial source directory deliberately omits the jaw definition and reports standard@1. Never substitute a similar part.

Geometry survived this check. The neutral snapshot does not retain the sliding constraints, parameter history, editable family links, supplier revisions or service route. Retain the native study for edits. The SDK leaves proprietary translation disabled by default. A host must provide a licensed adapter and a one-use approval for the same file object, translator and STEP purpose. No upload service is installed. If a reference is missing, restore it in the originating application and request a self-contained STEP export.
