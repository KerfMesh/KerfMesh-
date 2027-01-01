import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const {packages}=JSON.parse(readFileSync('package-lock.json','utf8'))
const dependencies=Object.keys(packages).filter(Boolean)
for(const path of dependencies){
 const row=packages[path]
 assert.ok(row.version&&row.resolved&&row.integrity,'Missing version or source for '+path)
}
const expected=[
 ['pdfjs-dist','LICENSE','pdfjs','Apache-2.0'],
 ['three','LICENSE','three','MIT'],
 ['svelte','LICENSE.md','svelte','MIT'],
 ['@dimforge/rapier3d-compat','LICENSE','rapier','Apache-2.0']
]
for(const [name,license,notice,spdx] of expected){
 const path='node_modules/'+name
 const pkg=JSON.parse(readFileSync(path+'/package.json','utf8'))
 assert.equal(pkg.version,packages[path].version)
 assert.equal(pkg.license,spdx)
 assert.ok(readFileSync(path+'/'+license).equals(readFileSync('public/licenses/'+notice+'.txt')),'Notice mismatch for '+name)
 console.log(name,pkg.version,spdx,'notice matched')
}
const notice=readFileSync('public/licenses/pdfjs-notice.txt','utf8').trim()
assert.ok(notice.includes('@licend')&&readFileSync('node_modules/pdfjs-dist/build/pdf.mjs','utf8').startsWith(notice))
const missing=dependencies.filter(p=>!packages[p].license)
console.log(dependencies.length,'locked npm entries. Missing license metadata:',missing.length)
if(missing.length)console.log(missing.join(', '))
