# Blender to KerfMesh

Convert a **trusted local** Blender file before opening it in KerfMesh. Use Blender 4.3.2 with its bundled glTF exporter. Run these commands from the repository root. Choose a new output filename each time.

```sh
blender -b --disable-autoexec assembly.blend --python-exit-code 1 -P tools/blender/to_glb.py -- assembly.glb
blender -b --disable-autoexec assembly.blend --python-exit-code 1 -P tools/blender/to_glb.py -- still.glb --pose 181
```

Open the resulting GLB in the Viewer. The script runs in a disposable background process and never saves the Blender source. The browser does not execute Blender code or open native .blend files.

- The export includes visible meshes and surfaced curves in the active view layer. Set the Blender scene unit scale before exporting. The converter flattens world transforms, converts distances to metres, and keeps material slot colors, metallic factors and roughness. It omits texture maps, cameras, lights and shaders.
- The animated path samples object transforms and fixed-topology shape keys across the scene timeline at up to 121 source poses. This includes absolute shape keys on beveled curves. It drops animated curve end caps because their triangle indices may change. A fast mechanism can need a shorter frame range to capture all motion.
- Use `--pose FRAME` for one static frame, or when a modifier prevents animation export. Animated modifiers, rigs, shear, procedural instancing, scripts and simulations are outside this tool’s scope. Apply modifiers or bake to stable mesh shape keys first.
- The output must fit KerfMesh’s 25 MiB file limit and its geometry and animation budgets. Reduce geometry, curve resolution or the timeline if the Viewer rejects a file. The result is a sampled mesh display, with no exact CAD topology or solver state.
