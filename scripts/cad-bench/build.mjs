// Build a local QA directory only. No measurement telemetry or publication.
import {build} from 'vite'
import {copyFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const [input,out]=process.argv.slice(2)
mkdirSync(out,{recursive:true})
for(const entry of ['page','worker']){
 const [{output}]=await build({configFile:false,logLevel:'error',build:{write:false,
  lib:{entry:'scripts/cad-bench/'+entry+'.js',name:'cadBench',formats:['iife']}}})
 writeFileSync(join(out,'cad-'+entry+'.js'),output[0].code)
}
copyFileSync(input,join(out,'machined.glb'))
writeFileSync(join(out,'bench.html'),`<!doctype html><html lang="en"><title>CAD display benchmark</title>
<style>pre{white-space:pre-wrap}canvas{max-height:55vh;max-width:100%}</style>
<h1>GLB worker and software renderer</h1><pre></pre><canvas></canvas><script src="cad-page.js"></script></html>`)
