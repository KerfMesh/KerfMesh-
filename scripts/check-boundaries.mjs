import ts from 'typescript'
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs'
import {dirname,join,normalize} from 'node:path'
import {parse} from 'svelte/compiler'

const read=p=>readFileSync(p,'utf8')
const limits={},errors=[],imports=new Set()
const sourcePaths=readdirSync('src',{recursive:true}).filter(n=>/\.(ts|svelte)$/.test(n)).sort()
const file='scripts/release-baseline.json'
const baseline=existsSync(file)?JSON.parse(read(file)):{limits:{},api:{}}
function dependency(path,spec){
 const [layer,pkg]=path.split('/')
 if(!spec.startsWith('.')){
  const renderer=path==='addins/interior/render.worker.ts'&&['three','three/examples/jsm/geometries/RoundedBoxGeometry.js'].includes(spec)
  if(layer==='addins'&&!renderer&&!/^svelte(\/|$)/.test(spec))errors.push(path+' unreviewed dependency '+spec)
  if(['lib','platform','sdk'].includes(layer)&&spec==='svelte'&&!path.startsWith('sdk/ui/'))errors.push(path+' framework dependency')
  return
 }
 const to=normalize(join(dirname(path),spec)).replaceAll('\\','/')
 const [dest,name]=to.split('/')
 if(dest==='..'||dest==='addins'&&(layer!=='addins'||pkg!==name)||
   layer==='addins'&&!['sdk','addins'].includes(dest)||
   ['sdk','platform','lib'].includes(layer)&&!['sdk','platform','lib'].includes(dest))
  errors.push(path+' private import '+spec)
 if(layer==='addins'&&dest==='sdk')imports.add(to)
}
function inspect(path,raw){
 let source=raw
 if(path.endsWith('.svelte')){
  const ast=parse(raw,{modern:true})
  source=[ast.module,ast.instance].map(s=>s?raw.slice(s.content.start,s.content.end):'').join('\n')
 }
 const tree=ts.createSourceFile(path,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS)
 const lines=raw.trimEnd().split('\n').length
 let maximum=1
 function walk(n,fn){
  if(ts.isFunctionLike(n)&&n.body)fn={score:1}
  if(ts.isIfStatement(n)||ts.isIterationStatement(n,false)||ts.isCaseClause(n)||ts.isCatchClause(n)||ts.isConditionalExpression(n)||
    ts.isBinaryExpression(n)&&[ts.SyntaxKind.AmpersandAmpersandToken,ts.SyntaxKind.BarBarToken,ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind))
   maximum=Math.max(maximum,++fn.score)
  if((ts.isImportDeclaration(n)||ts.isExportDeclaration(n))&&n.moduleSpecifier)dependency(path,n.moduleSpecifier.text)
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='require')errors.push(path+' use static ESM imports')
  if(ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword){
   if(ts.isStringLiteral(n.arguments[0]))dependency(path,n.arguments[0].text)
   else errors.push(path+' unbounded dynamic import')
  }
  ts.forEachChild(n,c=>walk(c,fn))
 }
 walk(tree,{score:1})
 if(lines>300||maximum>10)limits[path]={lines:Math.max(300,lines),complexity:Math.max(10,maximum)}
 const cap=baseline.limits[path]
 if(lines>(cap?.lines??300)||maximum>(cap?.complexity??10))errors.push(path+' lines '+lines+', complexity '+maximum)
}
for(const path of sourcePaths)inspect(path.replaceAll('\\','/'),read(join('src',path)))
const api={}
const entry=['sdk/assembly-motion','sdk/assembly','sdk/environment','sdk/public-v1','sdk/studio','sdk/engineering','sdk/index','sdk/documents','sdk/dynamics','sdk/extensions','sdk/sheet','sdk/placement','sdk/project-cost','sdk/mechanism','sdk/loads','sdk/profile','sdk/turn','sdk/panels','sdk/beam-report','sdk/beam-worker','sdk/floor','sdk/support','sdk/room-exchange','sdk/lanes','sdk/airflow','sdk/studies','sdk/member','sdk/apertures','sdk/survey','sdk/building','sdk/scan-accuracy','sdk/panel-planner']
const program=ts.createProgram(entry.map(p=>'src/'+p+'.ts'),{target:ts.ScriptTarget.ES2022,moduleResolution:ts.ModuleResolutionKind.Bundler,noLib:true,types:[]})
const checker=program.getTypeChecker()
for(const path of entry){
 const symbol=checker.getSymbolAtLocation(program.getSourceFile('src/'+path+'.ts'))
 api[path]=checker.getExportsOfModule(symbol).map(s=>s.name).sort()
 for(const name of baseline.api[path]??[])if(!api[path].includes(name))errors.push(path+' removed export '+name)
}
for(const path of imports)if(baseline.imports&&!baseline.imports.includes(path))errors.push('Undeclared SDK subpath '+path)
for(const name of existsSync('src/addins')?readdirSync('src/addins'):[]){
 const dir='src/addins/'+name
 const pkg=JSON.parse(read(dir+'/package.json'))
 const manifest=read(dir+'/manifest.ts')
 if(!/^\d+\.\d+\.\d+$/.test(pkg.version)||!manifest.match(/version:\s*['"]([^'"]+)/)?.[1]||
    manifest.match(/version:\s*['"]([^'"]+)/)[1]!==pkg.version||
    pkg.exports?.['.']!=='./entry.ts'||pkg.exports?.['./manifest']!=='./manifest.ts'||!existsSync(dir+'/entry.ts'))
  errors.push('Package mismatch '+name)
}
if(process.argv.includes('--record')){
 writeFileSync(file,JSON.stringify({limits,api,imports:[...imports].sort()},null,2)+'\n')
}else if(errors.length){console.error(errors.join('\n'));process.exitCode=1}
else console.log('Checked '+sourcePaths.length+' sources, '+entry.length+' SDK entries and add-in manifests')
