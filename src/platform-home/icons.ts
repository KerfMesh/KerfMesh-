const glyphs={
 arrow:'M5 12h14m-6-6 6 6-6 6',launch:'M6 18 18 6M6 6h12v12',down:'m6 9 6 6 6-6',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
 spark:'M10 3Q10.9 12 19 12Q10.9 13 10 21Q9 13 1 12Q9 11 10 3ZM19 2v6m-3-3h6',
 motion:'M3 8l9-5 9 5v9l-9 5-9-5V8zm0 0 9 5 9-5m-9 5v9M7.5 5.5l9 5',
 interior:'M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M5 19v2m14-2v2M2 13a2.5 2.5 0 0 1 5 0v1h10v-1a2.5 2.5 0 0 1 5 0v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 duct:'M3 20v-8a9 9 0 0 1 9-9h8v7h-8a2 2 0 0 0-2 2v8M2 20h9M20 2v9M3 14h7M14 3v7',
 pause:'M9 6v12m6-12v12',play:'M7 5l12 7-12 7Z',menu:'M3 6h18M3 12h18M3 18h18',close:'m6 6 12 12M6 18 18 6',
 check:'m5 12 4 4L19 6',plus:'M5 12h14M12 5v14',file:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6m-6 4h4'
}
export const icon=(key:keyof typeof glyphs,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${glyphs[key]}"/></svg>`
