// Read just the product graph. Placement and topology always come from OCCT.
const record = /^#(\d+)\s*=\s*(PRODUCT|PRODUCT_DEFINITION|PRODUCT_DEFINITION_FORMATION(?:_WITH_SPECIFIED_SOURCE)?|NEXT_ASSEMBLY_USAGE_OCCURRENCE)\s*\(/i

function* statements(text) {
  let start = 0, quoted = false
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "'") quoted = !quoted
    if (quoted) continue
    if (text.startsWith('/*', i)) {
      i = text.indexOf('*/', i + 2)
      if (i < 0) return
      i++
    } else if (text[i] === ';') {
      const line = text.slice(start, i).trim()
      start = i + 1
      if (line.length < 8192) yield line.replace(/^(?:\/\*[^]*?\*\/\s*)+/, '')
    }
  }
}

function parse(line) {
  const match = record.exec(line)
  if (!match) return
  // Preserve commas, semicolons and doubled apostrophes in quoted labels.
  const fields = []
  const token = /\s*(?:'((?:[^']|'')*)'|#(\d+)|[$*])\s*([,)])/y
  token.lastIndex = match[0].length
  while (fields.length < 6) {
    const field = token.exec(line)
    if (!field) break
    fields.push(field[2] ? Number(field[2]) : field[1]?.replaceAll("''", "'"))
    if (field[3] === ')') break
  }
  return { id: Number(match[1]), type: match[2].toUpperCase(), fields }
}

function label(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/\\X2\\((?:[\da-f]{4})+)\\X0\\/gi, (_, hex) =>
    String.fromCharCode(...hex.match(/..../g).map(code => parseInt(code, 16))))
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 100)
}

function stepText(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { return new TextDecoder('windows-1252').decode(bytes) }
}

function graph(bytes) {
  const names = new Map(), links = new Map(), children = new Map(), seen = new Set()
  for (const statement of statements(stepText(bytes))) {
    const row = parse(statement)
    if (!row) continue
    const { id, type, fields: [code, name, target, parent, child] } = row
    if (seen.has(id) || !Number.isSafeInteger(id) || seen.size >= 10000) return
    seen.add(id)
    if (type === 'PRODUCT') names.set(id, label(name) || label(code))
    else if (type === 'NEXT_ASSEMBLY_USAGE_OCCURRENCE') {
      if (!Number.isSafeInteger(parent) || !Number.isSafeInteger(child)) return
      if (!children.has(parent)) children.set(parent, [])
      children.get(parent).push({ id, child, name: label(name) })
    } else links.set(id, target)
  }
  return { children, product: id => names.get(links.get(links.get(id))) }
}

/** A path identifies an occurrence, even when siblings reuse the same product. */
export function products(bytes, roots) {
  const tree = graph(bytes)
  if (!tree || !roots.length) return
  let count = 0
  function visit(def, path, edge, depth) {
    if (++count > 1000 || depth > 32) return
    const product = tree.product(def)
    if (product === undefined) return
    const id = path + '/' + (edge?.id ?? def)
    const name = edge?.name || product || 'Product ' + def
    const children = []
    for (const link of tree.children.get(def) ?? []) {
      const child = visit(link.child, id, link, depth + 1)
      if (!child) return
      children.push(child)
    }
    const counts = new Map()
    for (const child of children) counts.set(child.name, (counts.get(child.name) ?? 0) + 1)
    for (const child of children) if (counts.get(child.name) > 1) child.name += ' · #' + child.entity
    return { id, name, entity: edge?.id ?? def, children }
  }
  const result = []
  for (const root of roots) {
    const node = visit(root, 'step', undefined, 1)
    if (!node) return
    result.push(node)
  }
  return result
}
