# Progress and handoff
Snapshot 2026-12-21; based on repository README and ROADMAP, not a fresh test run.
## Reported implemented (v0.4.2 inspection pilot)
Static GLB/STL import with worker and limits; sample, selection, hierarchy/search, hide/isolate, visibility history, standard views, explode, WebGL and CPU fallback. Mesh surface/vertex/face/edge/part/midpoint/circle selection; minimum and perpendicular projections, common normals, angles, right-triangle annotations, units/precision, JSON export; single axis section plane. Browser smoke suite documented. CI matrix and Vercel configuration recorded in roadmap.
## Not verified in this session
Latest CI, browser smoke results, live deployment and physical device performance. README preview is separate from GitHub. No claim of exact CAD topology.
## Next
1. Audit source and latest CI; preserve inspection regressions.
2. Extract framework-neutral contracts and introduce application registry/lifecycle with 2D and 3D pilot apps.
3. OCCT WASM proof of concept: license, STEP assembly, topology mapping, known geometry, worker memory and cancellation.
4. Persistent annotations and professional workspace; Duct Planner and generic routing remain in backlog.
Update with commit IDs, tests, limitations and next story after every implementation session.
