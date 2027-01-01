import {flange} from './flange'
export function engine(){
 return `<section id="engine" class="wrap">
 <div class="technical">
  <div class="overline"><i></i>KerfMesh 3D engine</div>
  <h2>What’s inside a 3D model?</h2>
  <p>Switch views on this sample flange. The same hole looks different when you inspect the CAD surface, display its triangles or cut through the part.</p>
  <div class="modes" role="group" aria-label="Flange illustration">
   <button data-view="face" aria-pressed="true">CAD face</button>
   <button data-view="mesh" aria-pressed="false">Mesh</button>
   <button data-view="cut" aria-pressed="false">Section</button>
  </div>
  <div aria-live="polite" class="explain">
   <p data-note="face">The bore is a cylinder. For supported STEP faces, the viewer can read its diameter from the CAD geometry.</p>
   <p data-note="mesh" hidden>Triangles approximate curved surfaces for display. The viewer labels mesh measurements as estimates.</p>
   <p data-note="cut" hidden>A section reveals the material around the bore. Move the section plane in the viewer to inspect hidden details.</p>
  </div>
  <a class="primary" href="/3d-engine/">Explore the 3D engine →</a>
 </div>
 <div class="flange" data-mode="face">${flange()}</div>
 </section>
 <section class="inside wrap" aria-label="Platform architecture">
  <div><small>01 / Geometry</small><h3>Open CASCADE</h3><p>The STEP reader runs in WebAssembly. Inspect a face or a repeated part without losing its place in the assembly tree.</p><a href="/step-file-viewer/">Inspect a STEP model →</a></div>
  <div><small>02 / Rendering</small><h3>Three.js</h3><p>The CAD viewer draws a mesh while a separate worker handles geometry queries. Orbit a model, isolate a part and check the cut face.</p><a href="/?app=kerfmesh.viewer">Launch the viewer →</a></div>
  <div><small>03 / Development</small><h3>KerfMesh SDK</h3><p>Build a 2D sketch, a 3D scene or a combined view. Start with a working template and explore shared selection, inputs and undo.</p><a href="/sdk-v1/">Try the SDK templates →</a></div>
 </section>
 <section class="wrap library" id="guides">
  <div class="overline"><i></i>Worked examples</div>
  <h2>Try a design task</h2>
  <div class="links">
   <a href="/step-file-viewer/"><small>01 / CAD inspection</small>Measure a bore in a STEP file ↗</a>
   <a href="/assembly-motion/"><small>02 / Motion Lab</small>Trace blade pitch through a 64-part rotor ↗</a>
   <a href="/duct-fabrication/"><small>03 / Fabrication</small>Fit 26 duct blanks on six sheets ↗</a>
   <a href="/interior-designer/"><small>04 / Room planning</small>Check walking space around furniture ↗</a>
  </div>
 </section>`
}
