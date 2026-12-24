export const pageSize=12
export function catalogWindow<T>(rows:T[],end:number){
 const last=Math.ceil(rows.length/pageSize)*pageSize
 const stop=Math.min(last,end)
 return rows.slice(Math.max(0,stop-pageSize),stop)
}
