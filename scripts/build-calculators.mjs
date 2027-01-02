// Public guides ship one isolated script. Keep the editor and unrelated diagrams off each page.
import {build} from 'vite'
import {globSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
async function compile(app,attribute,expected,name){
 const input='src/addins/'+app+'/calculator-page.ts'
 const bundles=new Map()
 const styleBytes=app==='duct'?gzipSync(readFileSync(join(dir,'duct-quick.css'))).length:0
 let count=0
 for(const file of globSync('*/index.html',{cwd:dir})){
  const path=join(dir,file),html=readFileSync(path,'utf8')
  const key=html.match(new RegExp('data-'+attribute+'="([a-z0-9-]+)"'))?.[1]
  if(!key)continue
  assert.ok(html.includes('src="/'+input+'"'))
  const guide=app==='duct'?key:app
  if(!bundles.has(guide)){
   const define=app==='duct'?{__DUCT_GUIDE__:JSON.stringify(guide)}:{}
   const {output}=await build({configFile:false,publicDir:false,logLevel:'error',define,build:{
    target:'es2022',write:false,rollupOptions:{input,output:{entryFileNames:'assets/'+name+'-[hash].js'}}
   }})
   assert.equal(output.length,1)
   const [asset]=output
   const bytes=gzipSync(asset.code).length
   assert.ok(bytes<=12*1024,guide+' calculator script exceeds 12 KiB compressed ('+bytes+')')
   if(app==='duct')assert.ok(bytes+styleBytes<=11*1024,guide+' script and calculator styles exceed 11 KiB compressed')
   mkdirSync(join(dir,'assets'),{recursive:true})
   writeFileSync(join(dir,asset.fileName),asset.code)
   bundles.set(guide,asset.fileName)
   console.log('Built',guide,'·',bytes,'bytes gzip')
  }
  writeFileSync(path,html.replace('/'+input,'/'+bundles.get(guide)))
  count++
 }
 assert.equal(count,expected)
}
await compile('duct','quick',8,'calculator-page')
await compile('interior','interior',7,'interior-calculator')
