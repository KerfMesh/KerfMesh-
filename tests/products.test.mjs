import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { products } from '../public/step/products.js'

const bytes = text => new TextEncoder().encode(text)
const fixture = readFileSync(new URL('../public/step/spacing.step', import.meta.url), 'utf8')

test('STEP product graph retains distinct occurrence IDs and labels', () => {
  const [root] = products(bytes(fixture), [5])
  assert.equal(root.name, 'Spacing assembly')
  assert.deepEqual(root.children.map(c => [c.id, c.name]), [
    ['step/5/144', 'Guide pin'], ['step/5/261', 'Roller'],
  ])
})

test('part labels can contain apostrophes, comments, punctuation and Unicode', () => {
  const text = fixture.replaceAll('Guide pin', "Pin''s /*one*/; #2, \\X2\\00D8\\X0\\5")
    .replace('#33 =', "/* #33 = PRODUCT(';'); */ #33 =")
    .replace("('2','','',#5,#148", "('2','Bearing','',#5,#148")
  const [root] = products(bytes(text), [5])
  assert.equal(root.children[0].name, "Pin's /*one*/; #2, Ø5")
  assert.equal(root.children[1].name, 'Bearing')
})

test('sibling copies retain independent names and distinct paths', () => {
  const [root] = products(bytes(fixture.replace('#5,#148,$', '#5,#31,$')), [5])
  assert.deepEqual(root.children.map(c => c.name), ['Guide pin · #144', 'Guide pin · #261'])
  assert.notEqual(root.children[0].id, root.children[1].id)
})

test('cyclic, duplicate, missing and over-budget graphs cannot label native faces', () => {
  assert.equal(products(bytes(fixture.replace('#5,#31,$', '#5,#5,$')), [5]), undefined)
  assert.equal(products(bytes(fixture.replace('#5,#31,$', '#5,#998,$')), [5]), undefined)
  assert.equal(products(bytes(fixture + "#5=PRODUCT('a','a','',(#8));"), [5]), undefined)
  const extra = Array.from({ length: 999 }, (_, i) =>
    '#' + (i + 500) + "=NEXT_ASSEMBLY_USAGE_OCCURRENCE('x','','',#5,#31,$);").join('')
  assert.equal(products(bytes(fixture + extra), [5]), undefined)
})

test('legacy single-byte product labels retain accents alongside UTF-8 exports',()=>{
 const text=fixture.replaceAll('Guide pin','Pièce témoin')
 for(const encoding of ['latin1','utf8']){
  const [root]=products(Buffer.from(text,encoding),[5])
  assert.equal(root.children[0].name,'Pièce témoin')
 }
})
