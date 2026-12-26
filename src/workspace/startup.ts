// Distribution policy only. The SDK and the standalone viewer keep independent entry points.
export function startup(query:string,enabled:string[]){
 const params=new URLSearchParams(query)
 const explicit=params.get('app')
 if(explicit&&enabled.includes(explicit))return explicit
 const viewerLink=['demo','guide','display','section'].some(key=>params.has(key))
 if(viewerLink)return 'kerfmesh.viewer'
 return ['kerfmesh.duct','kerfmesh.interior'].find(id=>enabled.includes(id))??'kerfmesh.viewer'
}

export function workspaceLink(search:string){
 const params=new URLSearchParams(search)
 return ['app','demo','guide','display','section','site','sample','feature'].some(k=>params.has(k))
}
