require('../qa/environment.cjs').verify()
const assert=require('node:assert/strict')
if(process.env.QA_DISPOSABLE!=='1') throw new Error('Disposable local QA only')
const base='http://127.0.0.1:3200'
;(async()=>{
 const anon=await fetch(base+'/admin',{redirect:'manual'})
 assert.equal(anon.status,307);assert.ok(anon.headers.get('location').includes('/login'))
 const login=await fetch(base+'/api/auth/check',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({password:'disposable-test-password'})})
 assert.equal(login.status,200)
 const cookie=login.headers.get('set-cookie').split(';')[0]
 const page=await fetch(base+'/admin',{headers:{Cookie:cookie}})
 assert.equal(page.status,200)
 const logout=await fetch(base+'/api/auth/logout',{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'application/json'},body:'{}'})
 assert.equal(logout.status,200)
 const replay=await fetch(base+'/api/admin/evidence',{headers:{Cookie:cookie}})
 assert.equal(replay.status,401)
 console.log('PASS: default /admin redirects anonymous visitors, valid login opens dashboard, logout invalidates replay; local development mode')
})().catch(e=>{console.error(e);process.exitCode=1})
