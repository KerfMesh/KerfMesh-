import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { gearExample } from './examples/gear-train'

export default defineConfig(async () => ({
  plugins: [svelte(), viteSingleFile()],
  worker: { format: 'iife' as const },
  define: { __GEAR_PROJECT__: JSON.stringify(await gearExample()) },
}))
