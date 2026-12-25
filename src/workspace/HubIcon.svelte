<script lang="ts">
 const paths={
  Apps:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  Inputs:'M3 6h5m4 0h9M3 18h9m4 0h5M8 3v6h4V3zM12 15v6h4v-6z',
  Library:'M3 4h4v16H3zM10 4v16M13 5l4-1 4 15-4 1z',
  sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  dock:'M3 4h18v16H3zM14 4v16',
  close:'M5 5l14 14M19 5 5 19',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  pin:'M14 3l7 7-1 1-2 0-4 5v4L4 10h4l5-4V4ZM9 15l-6 6',
  locate:'M19.5 12a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M12 2v4m0 12v4M2 12h4m12 0h4M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  expand:'M7 8l5-5 5 5M7 16l5 5 5-5',
  collapse:'M7 3l5 5 5-5M7 21l5-5 5 5',
  down:'M6 9l6 6 6-6',
  undo:'M9 5l-6 6 6 6M3 11h11a7 7 0 0 1 7 7',
  redo:'M15 5l6 6-6 6M21 11H10a7 7 0 0 0-7 7',
  check:'M4 12l5 5L20 6',
  folder:'M3 6V4h7l3 3h8v13H3zM3 10h18'
 }
 let {name,size=18}:{name:keyof typeof paths;size?:number}=$props()
</script>
<svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
 <path d={paths[name]}/>
</svg>
