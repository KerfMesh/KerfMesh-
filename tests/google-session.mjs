// Real signature checks with a local issuer fixture. No network or customer data.
import assert from 'node:assert/strict'
import {createHash,generateKeyPairSync,sign} from 'node:crypto'
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
export const googleClient='123456789-fixture.apps.googleusercontent.com'
export const googleId=sub=>'gis:'+createHash('sha256').update(googleClient+'\n'+sub).digest('hex')
export function googleKeys(t){
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]})
 })
}
export function googleCookie(sub,email='reader@example.org',name='Reader'){
 const now=Math.floor(Date.now()/1000)
 const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url')
 const payload=encode({alg:'RS256',kid:'test'})+'.'+encode({iss:'https://accounts.google.com',
  sub,iat:now,exp:now+3600,aud:googleClient,nonce:crypto.randomUUID(),email,email_verified:true,name})
 return '__Host-km-google='+payload+'.'+sign('sha256',Buffer.from(payload),privateKey).toString('base64url')
}
