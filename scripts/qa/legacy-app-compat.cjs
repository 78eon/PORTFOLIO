// Execute the exact previous public application modules against owned schema010.
require('./environment.cjs').verify()
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process')
const root=process.cwd(),dir=fs.mkdtempSync(path.join(os.tmpdir(),'neon-rollback-'))
try{
 const archive=execFileSync('git',['archive','988b1707fca919db56faa7bf71b39d8521aa5aeb'],{maxBuffer:30*1024*1024})
 execFileSync('tar',['-x','-C',dir],{input:archive})
 fs.symlinkSync(path.join(root,'node_modules'),path.join(dir,'node_modules'),'dir')
 const source=`import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const db=require('./lib/db.js').default
const {publicReport,saveReport}=require('./server/reportRepository.js')
const {publicRecord}=require('./lib/content/public.js')
const {saveContent}=require('./server/contentRepository.js')
const reportRoute=require('./pages/api/reports/[id].js').default
let report,note,created;const checks=[]
function res(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(x){this.body=x;return this},end(){return this}}}
try{
 report=(await db.query("INSERT INTO reports(title,slug,report_type,classification,public_title,public_summary,published,ecosystem_ids,public_ecosystem_ids) VALUES('Synthetic old-app working','old-app-'||gen_random_uuid()::text,'security-audit','public','Synthetic old-app public edition','Synthetic only',true,ARRAY['tiger'],ARRAY['bee']) RETURNING *")).rows[0]
 const dto=publicReport(report);assert.ok(!Object.hasOwn(dto,'ecosystem_ids')&&!Object.hasOwn(dto,'public_ecosystem_ids'));assert.ok(!JSON.stringify(dto).includes('tiger'));checks.push('old publicReport excludes both new arrays')
 const out=res();await reportRoute({method:'GET',query:{id:report.id},headers:{host:'localhost:3199'},cookies:{}},out);assert.equal(out.statusCode,200);assert.ok(!Object.hasOwn(out.body,'ecosystem_ids')&&!JSON.stringify(out.body).includes('tiger'));checks.push('actual old public API on schema010 does not leak private classifications')
 await saveReport({revision:report.revision,title:'Synthetic old-app update',security_reviewed:true},report.id);const current=(await db.query('SELECT ecosystem_ids,public_ecosystem_ids FROM reports WHERE id=$1',[report.id])).rows[0];assert.deepEqual(current,{ecosystem_ids:['tiger'],public_ecosystem_ids:['bee']});checks.push('old report save preserves private/public classifications')
 note=(await db.query("INSERT INTO notes(title,slug,published,ecosystem_ids) VALUES('Synthetic old note','old-note-'||gen_random_uuid()::text,true,ARRAY['owl']) RETURNING *")).rows[0];assert.ok(!Object.hasOwn(publicRecord(note),'ecosystem_ids'));checks.push('old note projection excludes unknown columns')
 const client=await db.connect();try{await client.query('BEGIN');await saveContent(client,'notes',{...note,title:'Synthetic previous app edit'},{id:note.id,creating:false,explicitSlug:true});created=await saveContent(client,'notes',{title:'Synthetic previous app create',slug:'old-create-'+Date.now(),note_date:'2026-12-12',category:'Other',published:false,refs:[],tools_used:[],evidence_ids:[]},{creating:true,explicitSlug:true});await client.query('COMMIT')}catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
 assert.deepEqual((await db.query('SELECT ecosystem_ids FROM notes WHERE id=$1',[note.id])).rows[0].ecosystem_ids,['owl']);assert.deepEqual(created.ecosystem_ids,[]);checks.push('old content save preserves selection and old create defaults unclassified')
 fs.mkdirSync(process.env.QA_RELEASE_ROOT+'/.qa/results',{recursive:true});fs.writeFileSync(process.env.QA_RELEASE_ROOT+'/.qa/results/legacy-application-checks.json',JSON.stringify({passed:true,previous_application:'988b1707fca919db56faa7bf71b39d8521aa5aeb',schema:'010',checks,real_disposable_postgres:true},null,2));console.log('Previous application/schema010 compatibility:',checks.length,'checks passed')
}finally{for(const [table,row]of [['reports',report],['notes',note],['notes',created]])if(row)await db.query('DELETE FROM '+table+' WHERE id=$1',[row.id]);await db.end()}
`
 fs.writeFileSync(path.join(dir,'verify-rollback.mjs'),source)
 execFileSync(process.execPath,[path.join(root,'node_modules/tsx/dist/cli.mjs'),'--tsconfig',path.join(dir,'jsconfig.json'),path.join(dir,'verify-rollback.mjs')],{cwd:dir,env:{...process.env,QA_RELEASE_ROOT:root},stdio:'inherit'})
}finally{fs.rmSync(dir,{recursive:true,force:true})}
