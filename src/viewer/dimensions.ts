export type Unit = 'mm' | 'in'
export type Point = { x: number; y: number }
export type Badge = Point & { width: number; text: string; primary: boolean }
export type Frame = { width: number; height: number; tray: number }

/** Round once for the display and suppress negative zero. */
export function formatLength(mm: number, unit: Unit, digits: number): string {
  const rounded = (mm / (unit === 'mm' ? 1 : 25.4)).toFixed(digits)
  return Number(rounded) === 0 ? (0).toFixed(digits) : rounded
}

export function formatArea(mm2:number,unit:Unit,digits:number) {
  return (mm2/(unit==='mm'?1:25.4**2)).toFixed(digits)+' '+unit+'²'
}

const length = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.y-b.y)
const area = (a: Point,b: Point,c: Point) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const along = (a: Point,b: Point,t: number) => ({x:a.x+(b.x-a.x)*t, y:a.y+(b.y-a.y)*t})

/** Project an equal-leg corner marker in the plane of the 3D triangle. */
export function corner(f: Point, s: Point, b: Point, normal: number, offset: number): string {
  const x = length(f,s), y = length(f,b)
  if (Math.min(x,y) < 16 || Math.min(normal,offset) <= 1e-8 || Math.abs(area(f,s,b)) < x*y*0.12) return ''
  const size = Math.min(normal/3,offset/3,10/Math.max(x/normal,y/offset))
  const u = along(f,s,size/normal), v = along(f,b,size/offset)
  if (Math.min(length(f,u),length(f,v)) < 3) return ''
  return [u,{x:u.x+v.x-f.x,y:u.y+v.y-f.y},v].map(p => p.x+','+p.y).join(' ')
}

function free(p: Badge, frame: Frame, used: Badge[], vertices: Point[]) {
  const { width, height, tray } = frame
  const half = p.width/2
  if (p.x-half < 4 || p.x+half > width-4 || p.y < 78 || p.y > height-12) return false
  if (p.x+half > width-108 && p.y < 150) return false
  if (Math.abs(p.x-width/2) < 190+half && p.y > height-tray-32) return false
  if (vertices.some(v => Math.abs(v.x-p.x)<half+5 && Math.abs(v.y-p.y)<15)) return false
  return used.every(q => Math.abs(q.x-p.x)>(p.width+q.width)/2+3 || Math.abs(q.y-p.y)>22)
}

/** Place horizontal values outside each side, keeping the toolbar and nearby values readable. */
export function badges(frame: Frame, vertices: Point[], values: string[], reserved:Badge[]=[]): Badge[] {
  const used: Badge[] = []
  const [f,s,b] = vertices
  const signed = area(f,s,b)
  if (Math.abs(signed) < 0.1*length(f,s)*length(f,b) || Math.abs(signed) < 250) return []
  for (const [i,[a,z]] of [[f,s],[b,f],[s,b]].entries()) {
    const d = length(a,z)
    if (d < 26 || !values[i]) continue
    const text = values[i], width = 12 + text.length*6.4
    const nx = (z.y-a.y)*Math.sign(signed)/d, ny = (a.x-z.x)*Math.sign(signed)/d
    const gap = 5 + Math.abs(nx)*width/2 + Math.abs(ny)*10
    for (const fraction of [0.5,0.33,0.67,0.2,0.8]) {
      const p = along(a,z,fraction)
      const box = {x:p.x+nx*gap,y:p.y+ny*gap,width,text,primary:i===0}
      if (free(box,frame,used,vertices) && free(box,frame,reserved,vertices)) { used.push(box); break }
    }
  }
  return used
}

/** Reserve the toolbar, tray and existing callouts. Skip crowded or offscreen badges. */
export function savedBadges(frame:Frame,points:Point[],labels:string[]) {
  const {width,height}=frame
  const placed:Array<Badge & {a:Point;b:Point;w:number;index:number}>=[]
  if (points.length!==labels.length*2 || !width || !height) return placed
  const pixels=points.map(p=>({x:p.x*width,y:p.y*height}))
  labels.forEach((text,index)=>{
    const a=pixels[2*index],b=pixels[2*index+1]
    const mid=along(a,b,.5)
    const w=text.length*7+16
    if (!(mid.x>=0 && mid.x<=width && mid.y>=0 && mid.y<=height)) return
    for (const dy of [-24,24,-50,50,-76,76]) {
      const p={x:Math.min(width-w/2-5,Math.max(w/2+5,mid.x)),y:mid.y+dy,text,width:w,primary:true}
      if (!free(p,frame,placed,[a,b])) continue
      placed.push({...p,a,b,w,index})
      break
    }
  })
  return placed
}
