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

// Keep the read-only app graph separate. A second HTML entry in the editor build
// fragments the renderer and increases initial transfers on every editor launch.
export default defineConfig(async ({mode,command}) => mode==='review'?{
  plugins:[svelte()],publicDir:false,worker:{format:'iife'},
  build:{outDir:'hosted',emptyOutDir:false,assetsDir:'share/assets',target:'es2022',rollupOptions:{input:'share/index.html'}}
}:({
  plugins: [svelte(),mode==='hosted'||command==='serve'?{name:'studio-entry',transformIndexHtml:{
    order:'pre' as const,handler:(html:string,ctx)=>ctx.path==='/share/index.html'?html:html.replace('/src/main.ts','/src/portal.ts').replace(/<title>[\s\S]*?<\/title>/,readFileSync('site/metadata.html','utf8'))
      .replace('<div id="app"></div>',landing)
  }}:viteSingleFile()],
  build:mode==='hosted'?{outDir:'hosted',target:'es2022'}:{},
  worker: { format: 'iife' as const },
  define: { __GEAR_PROJECT__: JSON.stringify(await gearExample()) },
}))
