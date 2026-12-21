# E6 · Isolated browser evaluation

Prove a generated STEP solid crosses a real worker boundary and satisfies the existing
KerfMesh face-reference and distance contract. Run only on the generated 40 × 30 × 25 mm
box and a pair of cylinders with parallel axes 37 mm apart and radii of 5 and 7 mm.
The curved gap must be 25 mm even when the tessellation has a larger gap.
Keep experimental code, binaries and third-party sources outside the Viewer build.

Acceptance covers 30,000 mm³ volume, six distinct faces, twelve mapped triangles,
SI conversion, a 25 mm distance and ordered witnesses in both directions. Terminate
cancelled and disposed workers. Record initialization time and WASM linear memory.
Budget is zero bytes of additional Viewer payload and no runtime dependency.
This test excludes untrusted inputs, assembly metadata, IGES and production distribution.
