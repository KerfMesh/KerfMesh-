# Beam Lab 0.1

Use Apps → Beam Lab, or open a local `.kmbeam` study. An edit to span and load location can be made together through Inputs. All coordinates measure from the left support. Both pressures use the corresponding nominal contact area. Load positions are inactive when their force is zero. Save retains input units, original source text and revision. JSON includes the input document, SI model, response and comparison diagnostics. CSV contains stations including both sides of shear discontinuities.

## Scope

One prismatic rectangle, simply supported at its ends, vertical nonnegative forces, uniform gravity and optional full-length load. Simply supported linear Euler–Bernoulli bending requires a sufficiently slender member and small deflections. The span to depth and deflection prompts are heuristic review reminders. They provide no acceptance threshold. There is no torsion, lateral stability, connection or material strength model. Material source text is a local declaration and carries no verification. The deployed example uses assumed values. Never infer a rating or manufacturing approval.

The shared SDK computes force and moment balance, exact superposed vertical displacements and slopes, shear jumps and moment extrema, then bisects the slope for peak sag. Normal and transverse stresses use Mc/I and 1.5V/A. The table includes supports, force locations, extrema and regular stations. A separate curvature integration at 64 and 128 intervals estimates numerical disagreement. Diagrams rescale vertically. Loads and arrows are schematic. The separate first-frequency estimate in Cabinet Studio and Interior excludes attached masses.

## Reference cases

The [Itasca 9.2 verification problem](https://docs.itascacg.com/itasca920/common/sel/test3d/Beam/ConcentratedLoadsBeam/ConcentratedLoadsBeam.html) supplies an independent published FLAC3D result. No third-party solver code, example files or graphics ship here. With two 10 kN forces at 3 m and 6 m, the 9 m span gives 10 kN per end, a 30 kN·m plateau and a 15.5312 mm published centre displacement. The reference lists I as 8.33 × 10⁻⁵ m⁴. Using this rounded inertia, the independent midpoint integration must reproduce the published displacement within 0.0005%. Using a 1 m by 0.1 m rectangle and 200 GPa modulus without rounding I gives 15.525 mm. Relative deviation must stay below 0.05%. In the Third points preset self-weight is excluded and density and contact areas are illustrative. The reference covers linear displacement and internal forces only.

[Focused tests](../../../tests/member73.test.ts) include PL³/(48EI) and 5wL⁴/(384EI), a concentrated midspan demand of 1.8 MPa, asymmetric reactions, coincident and endpoint forces, zero loading, mixed units, mirrored off-grid positions and an actual Cabinet Studio model. More restraints, independent test data for material properties and physical support tests remain open.
