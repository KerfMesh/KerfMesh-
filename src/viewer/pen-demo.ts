/** Only an explicit demo link loads this same-origin model. Use the normal file
 * importer so limits, cancellation, inspection and project export stay identical. */
export async function penExample(signal:AbortSignal) {
  const response=await fetch('/examples/stitching-pen.glb',{signal,mode:'same-origin',redirect:'error'})
  if (!response.ok) throw Error('Stitching pen unavailable. Reload to try again.')
  const blob=await response.blob()
  signal.throwIfAborted()
  return new File([blob],'Stitching pen.glb',{type:'model/gltf-binary'})
}
