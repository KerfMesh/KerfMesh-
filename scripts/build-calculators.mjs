// Public guides are copied verbatim by Vite. Compile their optional module in
// isolation so no editor dependencies or shared workspace chunks load on a guide.
import {build} from 'vite'
import {globSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=process.argv[2]
async function compile(app,attribute,expected,name){
 const input='src/addins/'+app+'/calculator-page.ts'
 const {output}=await build({configFile:false,publicDir:false,logLevel:'error',build:{
  target:'es2022',write:false,rollupOptions:{input,output:{entryFileNames:'assets/'+name+'-[hash].js'}}
 }})
 assert.equal(output.length,1)
 const [asset]=output
 const bytes=gzipSync(asset.code).length
 assert.ok(bytes<=12*1024,'Calculator script exceeds 12 KiB compressed')
 mkdirSync(join(dir,'assets'),{recursive:true})
 writeFileSync(join(dir,asset.fileName),asset.code)
 let count=0
 for(const file of globSync('*/index.html',{cwd:dir})){
  const path=join(dir,file),html=readFileSync(path,'utf8')
  if(!html.includes('data-'+attribute+'='))continue
  assert.ok(html.includes('src="/'+input+'"'))
  writeFileSync(path,html.replace('/'+input,'/'+asset.fileName))
  count++
 }
 assert.equal(count,expected)
 console.log('Built',count,app,'interactive guides ·',bytes,'bytes gzip')
}
await compile('duct','quick',8,'calculator-page')
await compile('interior','interior',7,'interior-calculator')
