import {existsSync,readFileSync,writeFileSync,readdirSync,statSync} from 'node:fs'
import assert from 'node:assert/strict'
import {assets} from '../public/step/runtime.js'
const read=path=>readFileSync(path,'utf8')
const {packages}=JSON.parse(read('package-lock.json'))
const inventory=Object.entries(packages).filter(([path])=>path).map(([path,p])=>{
 const source=new URL(p.resolved)
 assert.equal(source.protocol,'https:')
 assert.ok(!source.username&&!source.password&&!source.search&&!source.hash)
 return {path,version:p.version,license:p.license??null,source:source.href,integrity:p.integrity}
})
const step={name:'replicad-opencascadejs',version:'1.2.1',upstream:assets,
 source:'https://github.com/sgenoud/replicad/tree/5e4ad9bb5a35bb9ae0571e91c25fa1897ba0570c',
 distributionReview:'Open. Pinned upstream input files. WASM memory limits are changed locally.'}
const data=JSON.stringify({format:1,inventory,step,scope:'Locked npm entries include build tools. Embedded third-party sources require separate review.'},null,2)
for(const folder of ['dist','hosted']){
 const index=read(folder+'/index.html')
 assert.ok(index.includes('<html')&&index.includes('</html>'))
 const dir=folder+'/licenses'
 for(const name of ['three','svelte','rapier','pdfjs'])assert.equal(read(dir+'/'+name+'.txt'),read('public/licenses/'+name+'.txt'))
 writeFileSync(dir+'/inventory.json',data)
}
const assetsDir='hosted/assets/'
const files=readdirSync(assetsDir)
const optional={interior:['Interior-','dynamics.worker-','beam.worker-'],layout:['Layout-'],sketch:['Workshop-'],cabinet:['Cabinet-'],duct:['Duct-'],beam:['BeamLab-'],home:['Home-']}
const prefixes=(existsSync('src/addins')?readdirSync('src/addins'):[]).flatMap(pkg=>optional[pkg]??[])
for(const prefix of prefixes){
 const chunk=files.find(file=>file.startsWith(prefix)&&file.endsWith('.js'))
 assert.ok(chunk&&statSync(assetsDir+chunk).size>0,'Missing hosted chunk '+prefix)
}
console.log('Verified both distributions and generated license inventories with',inventory.length,'npm entries')
if(existsSync('src/addins/interior'))await import('./interior-budget.mjs')
