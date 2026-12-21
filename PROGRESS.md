# KerfMesh development checkpoint

Baseline: main d5a327afbc257ca6fa360b4f7f151c193823fd99, version 0.4.2-dev. GitHub Actions push run 50715771691 completed successfully. Existing viewer has GLB/STL imports, sample assembly, visibility history, camera/orientation, sections, mixed mesh features, perpendicular and triangular dimensions, thin outlines, units and JSON export.

Current review increment: platform application registration and lifecycle (E1/E15/E16). Existing Viewer bootstraps through a framework-independent host. Tests cover 2D/3D/hybrid registration using test factories, isolation, switch/close sequencing, overlap and failure behavior. No real 2D/hybrid application, app switcher, exact kernel, workspace contribution APIs or separate SDK package shipped by this increment.

Validation: new CI results must be checked on the PR; do not count this increment as merged or deployed until verified. The local chat execution environment cannot clone GitHub or install npm dependencies from the network.

Next uncompleted story: isolate SDK public contracts and renderer adapter, with no feature regressions, then add contribution APIs and real 2D validation workspace. In parallel design the OCCT worker and license review; do not add WASM until its adapter, topology mapping and validation gates are agreed. See ROADMAP.md.

Known blockers: no root project LICENSE or third-party notices in the inspected baseline; no verified GitHub-to-host automatic deployment; no physical-device benchmark; no CAD exactness or engineering certification. Keep these explicit rather than labeling the pilot production-ready.
