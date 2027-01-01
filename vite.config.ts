import {workspaceKeys} from './src/workspace/startup'
import {homepage} from './src/platform-home/markup'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { gearExample } from './examples/gear-train'

// Suppress the static home before paint on direct app links, including offline launches.
const guard='<script type="text/javascript">if('+JSON.stringify(workspaceKeys)+
 '.some(key=>new URLSearchParams(location.search).has(key)))document.currentScript.parentElement.hidden=true</script>'
function landing(){
 const css=readFileSync('src/platform-home/home.css','utf8')
 return '<div id="app">'+guard+'<style id="landing-style">'+css+'</style>'+homepage+'</div>'
}

export default defineConfig(async ({mode,command}) => ({
  plugins: [svelte(),mode==='hosted'||command==='serve'?{name:'studio-entry',transformIndexHtml:{
    order:'pre' as const,handler:(html:string)=>html.replace('/src/main.ts','/src/portal.ts').replace(/<title>[\s\S]*?<\/title>/,readFileSync('site/metadata.html','utf8'))
      .replace('<div id="app"></div>',landing)
  }}:viteSingleFile()],
  build:mode==='hosted'?{outDir:'hosted',target:'es2022'}:{},
  worker: { format: 'iife' as const },
  define: { __GEAR_PROJECT__: JSON.stringify(await gearExample()) },
}))
