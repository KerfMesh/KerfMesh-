# CAD validation · 24 December 2026

Run the [fixture commands](README.md) from v86. The fixtures are original machined test geometries. No customer assembly or external proprietary data was used.

## Geometry and references

- FreeCAD and CadQuery STEP cylinders agreed on radius 10 mm and height 30 mm by volume and topology. XDE reported the expected positions, including the 90° turn. The CAD reference captured on Fixture / Pin resolved on both exporters, the rotated copy and the 60° seam change. Two identical paths failed capture and repair. Replacing a full cylinder by a half-cylinder invalidated the face count. The browser SDK was tested against XDE output. No new browser WASM build was used.
- Inch STEP and millimetre IGES each returned the 100 × 30 × 10 mm bounding dimensions within 0.001 mm. IGES contained six faces and no solids. Mass was refused. STEP red and blue instances kept distinct names and colours when loaded through the SDK GLB importer.
- Native distances were 40 mm for cylinder separation, 60 mm for a circular edge to the second seam vertex, 5 mm for the torus witness, and 10 / √1.25 mm for the cone. The oriented projection returned −π/2. Two solids in one BREP leaf yielded 0.480 kg, a 0.474–0.486 kg density interval and centre X of 65 mm. Negative tests include absent provenance, degenerate operations and intersecting pattern instances.
- Regeneration retained all six box sides on a width edit and invalidated all six on replacement by a sphere. The drilled bracket exercised an extrusion, four rounded edges, three cylindrical cutters, subtraction and chamfer. Union, intersection, shell and revolution volumes matched analytic cases. A Sketch Workshop YZ export produced two 0.001344 m³ bodies spaced 350 mm apart.

## Rotation against solid references

The clearance SDK traversed the interval between 0 and π/2 in both directions with only two endpoint samples. The arm is 110 × 16 × 10 mm with 3 mm corner radii, a pivot bore and three bolt holes. FreeCAD generated the 48 × 68 mm stop placement with a 6 mm radius. CadQuery generated the 60 × 60 mm placement with an 8 mm radius. The native distance search bisected each crossing 24 times. Its angle was within 0.000001 rad of the stop azimuth plus or minus asin((8 + radius) / radial distance). A test cube in the bore stayed separate. The same cube shifted 15 mm along the arm was contained.

| STEP source | Native forward / reverse rad | Worst absolute error at 560 triangles | 1,308 | 4,056 |
| --- | --- | ---: | ---: | ---: |
| CadQuery | 0.595700710 / 0.975095617 | 0.000663416 | 0.000151412 | 0.000000315 |
| FreeCAD | 0.787130756 / 1.125135996 | 0.000570228 | 0.000078270 | 0.000000349 |

All twelve sweeps returned contact within the trial limits. Refinement need not improve each direction monotonically. Closed, connected, non-self-intersecting meshes are assumed for containment. This validates the controlled machining examples only. It cannot certify an arbitrary production machine.

## Performance measurements and remaining work

A fresh Linux Python worker imported the 58,290 byte link60.step in 3.304 s including interpreter library startup and reached display export in 3.447 s. Peak resident size at that point was 361,748 KiB including the kernel. The browser test used the exported GLB and SDK software renderer in managed Chromium. Timings exclude file retrieval. Load includes worker start, GLB import, replication and transfer. First includes setup and the first draw. The last two columns are median and 95th percentile CPU render times for 36 rotated frames, excluding animation scheduling.

| Requested canvas | Triangles | Load ms | First ms | Median ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 390 × 844 | 1,924 | 168.6 | 306.4 | 3.0 | 19.6 |
| 390 × 844 | 28,860 | 244.6 | 306.1 | 43.0 | 188.7 |
| 1440 × 1060 | 28,860 | 507.4 | 782.9 | 35.4 | 728.4 |

Fifteen copies occupied 1,038,960 bytes of positions. The benchmark's 1 MiB position ceiling rejected the sixteenth. Image and depth arrays used 2,633,280 and 11,998,216 bytes respectively for the two sizes. These are specific buffers, excluding other JS and browser allocations. The small canvas does not establish phone limits. Slow frames on this shared machine warrant further profiling. The broader performance entry remains open pending physical mobile measurements.
