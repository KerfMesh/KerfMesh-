declare const __GEAR_PROJECT__: string

/** The same local project reader handles this bundled example and user files. */
export async function gearProject() {
  const bytes = Uint8Array.from(atob(__GEAR_PROJECT__), c => c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new File([await new Response(stream).blob()], 'Gear train.km')
}
