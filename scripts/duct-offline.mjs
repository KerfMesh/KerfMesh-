// Build against this release only. Deployments retain old hashed assets for open tabs.
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
const files=readdirSync('hosted/assets')
const app=files.find(f=>/^index-.*\.js$/.test(f)&&readFileSync('hosted/index.html','utf8').includes(f))
if(!app)throw Error('Missing app entry')
const names=new Set()
function visit(name){
 if(names.has(name)||!files.includes(name))return
 names.add(name)
 if(!name.endsWith('.js'))return
 const js=readFileSync('hosted/assets/'+name,'utf8')
 for(const [,file] of js.matchAll(/(?:from\s*|import\s*)["']\.\/([\w.-]+\.js)["']/g))visit(file)
}
for(const f of files){
 if(/^(adjust|studio|Duct|SiteDrawing|QuotePanel|JobDesk|ShopPanel|NetworkPanel|AirPanel|BalanceReview|FanReview|Orbit|Recovery|Hub|AgentPanel|save-invite|PanelHost|duct-store)-/.test(f)||f.endsWith('.css'))visit(f)
 if(/^k3d-.*\.webp$/.test(f))visit(f)
 if(f.startsWith('entry-')&&f.endsWith('.js')&&readFileSync('hosted/assets/'+f,'utf8').includes('Duct-'))visit(f)
}
visit(app)
const source=readFileSync('scripts/duct-worker.js','utf8')
writeFileSync('hosted/duct-worker.js',source.replace('CACHE_VERSION',app).replace('ASSET_LIST',JSON.stringify([...names].map(n=>'/assets/'+n))))
console.log('Prepared opt-in Duct cache',names.size)
