// One initial script per calculator. Number adjustment loads only on demand.
import {build,transformWithEsbuild} from 'vite'
import {tsImport} from 'tsx/esm/api'
import {globSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
const {quickFields}=await tsImport('../src/addins/duct/quick-inputs.ts',import.meta.url)
const {initialValues}=await tsImport('../src/addins/duct/quick-result.ts',import.meta.url)
const rooms=await tsImport('../src/addins/interior/quick-plan.ts',import.meta.url)
async function compile(app,attribute,expected,name){
 const input='src/addins/'+app+'/calculator-page.ts'
 const bundles=new Map(),pages=[]
 const cssPath=join(dir,app+'-quick.css')
 for(const file of globSync('*/index.html',{cwd:dir})){
  const path=join(dir,file),html=readFileSync(path,'utf8')
  const key=html.match(new RegExp('data-'+attribute+'="([a-z0-9-]+)"'))?.[1]
  if(!key)continue
  assert.ok(html.includes('src="/'+input+'"'))
  pages.push({key,path,html})
 }
 assert.equal(pages.length,expected)
 for(const {key,path,html} of pages){
  if(!bundles.has(key)){
   // Resolve INPUT-01 metadata from the real schema, omitting other tools' fields.
   // section() only constructs field definitions. Drop unused sections in this isolated build.
   const define=app==='interior'?{__ROOM_GUIDE__:JSON.stringify(key),__ROOM_INPUTS__:JSON.stringify(rooms.quickFields(key))}:{
    __DUCT_GUIDE__:JSON.stringify(key),
    __DUCT_INPUTS__:JSON.stringify({fields:quickFields(key),initial:initialValues(key)})
   }
   define.__GUIDE_BUILD__='true'
   // Each page and its lazy editor are plain ES modules. No preload runtime
   // or CSS dependency fetch is needed for the editor.
   const compact={name:'compact-calculator',renderChunk(code){
    return transformWithEsbuild(code,'calculator.js',{minify:true,target:'es2022'})
   }}
   const [{output}]=await build({configFile:false,publicDir:false,logLevel:'error',define,build:{
    target:'es2022',lib:{entry:input,formats:['es']},modulePreload:false,cssCodeSplit:false,write:false,
    rollupOptions:{input,treeshake:{manualPureFunctions:['section']},output:{plugins:[compact],chunkFileNames:'assets/[name]-[hash].js',entryFileNames:'assets/'+name+'-[hash].js'}}
   }})
   const entry=output.find(item=>item.isEntry)
   const adjust=output.find(item=>item.isDynamicEntry)
   const style=output.find(item=>item.fileName.endsWith('.css'))
   assert.ok(output.length===3&&entry&&adjust&&style)
   if(!bundles.size)writeFileSync(cssPath,style.source,{flag:'a'})
   const bytes=gzipSync(entry.code).length,total=bytes+gzipSync(readFileSync(cssPath)).length
   console.log('Built',key,'·',bytes,'bytes gzip ·',total,'including styles')
   assert.ok(bytes<=12*1024,key+' calculator script exceeds 12 KiB compressed')
   if(app==='duct')assert.ok(total<=11*1024,key+' script and calculator styles exceed 11 KiB compressed')
   assert.ok(gzipSync(adjust.code).length<=3*1024)
   mkdirSync(join(dir,'assets'),{recursive:true})
   for(const asset of [entry,adjust])writeFileSync(join(dir,asset.fileName),asset.code)
   bundles.set(key,entry.fileName)
  }
  writeFileSync(path,html.replace('/'+input,'/'+bundles.get(key)))
 }
}
await compile('duct','quick',8,'calculator-page')
await compile('interior','interior',7,'interior-calculator')
