# Motion Lab · 1.0.0

Open Apps → Motion Lab or use `?app=kerfmesh.motion`. Try four-bar loads the bundled STEP through the same reader as a local file. Use Open STEP for a trusted Part 21 assembly. The filename and model stay in this tab. The browser downloads a pinned Open CASCADE engine on first use. If WebGL 2 is unavailable the existing CPU rasterizer displays the same poses, with lower performance on large models. The study does not persist the CAD data or edit the original document.

## What to check

1. Review the inferred study and the driver and reference occurrence numbers. A pin candidate can also be a fastener. When offered a choice, select the appropriate driven and held sides. Numbering is one-based in the UI. Driver and reference parts may belong to rigid groups.
2. Drag the position control before running. Follow driver removes the driving transform from the camera view. Moving only hides all grounded parts. Fit resets the camera. The travel limit bounds the numerical study and does not imply mechanical clearance.
3. Set a positive or negative drive, gravity direction, density and viscous damping. The initial example torque and damping scale with the effective inertia at the imported pose. Select a moving occurrence for a force and set its offset in the original world orientation relative to its centre of mass. The application point rotates with the part. World force components keep their direction. Coast zeros drive and force while retaining gravity and damping.
4. Run integrates the surviving coordinate. Pause retains velocity. Scrub or reset to start at rest. Inputs use the shared typed registry scoped to the selected study. Replacing the study resets the loads and edit history.

## Scope

The [shared SDK](../../sdk/assembly-motion.ts) proposes rigid patterns, hinges, slides and a one-axis slice of a ball joint. It can close parallel four-bar loops, slider cranks with cylindrical guides, and inclined drive rings with a scissor arm, paired spherical rod ends and radial grip bearings in grouped subassemblies. When all three lower actuators are recognized, enter A, B and C changes in mm and press Set strokes. Zero restores imported lengths. The [solver](../../sdk/SPEC.md#three-actuator-swashplate--v120) holds each accepted setting through the turn. Otherwise the imported controls remain fixed. The classifier uses geometry and assembly ancestry, independent of filenames. It does not recover design intent from topology alone. The single-pair option moves just that joint and rigid grouping. Other constraints may be violated in this diagnostic mode.

Limits are 25 MiB, 256 parts, 10,000 faces and one million display triangles. More than 4,096 contact candidates stops the study. The first 64 planar loops and first 256 directed individual connections are offered. Local interpretation is deliberately bounded. Unrecognized or non-closing systems, disconnected branches, linkage singularities, gear teeth, helical pairs, contact, motion stops, flexible bodies, variable hydraulic strokes and aerodynamic loads require additional models. Example loads are for exploration only.

## Reproduction

The original [four-bar fixture](../../../public/step/four-bar.step) was generated using Open CASCADE from extruded 14 mm wide links with 6 mm bores. Pivot distances are 25, 100, 65 and 100 mm. The crank starts at 90° relative to ground. This fixture contains no customer CAD.

Run the [unit cases](../../../tests/assembly-motion.test.ts) and build the hosted app. [Browser checks](../../../tests/motion_lab.py) use KM_OCCT pointing to the pinned engine distribution, CHROMIUM and optionally KM_CLIENT pointing to the built client. Set KM_CPU to exercise the software renderer. KM_STEP enables a second local assembly. KM_CHECK_SWASH checks the specific private reference geometry. Do not include that STEP, its meshes or screenshots in distribution.
