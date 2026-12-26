import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { gearExample } from './examples/gear-train'

export default defineConfig(async ({mode,command}) => ({
  plugins: [svelte(),mode==='hosted'||command==='serve'?{name:'studio-entry',transformIndexHtml:{
    order:'pre' as const,handler:(html:string)=>html.replace('/src/main.ts','/src/portal.ts').replace(/<title>[\s\S]*?<\/title>/,readFileSync('site/metadata.html','utf8'))
      .replace('<div id="app">','<noscript><h1>KerfMesh 3D design and motion platform</h1><p>Enable JavaScript to plan duct runs, draw hood panels and design interiors.</p><nav><a href="/duct-planner/">Duct planning guide</a> · <a href="/interior-designer/">3D room planning guide</a></nav></noscript><div id="app">')
  }}:viteSingleFile()],
  build:mode==='hosted'?{outDir:'hosted',target:'es2022'}:{},
  worker: { format: 'iife' as const },
  define: { __GEAR_PROJECT__: JSON.stringify(await gearExample()) },
}))
