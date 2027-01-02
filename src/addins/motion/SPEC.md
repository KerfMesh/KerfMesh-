# Motion Lab · 1.0.1

Closing the workspace stops playback, cancels pending studies and releases orbit controls before the canvas leaves the document. Switching to another app pauses playback and keeps the current study available.

Open Apps → Motion Lab or use `?app=kerfmesh.motion`. Try four-bar loads the bundled STEP through the same reader as a local file. Use Open STEP for a trusted Part 21 assembly. The filename and model stay in this tab. The browser downloads a pinned Open CASCADE engine on first use. If WebGL 2 is unavailable the existing CPU rasterizer displays the same poses, with lower performance on large models. The study does not persist the CAD data or edit the original document.

## Rotor sample

Choose **Try rotor** or open `?app=kerfmesh.motion&sample=rotor`. [Kestrel](../../../public/step/kestrel.step) is an original 64-solid teaching assembly created with Open CASCADE. It uses a hollow Y mast, a spherical guide, a 3° inclined split swashplate, folding scissor arms, four ball-ended pitch links, four grips with blade roots and three offset gimbal-mounted cylinders. The STEP loads only on request and goes through the same feature detection, mass integration and solver as local files. The sample flag only selects the file and shows the preset button.

Press **Run** and **Follow driver** to see grip pitch relative to the rotating head. The preset uses the same registered stroke fields to request +3, −2 and +2 mm. At 90° of mast angle the four local pitch changes should go from +1.3°, +6.1°, −1.3°, −6.1° to −1.7°, +4.7°, +1.8°, −4.7°. Zero returns to the original 3° tilt. Actuator and drive settings are illustrative. No measured performance, mechanical clearance throughout travel or airworthiness is implied.

To check breakaway on the sample, set **Bearing friction** to 1 N·m with the initial example drive, reset and press **Run**. The shaft stays at 0° and the study reports a stall. Return friction to zero to resume. A missing pitch link on a recognized hub blocks the sweep. A definite gap between grouped components also blocks the sweep when no alternate moving connection exists. The inferred joints and grouping still need inspection.

Run the packaged Motion Lab browser test with `KM_ROTOR=1` for the sample, stall and moving reset, along with the existing four-bar test. Run `node --import tsx tests/rotor-step.mjs "$KM_OCCT"` for the [STEP check](../../../tests/rotor-step.mjs) of the mast drive, missing links, missing blade bolts, step convergence, contact and release. The pinned OCCT files stay outside the repository.

## Contact and loads

In the rotor example, open **Dynamic contact** at the initial angle and press **Arm contact**. Run to strike the red test sphere. Set restitution to 0.35, reset, arm again and run to see rebound. An alternative target is another assembly occurrence. The stop location is a percentage of the full solved path. Contact applies to playback of one selected convex pair at fixed cylinder lengths. Clear contact before adjusting strokes.

In **Hydraulics & forces**, set the pressure limit above zero to enable the shared cutoff. An overload locks all legs. Raise the limit or change loads before trying a new command. **Blade aerodynamics** enables axial flow for recognized rotors. Radius, root fraction, chord, pitch, air density and inflow are examples. Check the [model assumptions](../../sdk/SPEC.md#contact-and-rotor-loads--v122). Run the packaged test with KM_ROTOR=1 and KM_LOADS=1 to exercise these options.

## What to check

1. Review the inferred study and the driver and reference occurrence numbers. A pin candidate can also be a fastener. When offered a choice, select the appropriate driven and held sides. Numbering is one-based in the UI. Driver and reference parts may belong to rigid groups.
2. Drag the position control before running. Follow driver removes the driving transform from the camera view. Moving only hides all grounded parts. Fit resets the camera. The travel limit bounds the numerical study and does not imply mechanical clearance.
3. Set a positive or negative drive, gravity direction, density and viscous damping. The initial example torque and damping scale with the effective inertia at the imported pose. Select a moving occurrence for a force and set its offset in the original world orientation relative to its centre of mass. The application point rotates with the part. World force components keep their direction. Coast zeros drive and force while retaining gravity and damping.
4. Run integrates the surviving coordinate. Pause retains velocity. Scrub or reset to start at rest. Inputs use the shared typed registry scoped to the selected study. Replacing the study resets the loads and edit history.

## Scope

The [shared SDK](../../sdk/assembly-motion.ts) proposes rigid patterns, hinges, slides and a one-axis slice of a ball joint. It can close parallel four-bar loops, slider cranks with cylindrical guides, and inclined drive rings with a scissor arm, paired spherical rod ends and radial grip bearings in grouped subassemblies. When all three lower actuators are recognized, enter A, B and C changes in mm and press Set strokes. Zero restores imported lengths. The [solver](../../sdk/SPEC.md#flow-limited-actuator-travel--v121) moves the cylinders together with smooth starts and stops while the shaft turns or holds its pose. Open Hydraulics & forces for the assumed flow, effective area and ideal pressure demands. Remove externally applied point forces to view leg reactions. Set the optional shaft friction and quadratic drag coefficients only when known. Otherwise the imported controls remain fixed. The classifier uses geometry and assembly ancestry, independent of filenames. It does not recover design intent from topology alone. The single-pair option moves just that joint and rigid grouping. Other constraints may be violated in this diagnostic mode.

Limits are 25 MiB, 256 parts, 10,000 faces and one million display triangles. More than 4,096 contact candidates stops the study. The first 64 planar loops and first 256 directed individual connections are offered. Local interpretation is deliberately bounded. Unrecognized or non-closing systems, disconnected branches, linkage singularities, gear teeth, helical pairs, simultaneous multi-part contact, flexible bodies, pressure-driven hydraulic dynamics and unsteady aerodynamics require additional models. Example loads are for exploration only.

## Reproduction

The original [four-bar fixture](../../../public/step/four-bar.step) was generated using Open CASCADE from extruded 14 mm wide links with 6 mm bores. Pivot distances are 25, 100, 65 and 100 mm. The crank starts at 90° relative to ground. This fixture contains no customer CAD.

Run the [unit cases](../../../tests/assembly-motion.test.ts) and build the hosted app. [Browser checks](../../../tests/motion_lab.py) use KM_OCCT pointing to the pinned engine distribution, CHROMIUM and optionally KM_CLIENT pointing to the built client. Set KM_CPU to exercise the software renderer. KM_STEP enables a second local assembly. KM_CHECK_SWASH checks the specific private reference geometry. Do not include that STEP, its meshes or screenshots in distribution.

## Design assistant · v126

The [Motion Lab vocabulary](agent.ts) loads through the platform agent loader. Open a solved study or launch the [Kestrel sample](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.motion&sample=rotor&assistant=1). The assistant uses the active study binding. Changing workspaces or replacing the binding invalidates old proposals. Design summary reads moving part count, driver, drive, gravity, density and the blade mode when available.

Try “Increase damping by 10%”, “Gravity off” or “Force Y -5 N”. Drive uses N for sliders and N·m for rotary motion. Review proposals before applying them. The local command path works without a provider. Hosted cloud translation requires a configured provider and an authorized session. Loading a file, running the simulation, arming contact and solving strokes remain explicit controls. The sample settings illustrate model behavior. Engineering validation requires measured inputs.
