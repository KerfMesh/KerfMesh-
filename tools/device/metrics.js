export function stats(times){
 if(!times.length||times.some(n=>!Number.isFinite(n)||n<0))throw Error('Invalid timing samples')
 const v=[...times].sort((a,b)=>a-b),n=v.length
 return {count:n,medianMs:(v[Math.floor((n-1)/2)]+v[Math.floor(n/2)])/2,p95Ms:v[Math.ceil(n*.95)-1]}
}
export function difference(a,b){
 if(!a.length||a.length!==b.length||a.length%4)throw Error('Different frame sizes')
 let changed=0,occupied=0
 for(let i=0;i<a.length;i+=4){
  if(a[i+3]||b[i+3])occupied++
  for(let j=0;j<4;j++)if(Math.abs(a[i+j]-b[i+j])>3){changed++;break}
 }
 if(!occupied)throw Error('No fixture drawn')
 return {changed,occupied,percent:100*changed/occupied}
}
