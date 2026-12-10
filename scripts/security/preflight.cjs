require('../qa/environment.cjs').verify()
const fs=require('node:fs'),path=require('node:path')
async function preflight(target){
 const {Pool}=require('pg'),owned=target instanceof Pool,client=owned?await target.connect():target
 try{
  const results=await client.query(fs.readFileSync(path.resolve(__dirname,'../../db/preflight_006.sql'),'utf8'))
  return results.filter(result=>result.rows?.length).map(result=>result.rows)
 }catch(error){try{await client.query('ROLLBACK')}catch{};throw error}
 finally{if(owned)client.release()}
}
module.exports={preflight}
if(require.main===module){
 if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('CLI restricted to disposable local QA; use reviewed SQL manually for authorized preflight')
 const {Pool}=require('pg'),db=new Pool({connectionString:process.env.DATABASE_URL})
 ;(async()=>{const client=await db.connect();try{console.log(JSON.stringify(await preflight(client),null,2))}finally{client.release();await db.end()}})().catch(e=>{console.error(e.message);process.exitCode=1})
}
