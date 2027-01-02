import {offline,audit} from './sdk-release.mjs'
import {build,transformWithEsbuild} from 'vite'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=p=>readFileSync('examples/sdk-v1/'+p,'utf8')
const template=read('template.js').replace('../../src/sdk/public-v1.ts','./api.mjs')
const shell=read('shell.html')
const out=await build({configFile:false,logLevel:'error',build:{target:'es2022',write:false,
 lib:{entry:'src/sdk/public-v1.ts',name:'KerfMeshSDK',formats:['es','iife'],fileName:fmt=>fmt==='es'?'api.mjs':'browser.js'}}})
const files={'template.js':template,'README.md':read('README.md'),'RELEASE.md':read('RELEASE.md')}
for(const item of out.flatMap(x=>x.output)){
 assert.equal(item.type,'chunk')
 assert.equal(item.imports.length+item.dynamicImports.length,0)
 files[item.fileName]=item.code
}
assert.ok(files['api.mjs']&&files['browser.js'])
const modes=['2d','3d','hybrid']
const standalone=template.replace(/import (.+) from '.\/api.mjs'/,'const $1=KerfMeshSDK').replaceAll('export ','')
// Reuse the editor offline. The fixed-width example supplies its own compact styles.
const [{output}]=await build({configFile:false,publicDir:false,logLevel:'error',build:{
 target:'es2022',write:false,lib:{entry:'src/sdk/ui/quantity.ts',name:'PanelUI',formats:['iife']}
}})
const editor=output.find(item=>item.isEntry).code
const program=await transformWithEsbuild(standalone+'\nlaunch(document.querySelector("main"),document.body.dataset.mode,PanelUI.quantity)','example.js',{target:'es2022',minify:true,format:'iife'})
for(const mode of modes){
 const body=files['browser.js']+'\n'+editor+'\n'+program.code
 assert.ok(!body.toLowerCase().includes('</script'))
 files[mode+'.html']=offline(shell.replace('MODE',mode),body)
}
files['index.html']=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>KerfMesh SDK 1.0.0</title>
<style>body{font:16px/1.6 system-ui;max-width:720px;padding:24px;margin:auto;color:#172026}article{padding:18px 0;border-top:1px solid #ddd}a{display:inline-block;padding:10px 18px 10px 0;color:#135166}strong{display:block}h1{letter-spacing:-.04em}</style>
<h1>KerfMesh SDK 1.0.0</h1><p>Try a panel designer or download a standalone example. Each HTML file includes the runtime, drawing and local storage controls.</p>
${modes.map((mode,i)=>'<article><strong>'+['2D plan','3D axonometric view','Hybrid plan and volume'][i]+'</strong><a href="'+mode+'.html">Open '+mode+' example</a><a download href="'+mode+'.html">Download '+mode+' HTML</a></article>').join('')}
<article><strong>Build your own add-in</strong><a download href="api.mjs">ES module</a><a download href="browser.js">Browser bundle</a><a download href="template.js">Template source</a><a download href="README.md">Integration guide</a><a download href="RELEASE.md">Release checks and rollback</a></article></html>`
files['release.json']=JSON.stringify({api:'1.0.0',document:2,reads:[1,2],evidence:audit(files),files:Object.keys(files)})
for(const root of ['dist','hosted']){
 mkdirSync(root+'/sdk-v1',{recursive:true})
 for(const [name,content] of Object.entries(files))writeFileSync(root+'/sdk-v1/'+name,content)
}
console.log('Built SDK 1.0.0, ES module, browser bundle and three self-contained templates')
