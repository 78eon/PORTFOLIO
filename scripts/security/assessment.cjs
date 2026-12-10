require('../qa/environment.cjs').verify()
const assert=require('node:assert/strict'),fs=require('node:fs'),{Client}=require('pg')
const db=require('../../lib/db').default,{saveReport}=require('../../server/reportRepository')
const mode=process.env.QA_ASSESSMENT_PHASE||'after',evidence={phase:mode,checks:[]}
;(async()=>{
 let lab,report
 try{
  lab=(await db.query("INSERT INTO writeups(title,slug,lab_date,category,overview,attack_vector,exploitation_walkthrough,mitigation,published) VALUES('Synthetic relation','independent-relation',CURRENT_DATE,'Other','o','a','e','m',true) RETURNING id")).rows[0].id
  report=await saveReport({title:'Private sentinel assessment',report_type:'security-audit',classification:'public',public_title:'Synthetic public edition',related_writeups:[lab],published:true,security_reviewed:true})
  await db.query('DELETE FROM writeups WHERE id=$1',[lab]);lab=null
  let failure
  try{await saveReport({revision:1,published:false},report.id)}catch(e){failure=e}
  const published=(await db.query('SELECT published FROM reports WHERE id=$1',[report.id])).rows[0].published
  if(mode==='before'){assert.equal(failure?.status,400);assert.equal(published,true);evidence.checks.push({finding:'SEC-017',reproduced:true,impact:'Deleted related lab blocks withdrawal; report stays public'})}
  else {assert.equal(failure,undefined);assert.equal(published,false);evidence.checks.push({finding:'SEC-017',retest:'pass'})}
  const tls=new Client({connectionString:'postgresql://synthetic@localhost/unused?sslmode=no-verify',ssl:{rejectUnauthorized:true}}).connectionParameters.ssl
  if(mode==='before'){assert.equal(tls.rejectUnauthorized,false);evidence.checks.push({finding:'SEC-018',reproduced:true,impact:'URL TLS options override intended verification in pg'})}
  else {
   const {connectionOptions}=require('../../lib/databaseConfig')
   assert.throws(()=>connectionOptions({NODE_ENV:'production',DATABASE_URL:'postgresql://synthetic@localhost/unused?sslmode=no-verify'}))
   assert.equal(new Client(connectionOptions({NODE_ENV:'production',DATABASE_URL:'postgresql://synthetic@localhost/unused?sslmode=verify-full'})).connectionParameters.ssl.rejectUnauthorized,true)
   evidence.checks.push({finding:'SEC-018',retest:'pass'})
  }
 }finally{if(report)await db.query('DELETE FROM reports WHERE id=$1',[report.id]);if(lab)await db.query('DELETE FROM writeups WHERE id=$1',[lab]);await db.end();fs.writeFileSync('.qa/results/independent-'+mode+'.json',JSON.stringify(evidence,null,2)+'\n')}
})().catch(e=>{console.error(e);process.exitCode=1})
