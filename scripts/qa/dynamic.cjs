const assert=require('node:assert/strict')
require('./environment.cjs').verify()
;(async()=>{
 const base=process.env.QA_BASE_URL,checks=[]
 for(const route of ['/','/notes','/privacy','/login','/missing-security-probe']){
  const res=await fetch(base+route),h=res.headers,body=await res.text()
  assert.equal(h.get('x-content-type-options'),'nosniff');assert.equal(h.get('x-frame-options'),'DENY')
  assert.match(h.get('content-security-policy'),/object-src 'none'/);assert.doesNotMatch(h.get('content-security-policy'),/script-src[^;]*unsafe-(inline|eval)/)
  assert.ok(!h.get('x-powered-by'));assert.doesNotMatch(body,/postgres:\/\/|SESSION_SECRET=|CLOUDINARY_API_SECRET=|stack trace/)
  checks.push(route)
 }
 console.log(JSON.stringify({checks:checks.length,scope:'Passive local header/error smoke, not a general DAST vulnerability scan',routes:checks}))
})().catch(error=>{console.error(error);process.exitCode=1})
