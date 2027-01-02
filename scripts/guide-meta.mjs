// Shared by generated guides and the two hand-written planner introductions.
export function breadcrumb(items){
 return {'@type':'BreadcrumbList',itemListElement:items.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))}
}
export function preview(image,alt){
 return `<link rel="icon" href="/favicon.svg?v=k3d3">
<meta property="og:type" content="website">
<meta property="og:site_name" content="KerfMesh">
<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${image}">`
}
