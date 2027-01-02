import {breadcrumb,preview} from './guide-meta.mjs'
import {guides,guidePaths} from './engine-guides.mjs'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {diagram} from './feature-art.mjs'

const base='https://kerfmesh.com/'
const apps={interior:{name:'Interior Designer',path:'interior-designer'},duct:{name:'Duct Planner',path:'duct-planner'}}
const interior=[
 {
  key:'room-3d',slug:'free-3d-room-planner',title:'Free 3D Room Planner',action:'Plan a room in 3D',
  description:'Try a furniture layout in your browser. Move the sofa, rotate the view and compare a furnished room in 3D and plan view before you buy.',
  caption:'Furnished room with a 5.60 m back wall',
  question:'Where should I start?',
  steps:['Open the furnished example. Drag over an empty part of the room to orbit, then pinch to zoom.','Choose Plan to check distances from above. Select the room to edit the wall dimensions.','Select a piece to move or rotate it. Use Undo to compare the arrangement with your previous layout.'],
  heading:'Make space for the sofa',
  example:'The example room measures 5.60 × 4.40 m. The sofa runs 2.50 m along a 4.40 m wall, leaving 1.90 m in total along that wall.',
  note:'Check how the furniture sits in front of the window and how far the coffee table projects into the room. Switch back to Room to inspect the view from the entrance.',
  tip:'You can edit the room for free as a guest. Sign in to save a local copy of your design.'
 },
 {
  key:'plan-2d',slug:'2d-floor-plan-creator',title:'2D Floor Plan Creator',action:'Draw a floor plan',
  description:'Start with an empty room in plan view. Enter wall lengths, position the door and window, and check floor area before arranging furniture.',
  caption:'Top view of an empty room with a door swing and window',
  question:'How do I draw a measured room?',
  steps:['Enter the inside width, depth and height in the room properties. Apply the changes.','Set the door width and its offset from the right wall. Check the hinge side against your room.','Set the window position and width. Add furniture in Plan, then use Room to review the same layout in 3D.'],
  heading:'Calculate the floor area',
  example:'For the rectangular starter room, multiply the inside width by the depth. A 5.60 × 4.40 m floor covers 24.64 m².',
  note:'For a room with a recess, select the appropriate room shape and set the cut dimensions. Use the resulting net area for the floor estimate.',
  tip:'The example opens a single room. Confirm the inside dimensions and door clearance on site.'
 },
 {
  key:'budget',slug:'interior-design-cost-calculator',title:'Interior Design Cost Calculator',action:'Open the room budget',
  description:'Estimate furniture, room finishes, labour and delivery in rupees. Change supplier rates and compare the project total with your budget.',
  caption:'Illustrative budget for the furnished room in Indian rupees',
  question:'How can I price my own room?',
  steps:['Start in Budget and review the example total. Set your spending limit.','Return to Design to resize the room or mark furniture you already own as existing.','Open Budget again. Adjust the material rates, waste and labour, then check the remaining amount.'],
  heading:'How much is left?',
  example:'The example uses a ₹1,50,000 budget. With the supplied rates the room costs ₹1,25,361.78, leaving ₹24,638.22.',
  note:'To compare two finishes, keep the room and quantities fixed and change the finish on the selected piece. Check how its cost and the project total move together.',
  tip:'The starter prices are examples. Replace them with your supplier quotes before sharing the estimate.'
 },
 {
  key:'place',slug:'virtual-furniture-placement',title:'Virtual Furniture Placement',action:'Place a virtual sofa',
  description:'Move a virtual sofa in a 3D room, rotate it and check the fit. Try a camera preview on a supported phone or place furniture manually.',
  caption:'Move the sofa preview and confirm its position with Place',
  question:'How do I place furniture?',
  steps:['The room opens with a sofa ready to move. Drag the preview or tap a direction arrow to move it by 5 cm.','Turn the preview to face another wall. Check the clearance message and use Find space if a position is blocked.','Tap Place to confirm the position. To try another piece, select it from the component tray or library.'],
  heading:'Check the fit before placing',
  example:'The starter sofa is 2.50 m long and 1.00 m deep. Turning it through 90° swaps which dimension runs along the wall.',
  note:'If the position is 15 cm too far from the wall, three 5 cm moves bring the preview into place. Confirm the final location in Plan.',
  tip:'Camera mode requires permission and device support. You can use the 3D controls without a camera or AR. Check important dimensions with a tape measure.'
 },
 {
  key:'wardrobe',slug:'wardrobe-design-software',title:'Wardrobe Design Software',action:'Design a wardrobe',
  description:'Open an editable wardrobe in front view. Adjust width, height, depth and finish, then check the fit in the room and review the budget.',
  caption:'Starter wardrobe with two doors and a 620 mm depth',
  question:'How do I plan a fitted wardrobe?',
  steps:['Start with the wardrobe selected. Measure the available wall at the floor and near the ceiling.','Enter the width, height and depth in metres. Choose a finish and apply the changes.','Switch to Plan to inspect the footprint. Use Room for the 3D view and Budget for the cost breakdown.'],
  heading:'Will the wardrobe fit?',
  example:'The starter wardrobe measures 1.50 m wide, 2.18 m high and 0.62 m deep. A 1.70 m recess leaves 0.20 m of width, or 10 cm on each side if centred.',
  note:'Check the space in front of the doors, the skirting, ceiling clearance and any trim against the actual room.',
  tip:'This tool places and sizes a wardrobe model. Confirm internal fittings and fabrication dimensions with your supplier.'
 },
 {
  key:'kitchen',slug:'kitchen-design-planner',title:'Kitchen Design Planner',action:'Plan a kitchen',
  description:'Start with a kitchen island, sink, hob, pantry and drawer base. Move units in 3D, check the layout from above and price the selected finishes.',
  caption:'A four-unit wall run with a separate kitchen island',
  question:'How do I adapt the kitchen?',
  steps:['Switch to Plan and enter your room dimensions. Check the door position before moving units.','Select the sink, drawer base, hob or pantry and adjust its width or position. Drag the island to test a second arrangement.','Use Room to inspect the layout in 3D. Open Budget to compare finishes and purchase costs.'],
  heading:'Measure the cabinet run',
  example:'The example combines a 640 mm pantry, 920 mm sink unit, 800 mm drawer base and 900 mm hob unit. Together they occupy 3,260 mm of wall.',
  note:'Against a 3.60 m wall this leaves 340 mm before end panels and fillers. The 1.72 × 0.94 m island occupies separate floor space.',
  tip:'Check appliance openings, installation clearances and service connections against the actual equipment before ordering.'
 }
]
const duct=[
 {
  key:'exhaust',slug:'kitchen-exhaust-airflow-calculator',title:'Kitchen Exhaust Airflow Calculator',action:'Open the airflow example',
  description:'Calculate kitchen exhaust airflow in m³/h, CFM and L/s from hood length. Replace the sample rate with the value specified for your hood.',
  caption:'Example airflow for a 2 m kitchen hood',
  question:'How much air should my hood extract?',
  steps:['Measure the length along the hood face in millimetres.','Use the exhaust rate per metre from your project specification. Check the hood listing, appliance duty and local requirements with your designer.','Check blower options at this airflow or continue in Duct Planner to size a route and estimate its pressure loss.'],
  heading:'From hood length to airflow',
  example:'Divide 2,000 mm by 1,000 to get 2 m. At an illustrative 250 litres per second per metre, the total is 500 L/s. Multiply by 3.6 for 1,800 m³/h, or about 1,059 CFM.',
  note:'This method needs a linear exhaust rate. If your hood specifies a total airflow, use that value directly in the blower calculator.',
  tip:'The example rate is for arithmetic only. Confirm capture, replacement air and fire requirements before installation.'
 },
 {
  key:'blower',slug:'blower-selection-calculator',title:'Blower Selection Calculator',action:'Open the blower example',
  description:'Compare airflow and static pressure against three S&P fan curves. Check the closest match and estimated operating point before planning a duct route.',
  caption:'Example operating point on the STXD 10 curve at 1,600 rpm',
  question:'Which blower meets my airflow?',
  steps:['Enter design airflow in m³/h or CFM and the total static pressure the fan must overcome in Pa. Include fittings, filters and discharge losses once.','Check air density. The calculator compares airflow at that pressure and checks motor capacity at the estimated operating point.','Continue in Duct Planner with the same airflow and density. The design pressure is shown for reference while the planner calculates losses for your route.'],
  heading:'Check the operating point',
  example:'For 1,800 m³/h at 100 Pa and 1.2 kg/m³, the STXD 10 at 1,600 rpm delivers about 1,880 m³/h at 100 Pa. With resistance proportional to flow squared, the curves intersect near 1,854 m³/h at 106 Pa.',
  note:'The closest match has the least surplus flow at the requested pressure. No match means none of the three curves qualifies within its published range.',
  tip:'For preliminary comparison only. Confirm current performance, electrical supply and suitability for grease or heat with the supplier before specifying a fan.'
 },
 {
  key:'area',slug:'duct-area-calculator',title:'Duct Area Calculator',action:'Calculate duct area',
  description:'Calculate sheet area in m² for a straight rectangular, square or round duct. See the unrolled blank and how seam allowance changes the material quantity.',
  caption:'Four faces of a rectangular duct laid flat with no seam allowance',
  question:'Which measurements do I need?',
  steps:['In Section, choose a sheet profile. Enter the width and height or the diameter in millimetres.','Set the total seam allowance. In Length, enter the measured straight run in metres.','Read the Sheet result in m² and check the unrolled sketch before pricing the material.'],
  heading:'400 × 250 mm duct over 5 m',
  example:'For a rectangular duct, sheet area = 2 × (width + height) × length. Using metres, 2 × (0.40 + 0.25) × 5 gives 6.50 m². A 25 mm total seam would add 0.125 m².',
  note:'For round sheet duct, multiply the diameter by π to get the circumference. Add the seam allowance in the same units before multiplying by the run length.',
  tip:'This is the sheet surface area for an open-ended straight section. Use the sizing calculator for the inside air passage. Price elbows and transitions separately.'
 },
 {
  key:'sizing',slug:'duct-sizing-calculator',title:'Duct Sizing Calculator',action:'Check a duct size',
  description:'Enter airflow in CFM or m³/h to compare air speed and suggested round duct size.',
  caption:'Air speed for two round duct diameters at the same airflow',
  question:'How do I compare diameters?',
  steps:['Enter airflow and a speed target here. Duct Planner shows the same demand in m³/h under Air.','In Section, set a round duct diameter. Read the speed and pressure loss for the sample route.','Under Airflow at demand, apply the suggested diameter to compare results. For rectangular duct, adjust width and height directly.'],
  heading:'Why is the initial speed high?',
  example:'At 750 m³/h the flow is about 0.2083 m³/s. Divide this by the cross-sectional area of a 200 mm round duct to get 6.63 m/s. The example deliberately starts above its 5 m/s target.',
  note:'The first listed round size meeting that target is 250 mm. Its area is about 0.0491 m², bringing the calculated speed to 4.24 m/s.',
  tip:'These are illustrative inputs. The speed check alone cannot establish final duct size, fan capacity or code compliance.'
 },
 {
  key:'hood',slug:'exhaust-hood-designer',title:'Exhaust Hood Designer',action:'Design a hood canopy',
  description:'Draw a wall, island or box kitchen exhaust canopy. Calculate panel dimensions, outlet cutout, sheet area and material cost from the hood measurements.',
  caption:'Wall canopy with a tapered front and a rectangular top outlet',
  question:'How do I lay out the panels?',
  steps:['Enter the lower rim length and vertical height under Hood. Select Wall, Island or Box.','Check the rim depth and top dimensions in Shape. Choose the outlet type and location under Outlet.','Compare 2D sketch and Flat panels. Review each panel and the total sheet cost before exporting.'],
  heading:'Gross sheet versus net skin',
  example:'The example wall canopy has a 2,700 × 1,200 mm rim, a 400 mm rise and a 2,100 × 800 mm top. KerfMesh calculates the front, back, two sides and roof.',
  note:'The automatic 400 × 300 mm outlet removes 0.12 m². The example shows 4.998 m² billable before the cutout and 4.878 m² net, rounded to three decimals.',
  tip:'The panels show nominal geometry. Confirm folds, fabrication allowances and exhaust requirements before cutting stock.'
 },
 {
  key:'sheet-cost',slug:'sheet-metal-cost-calculator',title:'Sheet Metal Cost Calculator',action:'Calculate sheet cost',
  description:'Estimate duct sheet cost in rupees by area or weight, including extra stock.',
  caption:'Material cost for 6.50 m² of sheet with 10% extra stock',
  question:'How do I use a supplier rate?',
  steps:['Enter a rate per square metre or kilogram and the percentage of extra stock.','Choose Per kg if the quote is weight-based. Check density in Rates and thickness in Section.','Update the duct dimensions and run length. Review Sheet, Mass and Estimate together.'],
  heading:'Cost with 10% extra stock',
  example:'The 5 m rectangular section requires 6.50 m² before waste. Adding 10% gives 7.15 m² for pricing. At ₹800 per m², the sheet costs ₹5,720.',
  note:'When buying by weight, use sheet area × thickness in metres × density in kg/m³. The example uses 0.8 mm steel at 7,850 kg/m³.',
  tip:'Rates are illustrative. Use the ductwork estimator to include a mixed pipe run, adapter and separate job charges.'
 },
 {
  key:'estimate',slug:'ductwork-estimation-software',title:'Ductwork Estimation Software',action:'Estimate a ductwork job',
  description:'Price round pipe, square duct, an adapter and labour in rupees. Add a canopy in Duct Planner.',
  caption:'A five-metre mixed run including one adapter',
  question:'How do I estimate a mixed run?',
  steps:['Open Scope with Pipe + sheet selected. Choose whether the job includes a canopy or rectangular fitting.','In Mixed run, enter the two spans, fitting takeouts and adapter price. Set the pipe and metal rates.','Check each quantity, then add labour, freight or other applicable charges and review the estimate.'],
  heading:'Where does ₹5,130 come from?',
  example:'Two metres of purchased pipe at ₹900/m cost ₹1,800. A 300 mm square duct has a 1.20 m perimeter. A 3 m section uses 3.60 m² before seam or waste.',
  note:'At ₹800/m² the sheet costs ₹2,880. Add one ₹450 adapter to the pipe and sheet for ₹5,130 before any additional charges.',
  tip:'The example uses zero takeouts, seam and waste. Replace the sample prices and allowances before sending a quotation.'
 }
]

const catalog={interior,duct}
const images={interior:['room','A furnished living room with a sofa and armchair'],duct:['duct','An exhaust hood connected to a duct with blue flanges']}
// Give each example one concrete next task even with JavaScript disabled.
const next={
 'room-3d':['2d-floor-plan-creator','Check the door swing on a 2D floor plan'],
 'plan-2d':['free-3d-room-planner','Check the same dimensions in a 3D room'],
 budget:['wardrobe-design-software','Try a different wardrobe size before pricing storage'],
 place:['3d-engine','See how KerfMesh displays a 3D model'],
 wardrobe:['virtual-furniture-placement','Try furniture placement against the opposite wall'],
 kitchen:['kitchen-exhaust-airflow-calculator','Check airflow for a specified kitchen hood'],
 exhaust:['duct-sizing-calculator','Try the round duct sizing calculator'],
 blower:['kitchen-exhaust-airflow-calculator','Calculate airflow from a hood length and specified rate'],
 area:['duct-fabrication','See how seams and folds change a flat pattern'],
 sizing:['blower-selection-calculator','Compare blower curves once you know the pressure loss'],
 hood:['kitchen-exhaust-airflow-calculator','Use the hood length to calculate exhaust airflow'],
 'sheet-cost':['duct-fabrication','Compare full-sheet layouts and offcuts'],
 estimate:['duct-fabrication','See how one fewer sheet changes the quote']
}
function relatedExample(key){
 const [slug,label]=next[key]
 return `<a class="follow" href="/${slug}/">${escapeText(label)}&nbsp;→</a>`
}
function plannerPreview(base,app){
 const [asset,alt]=images[app]
 return preview(base+'showcase/'+asset+'.webp',alt)
}
const links=(app,skip)=>`<section class="related" id="tools" aria-label="More tools">
<small>${apps[app].name}</small>
<h2>${skip?'Related tools':'Choose a tool'}</h2>
<div class="tool-grid">
${catalog[app].filter(p=>p!==skip).map(p=>`<a href="/${p.slug}/">${p.title} <span aria-hidden="true">↗</span></a>`).join('\n')}
</div>
</section>`
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const calculator=app=>`<link rel="stylesheet" href="/${app}-quick.css">
<script type="module" src="/src/addins/${app}/calculator-page.ts"></script>`
function render(app,p){
 const {name,path}=apps[app]
 const other=apps[app==='duct'?'interior':'duct']
 const url=base+p.slug+'/'
 const target='?app=kerfmesh.'+app+'&feature='+p.key
 const title=p.title+' | KerfMesh'
 const schema={'@context':'https://schema.org','@type':'WebPage',name:p.title,url,description:p.description,image:base+'showcase/'+images[app][0]+'.webp',
  isPartOf:{'@type':'WebSite',name:'KerfMesh',url:base},
  about:{'@type':'WebApplication',name:'KerfMesh '+name,applicationCategory:'DesignApplication',operatingSystem:'Web',url:base+target,featureList:[p.title]},
  breadcrumb:breadcrumb([['KerfMesh',base],[name,base+path+'/'],[p.title,url]])}
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(title)}</title>
<meta name="description" content="${escapeText(p.description)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${escapeText(title)}">
<meta property="og:description" content="${escapeText(p.description)}">
${plannerPreview(base,app)}
<meta property="og:url" content="${url}">
<link rel="stylesheet" href="/planner-guide.css">
${calculator(app)}
<script type="application/ld+json">
${JSON.stringify(schema,null,2).replaceAll('<','\\u003c')}
</script>
</head>
<body>
<header><a class="brand" href="/">KerfMesh</a><nav aria-label="Planner guides"><a href="/${path}/">${name}</a><a href="#tools">More tools</a></nav></header>
<main>
<section class="hero" data-${app==='duct'?'quick':'interior'}="${p.key}">
<div>
<small>KerfMesh / ${name}</small>
<h1>${escapeText(p.title)}</h1>
<p>${escapeText(p.description)}</p>
<a class="cta" href="/${escapeText(target)}">${escapeText(p.action)} <span aria-hidden="true">↗</span></a>
</div>
<figure>
${diagram(p.key,escapeText(p.caption))}
<figcaption>${escapeText(p.caption)}</figcaption>
</figure>
</section>
<article id="example">
<div><small>Getting started</small><h2>${escapeText(p.question)}</h2>
<ol>${p.steps.map(s=>'<li>'+escapeText(s)+'</li>').join('\n')}</ol></div>
<aside><small>Worked example</small><h2>${escapeText(p.heading)}</h2>
<p>${escapeText(p.example)}</p><p>${escapeText(p.note)}</p>
${relatedExample(p.key)}
${p.key==='blower'?'<a href="https://www.solerpalau-usa.com/documents/Catalog/cat-stxd-stxde.pdf">S&amp;P STXD catalogue · March 2022, pp. 11–12 (PDF)</a>':''}</aside>
</article>
<p>${escapeText(p.tip)}</p>
<a class="again" href="/${escapeText(target)}">Open this example in ${name} →</a>
${links(app,p)}
</main>
<footer><a class="brand" href="/">KerfMesh</a><a href="/${other.path}/">${other.name}</a><a href="/privacy">Privacy</a></footer>
</body>
</html>
`
}
const paths=['','duct-planner/','interior-designer/',...guidePaths]
const check=process.argv.includes('--check')
function emit(path,content){
 const file='public/'+path
 if(check){
  if(readFileSync(file,'utf8')!==content)throw Error('Run node scripts/feature-pages.mjs to update '+file)
 }else{
  mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true})
  writeFileSync(file,content)
 }
}
for(const [app,list] of Object.entries(catalog)){
 const hub=apps[app].path+'/index.html'
 const current=readFileSync('public/'+hub,'utf8')
 const html=current.replace(/<section class="related" id="tools"[\s\S]*?<\/section>\n/,'')
 if(!html.includes('</main>'))throw Error('Missing guide main element')
 const intro=html.replace(/<!-- preview -->[\s\S]*?<!-- end preview -->/,
  '<!-- preview -->\n'+plannerPreview(base,app)+'\n<!-- end preview -->')
  .replace(/(<script type="application\/ld\+json">)([^<]+)/,(_,tag,raw)=>{
   const data=JSON.parse(raw)
   data.image=base+'showcase/'+images[app][0]+'.webp'
   data.breadcrumb=breadcrumb([['KerfMesh',base],[apps[app].name,base+apps[app].path+'/']])
   return tag+'\n'+JSON.stringify(data,null,2)+'\n'
  })
 emit(hub,intro.replace('</main>',links(app)+'\n</main>'))
 for(const p of list){
  paths.push(p.slug+'/')
  emit(p.slug+'/index.html',render(app,p))
 }
}
guides(emit,base)
emit('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(p=>'  <url><loc>'+base+p+'</loc></url>').join('\n')}
</urlset>
`)
