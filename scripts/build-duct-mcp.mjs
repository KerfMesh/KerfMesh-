// Build the isolated tool and self-contained MCP resource without adding a
// renderer or server dependency to any website entry point.
import {build} from 'vite'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

async function bundle(input,name){
 const {output}=await build({configFile:false,publicDir:false,logLevel:'error',build:{
  target:'es2022',write:false,rollupOptions:{input,preserveEntrySignatures:'strict',output:{format:'iife',name}}
 }})
 assert.equal(output.length,1)
 assert.equal(output[0].type,'chunk')
 return output[0].code
}
const source='src/addins/duct/'
const code=await bundle(source+'chat-preview.ts','KerfMeshPreview')
const planner=await bundle(source+'chat-tool.ts','KerfMeshDuctTool')
const read=path=>readFileSync(path,'utf8')
const script=code.replace(/<\/script/gi,'<\\/script')
const notice=read('public/licenses/three.txt')
// A ChatGPT resource must render without any requests to the website.
const mark='data:image/webp;base64,'+readFileSync('public/k3d.webp').toString('base64')
const html=read(source+'chat-preview.html').replace('/k3d.webp',mark)
 .replace('/*WIDGET*/',()=>script).replace('</head>',()=>'<!-- '+notice+' -->\n</head>')
const bytes=gzipSync(html).length
assert.ok(bytes<96*1024,'Duct preview exceeds 96 KiB gzip')
assert.ok(planner.includes('KerfMeshDuctTool')&&html.includes('ui/initialize'))
const digest=createHash('sha256').update(script).digest('base64')
const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'sha256-'+digest+'\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'
mkdirSync('hosted/duct-preview',{recursive:true})
writeFileSync('hosted/duct-preview/index.html',html.replace('<head>','<head>\n'+csp))
mkdirSync('site/generated',{recursive:true})
writeFileSync('site/generated/duct-plugin.js','(()=>{'+planner+'\nreturn {...KerfMeshDuctTool,html:'+JSON.stringify(html)+'}})()')
console.log('Duct preview',bytes,'bytes gzip · server planner',gzipSync(planner).length,'bytes gzip')
