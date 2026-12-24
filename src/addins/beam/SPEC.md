# Beam Lab 0.4.0

Use Apps → Beam Lab, or open a local `.kmbeam` study. An edit to span and load location can be made together through Inputs. All coordinates measure from the left support. Both pressures use the corresponding nominal contact area. Load positions are inactive when their force is zero. Save retains input units, original source text and revision. JSON includes the input document, SI model, response and comparison diagnostics. CSV contains stations including both sides of shear discontinuities.

## Scope

One prismatic rectangle, simply supported at its ends, vertical nonnegative forces, uniform gravity and optional full-length load. Simply supported linear Euler–Bernoulli bending requires a sufficiently slender member and small deflections. The span to depth and deflection prompts are heuristic review reminders. They provide no acceptance threshold. There is no torsion, lateral stability, connection or material strength model. Material source text is a local declaration and carries no verification. The deployed example uses assumed values. Never infer a rating or manufacturing approval.

The shared SDK computes force and moment balance, exact superposed vertical displacements and slopes, shear jumps and moment extrema, then bisects the slope for peak sag. Normal and transverse stresses use Mc/I and 1.5V/A. The table includes supports, force locations, extrema and regular stations. A separate curvature integration at 64 and 128 intervals estimates numerical disagreement. Diagrams rescale vertically. Loads and arrows are schematic. The separate first-frequency estimate in Cabinet Studio and Interior excludes attached masses.

## Reference cases

The [Itasca 9.2 verification problem](https://docs.itascacg.com/itasca920/common/sel/test3d/Beam/ConcentratedLoadsBeam/ConcentratedLoadsBeam.html) supplies an independent published FLAC3D result. No third-party solver code, example files or graphics ship here. With two 10 kN forces at 3 m and 6 m, the 9 m span gives 10 kN per end, a 30 kN·m plateau and a 15.5312 mm published centre displacement. The reference lists I as 8.33 × 10⁻⁵ m⁴. Using this rounded inertia, the independent midpoint integration must reproduce the published displacement within 0.0005%. Using a 1 m by 0.1 m rectangle and 200 GPa modulus without rounding I gives 15.525 mm. Relative deviation must stay below 0.05%. In the Third points preset self-weight is excluded and density and contact areas are illustrative. The reference covers linear displacement and internal forces only.

[Focused tests](../../../tests/member73.test.ts) include PL³/(48EI) and 5wL⁴/(384EI), a concentrated midspan demand of 1.8 MPa, asymmetric reactions, coincident and endpoint forces, zero loading, mixed units, mirrored off-grid positions and an actual Cabinet Studio model. More restraints, independent test data for material properties and physical support tests remain open.

## Mode shapes and worker checks

Select Mode 1, 2 or 3 to see normalized vertical displacements at 97 equally spaced stations. Dots mark the supports and interior nodes. For mode n, the pinned uniform beam has shape sin(nπx/L) and frequency (nπ/L)² √(EI/ρA) / (2π). Compare the analytical value with the corresponding discrete second-difference eigenvalues at 24, 48 and 96 intervals. Report JSON includes all shapes and frequencies. Static payloads add no inertia here. The model omits damping, boundary compliance and forced response.

Run convergence check launches a separate cancellable static integration. Six grids from 64 through 2048 intervals show the greatest displacement change at common stations and the absolute difference between each sampled peak and the analytical peak. The latter includes peak location sampling error. Download check saves JSON with document ID, revision, source, material issue, SI inputs and residuals. An edit, undo or redo clears the result. The regular report remains available without this optional worker check. Numerical agreement cannot validate material values or certify strength.

## Stress map and reference material

Select **Steel reference**. The nominal card pairs the [SCI modulus](https://steelconstruction.info/topics/design/steel-material-properties/) and [CFT design guide density](https://www.steelconstruction.info/images/archive/8/85/20140311164422%21CFT_Design_Guide_March_2014.pdf#page=85). Only the named revision with both SI values matches. Change either property and confirm the match disappears. The card carries no grade, allowable stress or strength rating.

Longitudinal bending stress is −M y/I. Each station has nine ordinates from the top to bottom surface. The neutral axis is zero. The chart rescales with the maximum absolute stress. Compare **Third points** against the [independent solution](../../../tests/member73.test.ts) and [stress checks](../../../tests/engineering84.test.ts). The 30 kN m plateau gives opposite surface stresses of magnitude 18 MPa and the exact section gives 15.525 mm peak displacement.

Run the convergence check and download its JSON. Check the revision, document, solver, six refinement levels, material provenance and stress grid. The [built worker check](../../../scripts/study-smoke.mjs) tests that payload. [Rigid body tests](../../../tests/dynamics.test.ts) exercise Rapier independently of the elastic calculation.

## Step response, bearing reactions and separate friction study

Select **Steel reference → Run convergence check**. The worker retains the original static solution and separately applies half and full total force as an instantaneous sinusoidal line load on a pinned and roller-supported uniform span. Both cases start from rest. This load shape excites the first mode alone. The chart covers one undamped period. The projected mass is ρAL/2, force Pπ/4 and elastic stiffness EIπ⁴/(2L³). Midspan displacement is the equilibrium modal displacement times (1 − cos ωt). Each vertical reaction is P(1 − cos ωt)/2.

The [response adapter](../../sdk/response.ts) compares the average acceleration method at 32, 64, 128 and 256 steps. The downloadable JSON includes time in seconds, displacement in metres, speed, acceleration, force imbalance, energy drift, stress and errors. A constant horizontal push acts separately on a 10 kg test shoe with illustrative friction coefficient 0.2. A 10 N push sticks and 30 N slides. Compare the integrating slider with constant acceleration and displacement a t²/2. This test does not feed a horizontal reaction back into vertical bending.

The SDK accepts up to 16 named cases with sourced pairs and optional elastic and cyclic stress limits. Demand ratios require positive limits. Cyclic comparison also requires the matching mean stress and cycle count. The hosted examples supply no strength limits. The results predict neither service life nor earthquake safety. Geometric interference remains an independent Assembly Lab calculation.

Run `python scripts/validate85.py` for an independent consistent-mass finite element solution at 4, 8, 16 and 32 elements. For the 2 m steel reference, the first frequency converged from 58.648490 to 58.633269 Hz against 58.633265 Hz analytically. With 1,000 N total force, the largest difference from a separate adaptive time integration was 3.57 × 10⁻⁸ m. See the [reference checks](../../../tests/engineering85.test.ts).
