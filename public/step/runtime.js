// Only these upstream files are accepted by the hosted preview.
const root = 'https://raw.githubusercontent.com/sgenoud/replicad/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c/packages/replicad-opencascadejs/dist/'
export const assets = {
  js: '465b68c209b416396857fad30a6e33e7f5407907373cfe240c194af6d80c4a1d',
  wasm: 'a9335919fa64bfeaee3e241d3139ad134022682429c6688e20d8ca12093d33d9',
}

export async function verify(bytes, kind) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  const digest = Array.from(hash, n => n.toString(16).padStart(2, '0')).join('')
  if (digest !== assets[kind]) throw Error('STEP engine integrity check failed')
  return bytes
}

/** Change only the limits in the pinned module's single memory section. */
export async function compact(bytes) {
  await verify(bytes, 'wasm')
  const limit = 36543
  const memory = new Uint8Array(bytes, limit - 2, 9)
  if (!memory.every((n,i) => n === [5, 7, 1, 1, 192, 12, 128, 128, 4][i]))
    throw Error('Unexpected memory declaration')
  // LEB128 limits in 64 KiB pages. Keep the original field widths.
  // 512 pages initially (32 MiB), grow on demand to 8192 pages (512 MiB).
  memory.set([128, 4, 128, 192, 0], 4)
  if (!WebAssembly.validate(bytes)) throw Error('Browser cannot load the compact engine')
  return bytes
}

async function download(ext) {
  for (const origin of [root, 'https://unpkg.com/replicad-opencascadejs@1.2.1/dist/']) {
    try {
      const response = await fetch(origin + 'replicad_single.' + ext, {
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'force-cache',
        signal: AbortSignal.timeout(35000),
      })
      if (response.ok) return await response.arrayBuffer()
    } catch { /* Try the other pinned source on network failure. */ }
  }
  throw Error('STEP engine unavailable. Check access to GitHub or unpkg.com.')
}

export async function engine() {
  const [js, wasm] = await Promise.all([
    download('js').then(bytes => verify(bytes, 'js')), download('wasm').then(compact),
  ])
  const url = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }))
  try {
    const { default: init } = await import(url)
    const module = await WebAssembly.compile(wasm)
    let memory
    const oc = await init({
      instantiateWasm(imports, ready) {
        const instance = new WebAssembly.Instance(module, imports)
        memory = Object.values(instance.exports).find(value => value instanceof WebAssembly.Memory)
        ready(instance, module)
        return instance.exports
      },
    })
    return { oc, memory }
  } finally { URL.revokeObjectURL(url) }
}
