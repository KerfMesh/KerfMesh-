# KerfMesh Viewer · 0.1 development preview

After building, open dist/index.html in a WebGL 2 browser. Everything needed for this demo is bundled. No server, account or network connection is required. If your phone opens a document preview, open the downloaded file in a browser that runs JavaScript.

[Launch KerfMesh Viewer](https://kerfmesh.ideallily8192.chatgpt.site)

## Try the inspection workflow

1. Click the gear or choose it in Structure. Try Isolate, Undo and Redo. Fit recentres the visible parts.
2. Choose Show all and drag Explode. This motion is scripted for the built-in sample. Drag the viewport to orbit, use a wheel or pinch to zoom and right drag or use two fingers to pan.
3. Run `node --import tsx examples/export.ts` after installing dependencies, then open examples/Drive.glb to exercise the worker. Expect six mesh groups and 65,312 triangles. The imported model has no scripted movement. Select Sample to return.
4. Open a trusted ASCII or binary STL. Choose its original units. Bounds report the world-axis bounding box in millimetres. They include bevels and are neither point measurements nor validated manufacturing dimensions.

## Development

Use Node 22.12+ or 24 and npm. Run npm ci, npm test, then npm run build. Use npm run dev for local development. Run node --import tsx examples/export.ts to regenerate the GLB from the procedural sample. The tests cover metre conversion, malformed STL, a transformed GLB, sample integrity and history branching. The production bundle is self-contained. For a future Cloudflare Pages build use npm run build and dist. Headers are in public/_headers. The hosted preview is deployed separately from GitHub.

## Scope

This is a public technical preview. Open trusted files up to 25 MiB. GLB support is limited to basic static triangle meshes in a single binary, without textures, animation, skins or required extensions. The worker flattens transforms and the renderer applies neutral shading. Names and triangle geometry are useful for inspection. Hierarchy, original materials, persistent identity across imports and CAD topology are not preserved. STL is a single part. No automatic project saving. Large inputs can exhaust memory even below the limit. The sample is illustrative and is not a mechanically validated design.

The project uses one Vite package with separate SDK and viewer modules for now. Svelte owns the shell. The SDK owns visibility history, worker import and the Three.js adapter. Rendering is on demand on the main thread. See ROADMAP.md for the next engineering gates.
