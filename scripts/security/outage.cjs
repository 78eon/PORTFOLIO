const qaState=require('../qa/environment.cjs').verify()
const assert=require('node:assert/strict'),fs=require('node:fs')
const base=qaState.base,fixture=require('node:path').join(require('../qa/private-files.cjs').privateDirectory(qaState.state,'outage'),'outage.json')
if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('Disposable local QA only')
;(async()=>{
 const mode=process.argv[2]
 if(mode==='prepare'){
  const db=require('../../lib/db').default,{makeToken}=require('../../lib/authGuard')
  try{
   const rows=[]
   for(const kind of ['notes','writeups','reports']){
    const slug='outage-'+kind+'-'+Date.now()
    const sql=kind==='reports'?"INSERT INTO reports(title,slug,report_type,classification,public_title,published) VALUES('Private outage fixture',$1,'technical-assessment','public','Outage synthetic marker',true) RETURNING id":kind==='notes'?"INSERT INTO notes(title,slug,category,published) VALUES('Outage synthetic marker',$1,'Other',true) RETURNING id":"INSERT INTO writeups(title,slug,category,published,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation) VALUES('Outage synthetic marker',$1,'Other',true,CURRENT_DATE,'o','a','e','m') RETURNING id"
    const row=(await db.query(sql,[slug])).rows[0];rows.push({kind,slug,id:row.id})
    assert.equal((await fetch(`${base}/${kind}/${slug}`)).status,200)
   }
   fs.writeFileSync(fixture,JSON.stringify({rows,token:await makeToken()}),{flag:'wx',mode:0o600})
   console.log('PASS: synthetic published pages primed before disposable DB outage')
  }finally{await db.end()}
 }else if(mode==='verify'){
  const {rows,token}=JSON.parse(require('../qa/private-files.cjs').readPrivateFile(fixture));let count=0
  for(const route of ['/','/notes','/labs','/reports','/api/search','/api/reports',...rows.map(r=>`/${r.kind}/${r.slug}`),'/api/notes',...rows.map(r=>`/api/${r.kind}/${r.id}`),'/api/admin/evidence']){
   const res=await fetch(base+route,{headers:{Cookie:`admin_session=${token}`}})
   assert.equal(res.status,503,route);assert.match(res.headers.get('cache-control'),/no-store/)
   assert.doesNotMatch(await res.text(),/Outage synthetic marker|postgres:\/\/|password=|stack trace/);count++
  }
  for(const [route,body] of [['/api/auth/check',{password:'disposable-test-password'}],['/api/contact',{name:'Synthetic outage',email:'outage@example.invalid',message:'Synthetic outage fixture'}]]){
   const res=await fetch(base+route,{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)})
   assert.equal(res.status,503,route);assert.match(res.headers.get('cache-control'),/no-store/);assert.doesNotMatch(await res.text(),/postgres:\/\/|SESSION_SECRET|stack trace/);count++
  }
  console.log(`PASS: ${count} primed public/API/authenticated requests fail closed with 503/no-store during real PostgreSQL shutdown; process remains alive`)
 }else if(mode==='recover'){
  const db=require('../../lib/db').default,{revokeSession}=require('../../lib/authGuard'),{rows,token}=JSON.parse(require('../qa/private-files.cjs').readPrivateFile(fixture))
  try{
   for(const row of rows){assert.equal((await fetch(`${base}/${row.kind}/${row.slug}`)).status,200);await db.query(`DELETE FROM ${row.kind} WHERE id=$1`,[row.id])}
   await revokeSession({cookies:{admin_session:token}});fs.unlinkSync(fixture)
   console.log('PASS: pages recover after database restart; only synthetic fixtures/session removed')
  }finally{await db.end()}
 }else throw Error('Use prepare, verify, or recover')
})().catch(e=>{console.error(e);process.exitCode=1})
