# Local CAD tools v1

Run from the repository root on Linux with Python 3.12, CadQuery 2.7.0 and cadquery-ocp 7.8.1.1.post1. Use an isolated local environment with these tools already installed. See [the adapter decision](DECISION.md). No native libraries ship with the website. Use only trusted CAD files in a disposable working environment. The worker process limits CPU time, output file size and elapsed time. It is not a sandbox. A native reader can consume considerable memory before topology checks run.

## Author and inspect

```sh
python tools/cad/km.py author tools/cad/bracket.json first
python tools/cad/km.py inspect first/model.step imported
python tools/cad/km.py author tools/cad/bracket.json revised --previous first/report.json
```

For an editable outline, choose **CAD recipe** in Sketch Workshop and use Profile.json in place of bracket.json. Retain the sketch separately for constraints and undo history. Each run requires a new output directory. A failed job discards staged files. Interrupting the process stops the job. Keep the original document for all subsequent measurements.

- **author** writes history.json, model.step, report.json and display.glb. The original history is authoritative for regeneration. Native STEP round trips do not retain a proprietary feature tree.
- **inspect** accepts STEP, STP, IGES, IGS and native BREP. BREP uses a millimetre convention. The XDE document reader resolves occurrence paths, definitions, placements and available surface and general colours. Unlabelled leaves get fallback names. Native IGES can contain independent trimmed sheets with no solids. Mass requires closed solids. There is no automatic sewing, missing material inference or PMI translation.
- Open display.glb in Viewer for a metre-scale mesh preview. The report retains occurrences, full-precision measurements, analytic surface data and the 3 × 4 local-to-world transform. The first three columns rotate. The fourth translates in metres. Face geometry is local. Solid centres, witnesses and delta components are in world coordinates. Colour arrays are linear RGBA. The GLB flattens placements and breaks multi-colour parts into material groups. Its triangles are approximate.
- Limits include 25 MiB source files, 500 occurrences, 10,000 faces per leaf, 25,000 faces per document, 100,000 display triangles per leaf, 500 display primitives, a 16 MiB report, 90 CPU seconds and 120 elapsed seconds. No remote processing or upload.

## Feature history

Use version 1 and units mm. Set result to an existing feature ID. Supply up to 64 features in dependency order. IDs start with a letter and accept letters, digits, underscores and hyphens. Optional offset is a translation vector applied after the operation.

| Operation | Parameters |
| --- | --- |
| box, sphere, cylinder | Centred box x, y, z or sphere radius. Cylinder radius and height from Z = 0. |
| extrude, revolve | Closed polygon profile as coordinate pairs in XY, YZ or ZX. Set height or degrees about the second local axis. |
| union, cut, intersect | Earlier base and tool IDs. Empty or invalid output fails. |
| fillet, chamfer | Base, positive size, and select such as `>Z` for face edges or `\|Z` for parallel edges. |
| shell | Base, extreme face select such as `>Z`, and positive inward wall size. |
| pattern | Base, count 2–32 and a step vector. Touching or intersecting copies are refused. |

Report topology v1 labels uniquely identifiable result faces by feature, surface, orientation and boundary signature. Store the key with the document and supply the previous report when regenerating. Read retained to find current zero-based indices. An unambiguous box side survives a resize. A changed operation, edited compound history, split or missing face requires reselection. Repeated roles appear in ambiguous with no transferable key. Do not promote a raw face index into a permanent reference. Imported STEP hints use the separate SDK path, placement and boundary checks.

## Native measurements

Run inspect or author with `--queries path.json`. For [the two-cylinder request](queries.json) use base.step from the validation run. A request accepts up to 128 queries. Use the current report's occurrence id, kind (face, edge, vertex, solid) and zero-based index, or a pointM in world metres. Distance uses OCCT extrema over bounded geometry, including trims. The first witness pair, signed component projections, solution count and range are returned. The range combines the supplied inputErrorM with subshape tolerances. This is an allowance, without metrology certification. An angle projects a and b onto the plane normal to axis and uses the right-hand sign in radians. Degenerate projections fail.

A material card supplies name, revision, source, densityKgM3 and densityErrorKgM3 for all solids. Contributions and aggregate mass use actual solid volumes. The density range excludes geometry errors. Overlapping bodies are summed independently. A sheet-only leaf blocks mass. Use separate requests for different material assumptions.

## Repeat the reference checks

Use a fresh directory. The system Python below uses the FreeCAD 1.0.0 installation at /usr/lib/freecad-python3/lib. The second Python runs CadQuery. These are distinct applications built on the same kernel family. The repeated-name case deliberately edits a product label. The inch fixture supplies inch coordinates to the pinned writer that assigns the unit label.

```sh
export OPENBLAS_NUM_THREADS=1
refs=$(mktemp -d)
/usr/bin/python3 tools/cad/fixtures.py "$refs" fc
python tools/cad/fixtures.py "$refs"
python tools/cad/validate.py "$refs"
node --import tsx scripts/cad86.mjs "$refs"
python tools/cad/km.py inspect "$refs/base.step" "$refs/results" --queries tools/cad/queries.json
python tools/cad/km.py inspect "$refs/link60.step" "$refs/timed"
node scripts/cad-bench/build.mjs "$refs/link60.glb" "$refs/bench"
```

Serve the generated bench directory locally and open bench.html in the foreground. Only the supplied GLB is loaded. [Measured results](VALIDATION.md) include timing definitions. Generated geometry and QA pages are excluded from the shipped site.

## Section curves

Add up to four entries to the sections array in [queries.json](queries.json). Each specifies a world originM triplet in metres and a nonzero normal. The native worker retains the intersection edges in one millimetre-based BREP per intersected occurrence and writes world edge summaries in metres. It reports misses, sheet curves and failed parts separately. Check complete and the individual states before using a result. A set of edges does not imply a closed or manufacturable profile. Limits are 2,000 edges per occurrence and 5,000 per plane. Browser fills remain mesh approximations.

After generating the reference directory above, run `python tools/cad/test_sections.py "$refs"`. It reads the curve exports back and compares a 0.5 mm tube wall, two transformed centres and an IGES sheet with their references. See [v87 results](../../VALIDATION_V87.md).
