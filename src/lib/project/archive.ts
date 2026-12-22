// The v1 format uses a deterministic ZIP32 profile with two stored members.
// Reconstructing each header also checks sizes, flags, names, CRCs and offsets.
// Never traverse arbitrary archive paths or inflate caller-supplied data.
const table = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let i = 0; i < 8; i++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0)
  return value
})

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function member(name: string, data: Uint8Array, offset: number) {
  const filename = new TextEncoder().encode(name)
  const local = new Uint8Array(30 + filename.length)
  const h = new DataView(local.buffer)
  h.setUint32(0, 0x04034b50, true)
  h.setUint16(4, 20, true)
  h.setUint16(12, 33, true) // 1980-01-01
  h.setUint32(14, crc32(data), true)
  h.setUint32(18, data.length, true)
  h.setUint32(22, data.length, true)
  h.setUint16(26, filename.length, true)
  local.set(filename, 30)
  const central = new Uint8Array(46 + filename.length)
  const c = new DataView(central.buffer)
  c.setUint32(0, 0x02014b50, true)
  c.setUint16(4, 20, true)
  central.set(local.subarray(4,30), 6)
  c.setUint32(42, offset, true)
  central.set(filename, 46)
  return { local, central }
}

function end(start: number, length: number) {
  const result = new Uint8Array(22)
  const h = new DataView(result.buffer)
  h.setUint32(0, 0x06054b50, true)
  h.setUint16(8, 2, true)
  h.setUint16(10, 2, true)
  h.setUint32(12, length, true)
  h.setUint32(16, start, true)
  return result
}

export function archive(metadata: Uint8Array<ArrayBuffer>, name: string, source: Uint8Array<ArrayBuffer>) {
  const a = member('project.json', metadata, 0)
  const second = a.local.length + metadata.length
  const b = member(name, source, second)
  const footer = end(second + b.local.length + source.length, a.central.length + b.central.length)
  return new Blob([a.local, metadata, b.local, source, a.central, b.central, footer],
    { type: 'application/vnd.kerfmesh.project' })
}

export class ArchiveReader {
  private offset = 0
  private readonly records: Uint8Array[] = []

  constructor(private readonly bytes: Uint8Array<ArrayBuffer>) {}

  private expect(expected: Uint8Array) {
    if (!expected.every((b, i) => this.bytes[this.offset + i] === b))
      throw Error('Damaged or unsupported KerfMesh project')
    this.offset += expected.length
  }

  read(name: string, limit: number) {
    const start = this.offset + 30 + name.length
    if (start > this.bytes.length) throw Error('Incomplete project')
    const length = new DataView(this.bytes.buffer, this.bytes.byteOffset + this.offset, 30).getUint32(18, true)
    if (!length || length > limit || start + length > this.bytes.length) throw Error('Invalid project member size')
    const data = this.bytes.subarray(start, start + length)
    const { local, central } = member(name, data, this.offset)
    this.expect(local)
    this.offset += length
    this.records.push(central)
    return data
  }

  finish() {
    const start = this.offset
    for (const record of this.records) this.expect(record)
    this.expect(end(start, this.offset - start))
    if (this.offset !== this.bytes.length) throw Error('Unexpected project data')
  }
}
