import {build} from 'vite'
import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=resolve('tools/device'),outDir=resolve('hosted/checks')
await build({root,base:'./',configFile:false,logLevel:'error',build:{target:'es2022',outDir,emptyOutDir:true}})
const page=readFileSync(outDir+'/index.html','utf8')
assert.ok(page.includes('data-run="100000"')&&!page.includes('src="http'))
console.log('Built isolated device checks')
