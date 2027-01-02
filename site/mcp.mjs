// Stateless Streamable HTTP. The public endpoint only exposes the calculator. This path never receives
// a DB, provider credentials, cookies for identity, or an asset-fetch capability.
const mcpVersion='2026-07-28'
const mcpLegacy=['2025-11-25','2025-06-18','2025-03-26']
const mcpIcons=[{src:'https://kerfmesh.com/apple-touch-icon.png?v=k3d3',mimeType:'image/png',sizes:['180x180']}]
const mcpInfo={icons:mcpIcons,name:'kerfmesh-duct',title:'KerfMesh Duct Planner',version:'0.27.2'}
const mcpCapabilities={tools:{},resources:{},extensions:{'io.modelcontextprotocol/ui':{}}}
const mcpResource={icons:mcpIcons,uri:'ui://widget/kerfmesh-duct-v4.html',name:'Interactive duct layout',
 mimeType:'text/html;profile=mcp-app',description:'Orbit the route, inspect dimensions and open a new editable KerfMesh study.'}
const mcpMeta={ui:{domain:'https://kerfmesh.com',prefersBorder:true,
 csp:{connectDomains:[],resourceDomains:[],frameDomains:[],redirectDomains:['https://kerfmesh.com']}},
 'openai/widgetCSP':{connect_domains:[],resource_domains:[],redirect_domains:['https://kerfmesh.com']}}
const mcpName='preview_duct_route'
function mcpDefinition({inputSchema,outputSchema},guest){
 const auth=guest?{securitySchemes:[{type:'noauth'}]}:{}
 return {icons:mcpIcons,name:mcpName,title:'Preview a 3D duct route',
  description:'Create a preliminary 3D Duct Planner layout from measured indoor spans, with an optional rooftop blower connection. Returns centreline length, air speed and a link to edit a fresh draft. Ask for missing span lengths. Defaults to a 400 × 250 mm rectangular section, 750 m³/h and an estimated room. No saving or equipment certification.',
  inputSchema,outputSchema,...auth,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true},
  _meta:{...auth,ui:{resourceUri:mcpResource.uri},'openai/outputTemplate':mcpResource.uri,
   'openai/toolInvocation/invoking':'Checking the duct route…','openai/toolInvocation/invoked':'Duct preview ready'}}
}
const mcpHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
function mcpError(id,code,message,status=200,data){
 return Response.json({jsonrpc:'2.0',id,error:{code,message,data}},{status,headers:mcpHeaders})
}
async function mcpBody(request){
 const limit=16384
 if(Number(request.headers.get('content-length'))>limit)throw RangeError()
 if(!request.body)throw SyntaxError()
 const reader=request.body.getReader(),bytes=new Uint8Array(limit)
 let pos=0
 try{
  for(;;){
   const {value,done}=await reader.read()
   if(done)break
   if(pos+value.length>limit){void reader.cancel();throw RangeError()}
   bytes.set(value,pos);pos+=value.length
  }
 }finally{reader.releaseLock()}
 return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,pos)))
}
function mcpCheck(h,id,method,params){
 const header=h.get('MCP-Protocol-Version'),body=params._meta?.['io.modelcontextprotocol/protocolVersion']
 const version=body??header
 const named=method==='tools/call'||method==='prompts/get'?params.name:method==='resources/read'?params.uri:undefined
 let name=h.get('Mcp-Name')
 if(name?.startsWith('=?base64?')&&name.endsWith('?=')){
  try{name=atob(name.slice(9,-2))}catch{name=''}
 }
 if((header&&body&&header!==body)||(h.has('Mcp-Method')&&h.get('Mcp-Method')!==method)||
    (name!==null&&name!==named))return mcpError(id,-32020,'Header mismatch',400)
 if(version&&version!==mcpVersion&&!mcpLegacy.includes(version))
  return mcpError(id,-32022,'Unsupported protocol version',400,{requested:version,supported:[mcpVersion,...mcpLegacy]})
}
function mcpDispatch(id,method,params,plugin,guest){
 const ok=result=>Response.json({jsonrpc:'2.0',id,result},{headers:mcpHeaders})
 switch(method){
  case 'server/discover':return ok({supportedVersions:[mcpVersion],capabilities:mcpCapabilities,serverInfo:mcpInfo})
  case 'initialize':return ok({protocolVersion:mcpLegacy.includes(params.protocolVersion)?params.protocolVersion:mcpLegacy[0],
   capabilities:mcpCapabilities,serverInfo:mcpInfo})
  case 'ping':return ok({})
  case 'resources/templates/list':return ok({resourceTemplates:[]})
  case 'resources/list':return ok({resources:[{...mcpResource,_meta:mcpMeta}]})
  case 'resources/read':
   if(params.uri!==mcpResource.uri&&!['ui://widget/kerfmesh-duct-v2.html','ui://widget/kerfmesh-duct-v3.html'].includes(params.uri))return mcpError(id,-32002,'Unknown resource')
   return ok({contents:[{uri:params.uri,mimeType:mcpResource.mimeType,text:plugin.html,_meta:mcpMeta}]})
  case 'tools/list':return ok({tools:[mcpDefinition(plugin,guest)]})
  case 'tools/call':
   if(params.name!==mcpName)return mcpError(id,-32602,'Unknown tool')
   try{return ok(plugin.preview(params.arguments))}
   catch(error){
    const text=error?.constructor===Error?error.message:'Check the duct measurements and route.'
    return ok({isError:true,content:[{type:'text',text}]})
   }
  default:return mcpError(id,-32601,'Method not found')
 }
}
// The deployment build injects the isolated Vite bundle and offline widget once.
const mcpBundle=/*DUCT_PLUGIN*/null
export async function ductMcp(request,plugin=mcpBundle){
 const h=request.headers,origin=h.get('Origin')
 if(origin&&![new URL(request.url).origin,'https://chatgpt.com','https://kerfmesh.com'].includes(origin))
  return mcpError(null,-32600,'Invalid origin',403)
 if(request.method!=='POST')return new Response(null,{status:405,headers:{...mcpHeaders,Allow:'POST'}})
 if(!/^application\/json(?:\s*;|$)/i.test(h.get('content-type')??''))return mcpError(null,-32600,'Expected JSON',415)
 let rpc
 try{rpc=await mcpBody(request)}catch(e){
  return e instanceof RangeError?mcpError(null,-32600,'Request too large',413):mcpError(null,-32700,'Parse error',400)
 }
 if(rpc?.jsonrpc!=='2.0'||typeof rpc.method!=='string')return mcpError(null,-32600,'Invalid request',400)
 const {id,method,params={}}=rpc
 if(id===undefined&&method.startsWith('notifications/'))return new Response(null,{status:202,headers:mcpHeaders})
 if(!Number.isSafeInteger(id)&&typeof id!=='string')return mcpError(null,-32600,'Invalid request ID',400)
 if(!params||typeof params!=='object'||Array.isArray(params))return mcpError(id,-32602,'Invalid params')
 const error=mcpCheck(h,id,method,params)
 if(error)return error
 if(!plugin)return mcpError(id,-32603,'Duct preview unavailable',503)
 return mcpDispatch(id,method,params,plugin,new URL(request.url).pathname==='/api/duct-mcp')
}
