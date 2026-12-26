// Audit the actual Vite output, including the shared JS it imports statically.
// Dynamic import targets and CSS are outside the initial JS dependency graph.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import ts from 'typescript'

const root=process.argv[2]??'hosted'
const files=readdirSync(root+'/assets').filter(f=>f.endsWith('.js'))
const source=f=>readFileSync(root+'/assets/'+f,'utf8')
function chunk(prefix){
 const matches=files.filter(f=>f.startsWith(prefix+'-'))
 assert.equal(matches.length,1,'Expected a single '+prefix+' chunk')
 return matches[0]
}
const entry=chunk('Interior'),catalog=chunk('catalog'),renderer=chunk('render.worker')
const start=readFileSync(root+'/index.html','utf8').match(/src="\/?assets\/([^"]+\.js)"/)?.[1]
assert.ok(start)
const initial=new Set()
function visit(file){
 if(initial.has(file))return
 initial.add(file)
 const ast=ts.createSourceFile(file,source(file),ts.ScriptTarget.ESNext,false,ts.ScriptKind.JS)
 for(const node of ast.statements){
  if(!ts.isImportDeclaration(node)&&!ts.isExportDeclaration(node))continue
  const name=node.moduleSpecifier?.text
  if(name?.startsWith('./'))visit(name.slice(2))
 }
}
visit(start)
// The portal routes to either the website or the workspace bundle.
visit(chunk('studio'))
visit(entry)
for(const f of files.filter(f=>f.startsWith('entry-')&&source(f).includes(entry)))visit(f)
const bytes=f=>Buffer.byteLength(source(f))
const gzip=f=>gzipSync(source(f)).byteLength
const total=Array.from(initial).reduce((n,f)=>n+gzip(f),0)
console.log({entryGzip:gzip(entry),catalogGzip:gzip(catalog),rendererBytes:bytes(renderer),staticJsGzip:total})
assert.ok(total<=76*1024,'Initial Interior JS graph exceeded 76 KiB gzip')
assert.ok(gzip(entry)<=30*1024,'Interior entry exceeded 30 KiB')
assert.ok(bytes(renderer)<=150*1024,'Interior renderer exceeded 150 KiB')
assert.ok(bytes(chunk('dynamics.worker'))<=2200000,'Physics worker exceeded 2.2 MB')
assert.ok(gzip(catalog)<=20*1024,'Catalog exceeded 20 KiB compressed')
for(const f of initial)assert.doesNotMatch(f,/^(Recovery|AgentPanel|Hub|catalog|playback|dynamics\.worker|Physics|Scan|Ruler|Budget|shelf)-/,'Eager optional module '+f)
