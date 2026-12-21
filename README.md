# KerfMesh Viewer · 0.4 inspection pilot

After building, open dist/index.html in a modern browser. WebGL 2 is preferred. If WebGL 2 is unavailable, the viewer uses Canvas 2D with a CPU depth buffer and flat shading. The footer shows which renderer is running. Large files and high zoom levels can be slow in CPU mode. Everything needed for this demo is bundled. No server, account or network connection is required. If your phone opens a document preview, open the downloaded file in a browser that runs JavaScript.

[Launch KerfMesh Viewer](https://kerfmesh.ideallily8192.chatgpt.site)

## Try the inspection workflow

1. Click the gear or choose it in Structure. Try Isolate, Undo and Redo. Fit recentres visible parts at your current angle. Click a cube face or use Views to switch to one of six standard views or return to Isometric. Use Search parts to filter the structure without hiding geometry.
2. Choose Show all and drag Explode. This motion is scripted for the built-in sample. Drag the viewport to orbit, use a wheel or pinch to zoom and right drag or use two fingers to pan.
3. Run `node --import tsx examples/export.ts` after installing dependencies, then open examples/Drive.glb to exercise the worker. Expect six mesh groups and 65,312 triangles. The imported model has no scripted movement. Select Sample to return.
4. Open a trusted ASCII or binary STL. Choose its original units. Bounds report the world-axis bounding box in millimetres. They include bevels and are neither point measurements nor validated manufacturing dimensions.

## Inspect a mesh

- Choose **Measure** (ruler icon on phones), then tap two visible surfaces. The result is the straight-line distance through 3D space in millimetres. Orbit, pan or zoom to place the second point. The next tap begins a fresh pair. Clear removes the reading.
- **Surface** uses the ray hit. **Vertex** selects the nearest retained corner of the specific triangle hit, by 3D distance. A large triangle can snap far from your pointer. The displayed precision is two decimal places. Accuracy depends on the mesh, the chosen STL units and point placement. Validate manufacturing dimensions in the source CAD system.
- **Face** selects the connected, nearly coplanar triangles containing your pick. **Edge** picks the nearest boundary segment of that patch. Tap near the intended edge. Dashed outlines identify the selected geometry. Internal triangulation diagonals are excluded on a joined flat patch.
- **Part** lets you select two different visible parts on the canvas or in Structure. Try the sample spur gear and drive sleeve for a gap of about 8.29 mm. The result is the minimum between mesh surfaces. Intersecting surfaces give zero. Enclosure can still give a positive gap, so this tool cannot determine interference or penetration depth.
- You can change the selector between picks, for example from Vertex to Face. The solid dimension line connects the closest locations on the finite features. Two edges or two faces also show the smaller unsigned angle (0–90°) between directions or normals. A zero angle can describe parallel or antiparallel features.
- Use **Section** to move a single X, Y or Z plane through the assembled model. The slider shows its world coordinate in millimetres. Flip reverses the visible side. You can measure through the opening. The cut is uncapped and leaves the source geometry, bounds and triangle counts unchanged.
- Either inspection tool returns the sample to its assembled position. Changing the cut, hiding a measured part or loading a new file clears the reading. Toggle a tool again to close it. Escape closes Measure first.
- Expand or collapse GLB groups in Structure. Search reveals matching paths and restores the prior fold state when cleared. The sample contains Transmission, Hub and Mounting groups.

Feature calculations run locally in a cancellable worker. The geometry is tessellated. Curved surfaces may resolve to small flat facets and curved edges to individual segments. Gaps, mismatched seams and mesh quality affect which triangles form a face. Results are rounded to 0.01 mm and 0.01°. Very large comparisons can use considerable memory. Use Clear or Cancel to start over.

## Development

Use Node 22.12+ or 24 and npm. Run npm ci, npm test, then npm run build. Use npm run dev for local development. Run node --import tsx examples/export.ts to regenerate the GLB from the procedural sample. The tests cover metre conversion, malformed STL, a transformed GLB, sample integrity and history branching. The production bundle is self-contained. For a future Cloudflare Pages build use npm run build and dist. Headers are in public/_headers. The hosted preview is deployed separately from GitHub.

## Browser smoke tests

After the build, generate the sample with `node --import tsx examples/export.ts`. In a Python virtual environment install `python -m pip install playwright==1.56.0`, then run `python -m playwright install chromium` and `python tests/browser_smoke.py`. The tests open the local standalone file at desktop and phone dimensions, with WebGL via SwiftShader and with WebGL disabled. They cover filtering, isolation, history, camera controls, worker import, failed import recovery, sample restoration, group search, a 100 mm snapped distance, surface picks and section filtering.

## Scope

This is a public technical preview. Open trusted files up to 25 MiB. GLB imports are capped at 500 mesh groups and 1,000,000 triangles after expansion. GLB support is limited to basic static triangle meshes in a single binary, without textures, animation, skins or required extensions. The worker flattens transforms and the renderer applies neutral shading. Names and triangle geometry are useful for inspection. The viewer keeps mesh parent paths for navigation. Original materials, persistent identity across imports and CAD topology are not preserved. STL is a single part. No automatic project saving. Large inputs can exhaust memory even below the limit. The sample is illustrative and is not a mechanically validated design.

The project uses one Vite package with separate SDK and viewer modules for now. Svelte owns the shell. The SDK owns visibility history, worker import and the Three.js adapter. Rendering is on demand on the main thread. See ROADMAP.md for the next engineering gates.
