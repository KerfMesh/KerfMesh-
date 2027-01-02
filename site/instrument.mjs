// Attach only to published pages. Do not add a standalone or editor dependency.
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {landingPages} from './acquisition.mjs'
export function instrument(client){
 const code=readFileSync(new URL('./acquisition.js',import.meta.url),'utf8')
 for(const slug of landingPages.keys()){
  const file=join(client,slug==='home'?'':slug,'index.html')
  const page=readFileSync(file,'utf8')
  if(!page.includes('</head>'))throw Error('Missing landing head in '+slug)
  writeFileSync(file,page.replace('</head>',()=>'<script data-km-acquisition="'+slug+'">'+code+'</script>\n</head>'))
 }
}
