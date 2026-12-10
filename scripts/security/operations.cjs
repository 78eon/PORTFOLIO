require('../qa/environment.cjs').verify()
const test = require('node:test'), assert = require('node:assert/strict')
const { Pool } = require('pg'), fs = require('node:fs'), os = require('node:os'), path = require('node:path')
const { execFileSync } = require('node:child_process')
const { migrate, safeTarget } = require('../db/migrate.cjs')
const { maintenance, settings } = require('../db/maintenance.cjs')
const { securityLog } = require('../../lib/securityLog')
const auth = require('../../lib/authGuard'), db = require('../../lib/db').default
const handler = require('../../pages/api/admin/messages/[id]').default
const url = new URL(safeTarget()), name = 'neon_security_ops_' + Date.now()
url.pathname = '/postgres'
const admin = new Pool({ connectionString: url.href })
let pool
function response() { return { statusCode:200, headers:{},setHeader(k,v){this.headers[k]=v},getHeader(k){return this.headers[k]},status(c){this.statusCode=c;return this},json(x){this.body=x;return this},end(){return this} } }
function request(id, token, method='DELETE',body) { return { method, body, query:{id},cookies:{admin_session:token},headers:{host:'localhost:3199',origin:'http://localhost:3199','content-type':'application/json'} } }
test('database operations, lifecycle, privacy logging and recovery',async t=>{
 let originalQuery, token, temp, restoreName
 try {
  await admin.query(`CREATE DATABASE ${name}`);url.pathname='/'+name
  pool = new Pool({connectionString:url.href,max:3})
  await t.test('fresh migration, status, repeat and history checksums',async()=>{
   assert.equal((await migrate(pool,{status:true})).filter(x=>!x.applied).length,10)
   await migrate(pool);assert.ok((await migrate(pool,{status:true})).every(x=>x.applied))
   await migrate(pool);assert.equal((await pool.query('SELECT count(*)::int n FROM schema_migrations')).rows[0].n,10)
  })
  await t.test('changed history fails without applying SQL',async()=>{
   await pool.query("UPDATE schema_migrations SET checksum='bad' WHERE name='migration_007.sql'")
   await assert.rejects(migrate(pool),/checksum mismatch/)
   const crypto=require('node:crypto');const sum=crypto.createHash('sha256').update(fs.readFileSync('db/migration_007.sql')).digest('hex')
   await pool.query("UPDATE schema_migrations SET checksum=$1 WHERE name='migration_007.sql'",[sum])
  })
  await t.test('gaps in recorded history fail before SQL execution',async()=>{
   const row=(await pool.query("DELETE FROM schema_migrations WHERE name='migration_003.sql' RETURNING *")).rows[0]
   await assert.rejects(migrate(pool),/not contiguous/)
   await pool.query('INSERT INTO schema_migrations(name,checksum,applied_at) VALUES($1,$2,$3)',[row.name,row.checksum,row.applied_at])
  })
  await t.test('failed migration rolls back SQL and its ledger row',async()=>{
   temp=fs.mkdtempSync(path.join(os.tmpdir(),'neon-ops-'))
   for(const f of fs.readdirSync('db').filter(x=>/^(init|migration_\d+)\.sql$/.test(x)))fs.copyFileSync('db/'+f,path.join(temp,f))
   fs.writeFileSync(path.join(temp,'migration_010.sql'),'CREATE TABLE rollback_sentinel(id int); SELECT missing_column FROM notes;')
   await assert.rejects(migrate(pool,{directory:temp}),/rolled back/)
   assert.equal((await pool.query("SELECT to_regclass('rollback_sentinel') v")).rows[0].v,null)
   assert.equal((await pool.query("SELECT count(*)::int n FROM schema_migrations WHERE name='migration_010.sql'")).rows[0].n,0)
  })
  await t.test('migration lock rejects competing runner',async()=>{
   const c=await pool.connect();await c.query('SELECT pg_advisory_lock(786304)')
   try{await assert.rejects(migrate(pool),/Another migration/)}finally{await c.query('SELECT pg_advisory_unlock(786304)');c.release()}
  })
  await t.test('invalid retention configuration is rejected',()=>{
   for(const value of ['0','-1','1.2','NaN','3651'])assert.throws(()=>settings({CONTACT_RETENTION_DAYS:value}))
   assert.deepEqual(settings({}),{days:90,contacts:false})
  })
  await pool.query("INSERT INTO contacts(name,email,message,created_at) VALUES('Synthetic','synthetic@example.invalid','old',NOW()-INTERVAL '100 days'),('Synthetic','synthetic@example.invalid','recent',NOW()-INTERVAL '1 day')")
  const env={CONTACT_RETENTION_ENABLED:'true',CONTACT_RETENTION_DAYS:'90'}
  await t.test('disabled contact retention never selects/deletes messages',async()=>{
   assert.equal((await maintenance(pool,{apply:true,env:{}})).counts.contacts,0)
   assert.equal((await pool.query('SELECT count(*)::int n FROM contacts')).rows[0].n,2)
  })
  await t.test('enabled dry run counts eligible records without deletion',async()=>{
   const r=await maintenance(pool,{env});assert.equal(r.dry_run,true);assert.equal(r.counts.contacts,1)
   assert.equal((await pool.query('SELECT count(*)::int n FROM contacts')).rows[0].n,2)
  })
  await pool.query("INSERT INTO admin_sessions(token_hash,credential_version,expires_at,last_seen_at) VALUES(repeat('1',64),'test',NOW()-INTERVAL '1 day',NOW()),(repeat('2',64),'test',NOW()+INTERVAL '1 day',NOW()-INTERVAL '31 minutes'),(repeat('3',64),'test',NOW()+INTERVAL '1 day',NOW())")
  await pool.query("INSERT INTO rate_limits(ip,count,reset_at) VALUES('auth:synthetic',1,NOW()-INTERVAL '1 second'),('contact:synthetic',1,NOW()+INTERVAL '1 hour')")
  await t.test('bounded apply removes only expired contacts, idle sessions and limiter windows',async()=>{
   const r=await maintenance(pool,{apply:true,env,batch:1});assert.equal(r.counts.contacts,1);assert.equal(r.counts.admin_sessions,1)
   await maintenance(pool,{apply:true,env,batch:1})
   assert.equal((await pool.query('SELECT token_hash FROM admin_sessions')).rows[0].token_hash,'3'.repeat(64))
   assert.equal((await pool.query('SELECT ip FROM rate_limits')).rows[0].ip,'contact:synthetic')
   assert.equal((await pool.query('SELECT message FROM contacts')).rows[0].message,'recent')
  })
  await t.test('concurrent maintenance skips locked rows and preserves active data',async()=>{
   await Promise.all([maintenance(pool,{apply:true,env}),maintenance(pool,{apply:true,env})])
   assert.equal((await pool.query('SELECT count(*)::int n FROM contacts')).rows[0].n,1)
  })
  await t.test('concurrent cleanup uses disjoint bounded batches',async()=>{
   await pool.query("INSERT INTO rate_limits(ip,reset_at) SELECT 'expired-'||n,NOW()-INTERVAL '1 minute' FROM generate_series(1,8)n")
   const runs=await Promise.all([maintenance(pool,{apply:true,batch:2}),maintenance(pool,{apply:true,batch:2})])
   assert.equal(runs.reduce((n,r)=>n+r.counts.rate_limits,0),4)
   assert.equal((await pool.query("SELECT count(*)::int n FROM rate_limits WHERE ip LIKE 'expired-%'")).rows[0].n,4)
   await pool.query("DELETE FROM rate_limits WHERE ip LIKE 'expired-%'")
  })
  await t.test('MFA maintenance removes only old TOTP proofs, never recovery or active proofs',async()=>{
   await pool.query("INSERT INTO admin_mfa_uses(credential_version,proof_hash,kind,used_at) VALUES($1,$2,'totp',NOW()-INTERVAL '3 days'),($1,$3,'totp',NOW()),($1,$4,'recovery',NOW()-INTERVAL '3 days')",['a'.repeat(64),'1'.repeat(64),'2'.repeat(64),'3'.repeat(64)])
   assert.equal((await maintenance(pool)).counts.mfa_totp_proofs,1)
   assert.equal((await pool.query('SELECT count(*)::int n FROM admin_mfa_uses')).rows[0].n,3)
   assert.equal((await maintenance(pool,{apply:true})).counts.mfa_totp_proofs,1)
   assert.equal((await pool.query('SELECT count(*)::int n FROM admin_mfa_uses')).rows[0].n,2)
  })
  await t.test('query timeout fails safely and connection recovers',async()=>{
   const c=await pool.connect()
   try{await c.query("SET statement_timeout='5ms'");await assert.rejects(c.query('SELECT pg_sleep(0.05)'),{code:'57014'});await c.query('RESET statement_timeout');assert.equal((await c.query('SELECT 1 n')).rows[0].n,1)}finally{await c.query('RESET statement_timeout');c.release()}
  })
  await t.test('bounded concurrent queries reuse configured pool',async()=>{
   await Promise.all(Array.from({length:12},()=>pool.query('SELECT pg_sleep(0.01)')))
   assert.ok(pool.totalCount<=3);assert.equal(pool.waitingCount,0)
  })
  await t.test('duplicate and nullable historical data preserve supported integrity',async()=>{
   await pool.query("INSERT INTO tags(name) VALUES('Synthetic unique')")
   await assert.rejects(pool.query("INSERT INTO tags(name) VALUES('Synthetic unique')"),{code:'23505'})
   await pool.query("INSERT INTO certifications(name,issuer,issue_date,expiry_date) VALUES('Valid','Synthetic','2026-01-01',NULL),('Valid','Synthetic','2026-01-01','2026-01-01')")
  })
  await t.test('logging closed schema drops secrets, identifiers and injected properties',()=>{
   const lines=[];securityLog('api',{outcome:'rejected',operation:'POST\nsecret',correlationId:'cookie-secret',status:403,resource:'private-resource',password:'private-password',email:'private@example.invalid',body:{message:'private message'}},x=>lines.push(x))
   assert.equal(lines.length,1);assert.equal(JSON.parse(lines[0]).operation,'unknown')
   assert.doesNotMatch(lines[0],/private|cookie-secret|password|email|message/)
   assert.match(JSON.parse(lines[0]).correlation_id,/^[a-f0-9-]{36}$/)
   assert.doesNotThrow(()=>securityLog('api',{outcome:'success'},()=>{throw Error('sink failure')}))
  })
  await t.test('actual API completion logs correlate and categorize errors without bodies',async()=>{
   const {apiRoute}=require('../../lib/api/http'),{EventEmitter}=require('node:events')
   const original=console.info,lines=[];console.info=line=>lines.push(JSON.parse(line))
   try{
    for(const [url,status,event] of [['/api/auth/check',429,'rate_limit'],['/api/admin/evidence/complete',502,'upload'],['/api/notes',500,'api']]){
     const res=Object.assign(new EventEmitter(),response())
     await apiRoute(async(req,out)=>out.status(status).json({error:'private-body-secret'}))({method:'GET',url,query:{},headers:{}},res)
     res.emit('finish');const record=lines.at(-1)
     assert.equal(record.event,event);assert.equal(record.status,status);assert.equal(record.correlation_id,res.headers['X-Request-ID']);assert.doesNotMatch(JSON.stringify(record),/private-body/)
    }
   }finally{console.info=original}
  })
  originalQuery=db.query;db.query=pool.query.bind(pool);token=await auth.makeToken()
  const id=(await pool.query('SELECT id FROM contacts')).rows[0].id
  await t.test('contact operations require auth, valid UUID, exact schema and origin',async()=>{
   for(const [req,status] of [[request(id),401],[request('bad',token),400],[request(id,token,'PATCH',{read:'yes'}),400],[{...request(id,token),headers:{host:'localhost:3199',origin:'http://attacker.invalid'}},403]]){
    const res=response();await handler(req,res);assert.equal(res.statusCode,status)
   }
  })
  await t.test('read state changes and deletion require confirmed database success',async()=>{
   let res=response();await handler(request(id,token,'PATCH',{read:true}),res);assert.equal(res.statusCode,200);assert.equal(res.body.read,true)
   const live=db.query;db.query=async()=>{throw Object.assign(Error('private database details'),{code:'ECONNREFUSED'})}
   try{res=response();await handler(request(id,token),res);assert.equal(res.statusCode,503);assert.doesNotMatch(JSON.stringify(res.body),/private database/)}finally{db.query=live}
   assert.equal((await pool.query('SELECT count(*)::int n FROM contacts')).rows[0].n,1)
   res=response();await handler(request(id,token),res);assert.equal(res.statusCode,204)
   res=response();await handler(request(id,token),res);assert.equal(res.statusCode,404)
   await auth.revokeSession({cookies:{admin_session:token}})
   res=response();await handler(request(id,token),res);assert.equal(res.statusCode,401)
  })
  db.query=originalQuery;originalQuery=null
  await t.test('runtime role permits DML but not DDL or ledger changes',async()=>{
   const role='neon_ops_'+Date.now();await admin.query(`CREATE ROLE ${role}`)
   const c=await pool.connect()
   try{
    await c.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');await c.query(`GRANT USAGE ON SCHEMA public TO ${role}`);await c.query(`GRANT SELECT,INSERT,UPDATE,DELETE ON contacts,notes,admin_sessions,rate_limits,reports,admin_mfa_uses TO ${role}`)
    await c.query(`SET ROLE ${role}`);await c.query('SELECT * FROM contacts');await c.query('SELECT * FROM reports');await c.query('SELECT * FROM admin_mfa_uses')
    await assert.rejects(c.query('CREATE TABLE forbidden(id int)'),{code:'42501'})
    await assert.rejects(c.query('DELETE FROM schema_migrations'),{code:'42501'})
   }finally{await c.query('RESET ROLE');await c.query(`DROP OWNED BY ${role}`);c.release();await admin.query(`DROP ROLE ${role}`)}
  })
  await t.test('synthetic custom-format backup restores ledger and publication confidentiality',async()=>{
   await pool.query("INSERT INTO notes(title,slug,published) VALUES('Synthetic backup','backup-draft',false),('Synthetic published','backup-public',true)")
   const dump=path.join(temp,'synthetic.dump'),pgEnv={...process.env,PGHOST:'127.0.0.1',PGPORT:url.port,PGUSER:url.username,PGDATABASE:name}
   execFileSync(require('../qa/environment.cjs').pgTool('pg_dump'),['--format=custom','--no-owner','--no-acl','--file',dump],{env:pgEnv,stdio:'pipe'})
   fs.chmodSync(dump,0o600);restoreName=name+'_restore';await admin.query(`CREATE DATABASE ${restoreName}`)
   execFileSync(require('../qa/environment.cjs').pgTool('pg_restore'),['--exit-on-error','--single-transaction','--no-owner','--no-acl','--dbname',restoreName,dump],{env:pgEnv,stdio:'pipe'})
   const u=new URL(url);u.pathname='/'+restoreName;const restored=new Pool({connectionString:u.href})
   try{
    assert.ok((await migrate(restored,{status:true})).every(x=>x.applied))
    assert.equal((await restored.query("SELECT count(*)::int n FROM notes WHERE published=true AND slug LIKE 'backup-%'")).rows[0].n,1)
    assert.equal((await restored.query("SELECT published FROM notes WHERE slug='backup-draft'")).rows[0].published,false)
   }finally{await restored.end()}
   fs.unlinkSync(dump)
  })
 }finally{
  if(originalQuery)db.query=originalQuery
  if(pool)await pool.end()
  if(restoreName)await admin.query(`DROP DATABASE IF EXISTS ${restoreName}`)
  await admin.query(`DROP DATABASE IF EXISTS ${name}`);await admin.end();await db.end()
  if(temp)fs.rmSync(temp,{recursive:true,force:true})
 }
})
