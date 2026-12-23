<script lang="ts">
 let {name,size=18}:{name:string;size?:number}=$props()
 const paths:Record<string,string>={
  camera:'M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  rotate:'M20 11a8 8 0 1 0-2 7M20 4v7h-7',
  mesh:'M12 2 22 7.5v9L12 22 2 16.5v-9L12 2Zm0 20V12L2 7.5m10 4.5 10-4.5M7 5l10 5v9M7 19v-9l10-5',
  undo:'m8 5-5 5 5 5M3 10h11a6 6 0 0 1 6 6v3',
  redo:'m16 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',
  folder:'M3 19V5h6l2 2h9v3M3 19l3-8h16l-3 8H3Z',
  inputs:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4v6h4V4H8Zm4 10v6h4v-6h-4Z',
  save:'M5 3h11l5 5v13H3V3h2Zm2 0v6h9V3M7 21v-7h10v7',
  Move:'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3',
  Orbit:'M6 8C-5 14 10 21 20 15l2-3m-5-1 5 1-1 5M9 18c-5-18 8-21 8-5m-6 7c1 1 3 1 4-1',
  Pan:'M7 12V6a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v7c0 9-10 9-13 4l-4-6c-1-2 1-3 2-2l2.2 2Z',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M8 8h8v8H8Z',
  plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-5-10v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  room:'M2 11 12 3l10 8M5 9v12h14V9M10 21v-7h4v7',
  up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
  layers:'M12 3 2 8l10 5 10-5-10-5Zm-10 9 10 5 10-5M2 16l10 5 10-5'
 }
</script>
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
