// Produce a local, replaceable engine alongside a private copy of the built Viewer.
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { compact, verify } from '../../public/step/runtime.js'

const [input, output, mode] = process.argv.slice(2)
if (!input || !output || (mode && mode !== '--replacement'))
  throw Error('Usage: node experiments/occt/prepare.mjs <reader-dist> <new-directory> [--replacement]')
const js = await readFile(resolve(input, 'replicad_single.js'))
const source = await readFile(resolve(input, 'replicad_single.wasm'))
const bytes = Uint8Array.from(source).buffer
const digest = data => createHash('sha256').update(data).digest('hex')
if (!mode) {
  await verify(js, 'js')
  await compact(bytes)
  if (digest(Buffer.from(bytes)) !== '2de491355463695b3a18a4cd1fa945e21fdb04513a3e4a4110f10b9f938aefce')
    throw Error('Unexpected compact build')
}
if (!WebAssembly.validate(bytes)) throw Error('Invalid module')
const compressed = gzipSync(Buffer.from(bytes), { level: 6 })
await mkdir(output)
await cp('dist', output, { recursive: true })
const save = (file, contents) => writeFile(resolve(output, 'step', file), contents)
await save('replicad_single.js', js)
await save('reader.wasm.gz', compressed)
await save('runtime.js', `import init from './replicad_single.js'
export async function engine() {
  const response = await fetch(new URL('./reader.wasm.gz', import.meta.url))
  const stream = response.body.pipeThrough(new DecompressionStream('gzip'))
  const wasm = await WebAssembly.compile(await new Response(stream).arrayBuffer())
  let memory
  const oc = await init({ instantiateWasm(imports, ready) {
    const instance = new WebAssembly.Instance(wasm, imports)
    memory = Object.values(instance.exports).find(value => value instanceof WebAssembly.Memory)
    ready(instance, wasm)
    return instance.exports
  } })
  return { oc, memory }
}
`)
console.log({ wasmSha256: digest(Buffer.from(bytes)), gzipSha256: digest(compressed), bytes: compressed.length })
