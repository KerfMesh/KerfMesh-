import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const digest=content=>createHash('sha256').update(content).digest('base64')
export function offline(shell,body){
 const style=shell.match(/<style>([^]*?)<\/style>/)[1]
 const policy="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-"+digest(body)+"'; style-src 'sha256-"+digest(style)+"'"
 return shell.replace('<title>','<meta http-equiv="Content-Security-Policy" content="'+policy+'"><title>')
  .replace('<!--program-->',()=>'<script>'+body+'</script>')
}
export function audit(files){
 const sizes={}
 for(const [name,text] of Object.entries(files)){
  const bytes=Buffer.byteLength(text),gzip=gzipSync(text).length
  assert.ok(bytes<=32768&&gzip<=12288,name+' exceeds offline budget')
  sizes[name]={bytes,gzip,sha256:digest(text)}
  if(!/^(2d|3d|hybrid)\.html$/.test(name))continue
  assert.doesNotMatch(text,/\b(?:fetch|eval|WebSocket|Function|XMLHttpRequest|sendBeacon)\s*\(|\.innerHTML\s*=|\son\w+=["']/)
  const policy=text.match(/Content-Security-Policy" content="([^"]+)"/)[1]
  for(const tag of ['script','style']){
   const contents=[...text.matchAll(new RegExp('<'+tag+'>([^]*?)</'+tag+'>','g'))]
   assert.equal(contents.length,1)
   assert.ok(policy.includes(tag+"-src 'sha256-"+digest(contents[0][1])+"'"))
  }
  assert.ok(policy.includes("default-src 'none'"))
  assert.match(text,/aria-describedby="size"/)
  assert.match(text,/role="status"/)
  assert.equal(text.match(/required aria-describedby="range status"/g)?.length,2)
  assert.match(text,/:focus-visible/)
 }
 return sizes
}
