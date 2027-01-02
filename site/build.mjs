// Build from the hosted Vite output into a separate Sites checkout.
import {readFileSync,writeFileSync,cpSync,mkdirSync} from 'node:fs'
import {instrument} from './instrument.mjs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const dest=resolve(process.argv[2]||'.')
const file=name=>resolve(dest,name)
const read=path=>readFileSync(path,'utf8')
const manifest=JSON.parse(read(file('.openai/hosting.json')))
assert.ok(manifest.project_id&&!manifest.static&&manifest.d1==='DB')
const client=file('dist/client')
mkdirSync(file('dist/server'),{recursive:true})
mkdirSync(file('dist/.openai'),{recursive:true})
cpSync('hosted',client,{recursive:true})
instrument(client)
const shell=read(file('dist/client/index.html')).replace('<html lang="en">','<html lang="en" data-km-service>')
assert.ok(shell.includes('data-km-service')&&shell.includes('application/ld+json'))
writeFileSync(file('dist/client/index.html'),shell)
cpSync(file('.openai/hosting.json'),file('dist/.openai/hosting.json'))
cpSync('site/drizzle',file('dist/.openai/drizzle'),{recursive:true})
const modules=['mcp','duct-pages','duct-sync','phone','agent','acquisition','analytics','google','settings','people','workbook','directory'].map(m=>read('site/'+m+'.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const worker=modules+'\n'+read('site/worker.mjs').replace(/^import .*$/gm,'').replace("/*HOSTED_HTML*/''",()=>JSON.stringify(shell))
assert.ok(worker.includes('data-km-service'))
const plugin=read('site/generated/duct-plugin.js')
assert.ok(worker.includes('/*DUCT_PLUGIN*/null')&&plugin.includes('ui/initialize'))
writeFileSync(file('dist/server/index.js'),worker.replace('/*DUCT_PLUGIN*/null',()=>plugin))
