import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { gearExample } from './examples/gear-train'

export default defineConfig(async ({mode,command}) => ({
  plugins: [svelte(),mode==='hosted'||command==='serve'?{name:'studio-entry',transformIndexHtml:{
    order:'pre' as const,handler:(html:string)=>html.replace('/src/main.ts','/src/studio.ts').replace('KerfMesh • Viewer','KerfMesh')
  }}:viteSingleFile()],
  build:mode==='hosted'?{outDir:'hosted',target:'es2022'}:{},
  worker: { format: 'iife' as const },
  define: { __GEAR_PROJECT__: JSON.stringify(await gearExample()) },
}))
