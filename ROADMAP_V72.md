# KerfMesh v72 · 50 changes

The [v71 baseline](https://github.com/KerfMesh/KerfMesh-/blob/d821f8f51688f14a7f0ce0ae258972bff8870311/ROADMAP.md) had 35 unfinished entries. This list breaks the priority work into 50 smaller changes. Only the scoped manual room increment (CAP-05) closes on the original checklist. The remaining 34 include further physical testing, independent engineering validation, approved rule packs, supplier and licensing work. The 35 epic decisions stay separate.

## Interior Designer 0.18.0 · E12, E27, E28

1. Place a centred notch on the front edge.
2. Place a centred notch on the right edge.
3. Model a full-height central column as a solid obstacle.
4. Move centred cut handles with symmetric resizing, 50 mm keyboard increments and minimum side clearances.
5. Inspect door and window elevations with their sill and offset.
6. Export a wall schedule with start and end coordinates and net paint area per run.
7. Calculate perimeter, skirting excluding the door, and ceiling area for all supported shapes.
8. Compare existing and proposed occupied floor area with unoccupied space.
9. Inspect the closest obstruction for every item in one list.
10. Export a revision-labelled room snapshot with rotated furniture bounds for Duct Planner.

[Room checks](tests/room72.test.ts) compare the five plan types, independent areas, floor geometry, camera-path simulation, manual corrections, validation, quotation, undo and offline reopening. CAP-05 covers these bounded plans and openings. Arbitrary connected walls, additional levels, physical metrology and camera qualification remain outside this increment.

## Component physics · E9, E10, E11

11. Compute push force at the first sliding or tipping threshold.
12. Plot the directional response at 10° intervals against the selected push.
13. Calculate the weakest direction from the rotated support axes, including mass offsets.
14. Compare five drawer positions with the current payload.
15. Export support assumptions, contact checks, force residuals and moment residuals.

[Static support checks](tests/room72.test.ts) compare the thresholds with equilibrium equations. Friction and mass are local assumptions. These estimates exclude transient forces and material failure.

## Cabinet Studio 0.1.0 · E29, E34

16. Create a base unit, pantry or open bookcase from editable presets.
17. Generate a case from outside dimensions and board thickness.
18. Divide the case into one to four equal bays.
19. Space up to six shelves per bay and calculate clear opening height.
20. Compare inside and front elevations with a selected finish.
21. Size paired overlay doors with equal reveals.
22. Draw the 90° swing and flag insufficient forward space.
23. Schedule nominal hinge centres, handles and shelf pins.
24. Calculate exposed edge tape from individual panel edges.
25. Calculate board mass from net panel area, thickness and density.
26. Lay out panels across stock sheets with trim, grain direction and kerf.
27. Identify oversize panels and withhold incomplete estimates.
28. Price sheets, hardware, tape and labour at editable local rates.
29. Calculate simply supported shelf bending with editable centre load and material properties.
30. Export an exterior preset for the Interior Designer library.

[Cabinet rules](src/addins/cabinet/SPEC.md) and [checks](tests/studies72.test.ts) document what transfers, the board assumptions and fabrication limits.

## Duct Planner 0.1.0 · E8, E13, E14, E32

31. Import an Interior snapshot and retain its source revision.
32. Lock linked room dimensions until detachment, with undo.
33. Set inlet and outlet on a 50 mm plan grid or by coordinate.
34. Configure an overhead beam and its drop.
35. Account for duct radius, clearance, room boundaries and object height.
36. Find direct routes and horizontal detours around an obstruction.
37. Identify blocking obstacles and suppress the cost of obstructed routes.
38. Generate the straight section schedule and elbow count.
39. Position support centres by maximum spacing and calculate ceiling drops.
40. Develop straight blank widths with seam allowance and estimate steel mass.
41. Price the metal, elbows and supports.
42. Calculate air speed and straight-run pressure loss at demand.
43. Add elbow and terminal losses from entered coefficients.
44. Find the operating point of an illustrative quadratic fan curve and flag missing data or inadequate flow.
45. Suggest and apply a diameter from the example series, then recalculate route clearance.

[Duct assumptions](src/addins/duct/SPEC.md) and [checks](tests/studies72.test.ts) cover a single horizontal run. Independent rule packs and fabricator comparison remain open.

## Shared add-in platform · E1, E2, E15, E16, E17, E23

46. Generate grouped, unit-aware parameter panels from public descriptors with origin navigation.
47. Apply study presets and validated multi-field edits through one reversible transaction.
48. Open versioned .kmcab and .kmduct projects with scoped recovery and rejection of invalid or foreign files.
49. Export consistent CSV schedules and JSON reports with model, revision, inputs and assumptions.
50. Isolate add-in controls and canvases from legacy Viewer positioning and colour styles.

The [study adapter](src/sdk/studies.ts) uses the shared document and input services. The distribution check requires both optional chunks. [Project tests](tests/studies72.test.ts) exercise stale writes, invalid integers, save/reopen, provider compatibility and disposal.
