require('../qa/environment.cjs').verify()
const { Pool } = require('pg'), { execFileSync } = require('node:child_process')
const { safeTarget } = require('../db/migrate.cjs')
const pool=new Pool({connectionString:safeTarget()})
;(async()=>{
 let id
 try{
  id=(await pool.query("INSERT INTO writeups(title,slug,category,published,lab_date,overview,attack_vector,exploitation_walkthrough,mitigation) VALUES('Synthetic WebGL fixture',$1,'Web',true,CURRENT_DATE,'Synthetic','Synthetic','Synthetic','Synthetic') RETURNING id",['s04-webgl-'+Date.now()])).rows[0].id
  execFileSync(process.execPath,['scripts/qa/cyber-explorer.cjs'],{stdio:'inherit',env:{...process.env,QA_BASE_URL:process.env.QA_BASE_URL||'http://localhost:3199'}})
 }finally{if(id)await pool.query('DELETE FROM writeups WHERE id=$1',[id]);await pool.end()}
})().catch(()=>{console.error('Local WebGL fixture suite failed');process.exitCode=1})
