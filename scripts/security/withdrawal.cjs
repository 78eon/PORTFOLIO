require('../qa/environment.cjs').verify()
const base=process.env.QA_BASE_URL||'http://localhost:3199'
const assert=require('node:assert/strict')
const db=require('../../lib/db').default
const {makeToken,revokeSession}=require('../../lib/authGuard')
const {contentRoute}=require('../../lib/evidence/contentRoute')
if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('Disposable local database required')
;(async()=>{
 const token=await makeToken();const ids=[]
 try {
  for(const kind of ['notes','writeups'])for(const operation of ['PATCH','DELETE']){
   const slug='withdrawal-'+operation.toLowerCase()+'-'+Date.now()
   const sql=kind==='notes'?"INSERT INTO notes(title,slug,category,published) VALUES('Withdrawal fixture',$1,'Other',true) RETURNING id":"INSERT INTO writeups(title,slug,category,published,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation) VALUES('Withdrawal fixture',$1,'Other',true,CURRENT_DATE,'overview','attack','steps','mitigation') RETURNING id"
   const {rows}=await db.query(sql,[slug])
   const id=rows[0].id;ids.push([kind,id])
   assert.equal((await fetch((base+'/')+kind+'/'+slug)).status,200)
   const req={method:operation,query:{id},body:operation==='PATCH'?{published:false}:{},headers:{host:new URL(base).host,origin:base,'content-type':'application/json'},socket:{remoteAddress:'127.0.0.1'},cookies:{admin_session:token}}
   let revalidationCalls=0
   const res={code:200,setHeader(){},status(c){this.code=c;return this},json(body){this.body=body;return this},end(){},async revalidate(){revalidationCalls++;throw Error('Injected regeneration failure')}}
   await contentRoute(kind)(req,res)
   assert.equal(res.code,operation==='PATCH'?200:204)
   const api=(await fetch((base+'/api/')+kind+'/'+id)).status
   const html=(await fetch((base+'/')+kind+'/'+slug)).status
   assert.equal(api,404)
   assert.equal(html,process.env.EXPECT_STALE==='1'?200:404)
   console.log(JSON.stringify({kind,operation,api,html,failedRevalidationInjected:true,revalidationCalls,stale:html===200}))
  }
 }finally{
  for(const [kind,id] of ids)await db.query(`DELETE FROM ${kind} WHERE id=$1`,[id])
  await revokeSession({cookies:{admin_session:token}});await db.end()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
