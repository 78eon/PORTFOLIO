require('../qa/environment.cjs').verify()
const assert = require('node:assert/strict')
const { Pool } = require('pg')
const fs = require('node:fs')
const url = new URL(process.env.DATABASE_URL || 'http://invalid')
if (process.env.QA_DISPOSABLE !== '1' || url.hostname !== '127.0.0.1' || !url.pathname.startsWith('/neon_security_')) throw new Error('Disposable local database required')
const name='neon_security_upgrade_'+Date.now()
url.pathname='/postgres'
const admin=new Pool({connectionString:url.href})
let db
;(async()=>{
  await admin.query(`CREATE DATABASE ${name}`)
  url.pathname='/'+name;db=new Pool({connectionString:url.href})
  for (const file of ['init.sql','migration_001.sql','migration_002.sql','migration_003.sql','migration_004.sql']) await db.query(fs.readFileSync('db/'+file,'utf8'))
  const {rows}=await db.query("INSERT INTO notes(title,slug,published) VALUES('Preserved sentinel','preserved-sentinel',true) RETURNING *")
  const before=JSON.stringify(rows)
  for(let i=0;i<2;i++) await db.query(fs.readFileSync('db/migration_005.sql','utf8'))
  const after=await db.query('SELECT * FROM notes WHERE id=$1',[rows[0].id])
  assert.equal(JSON.stringify(after.rows),before)
  const draft=await db.query("INSERT INTO notes(title,slug) VALUES('Draft default','draft-default') RETURNING published")
  assert.equal(draft.rows[0].published,false)
  assert.equal((await db.query('SELECT * FROM admin_sessions')).rows.length,0)
  const legacy=(await db.query("INSERT INTO writeups(title,slug,lab_date,category,overview,attack_vector,exploitation_walkthrough,mitigation,cvss_score) VALUES('Legacy compatibility','legacy-check',CURRENT_DATE,'Other','o','a','e','m',11) RETURNING *")).rows[0]
  const legacyCert=(await db.query("INSERT INTO certifications(name,issuer,issue_date,expiry_date) VALUES('Legacy date fixture','Synthetic','2026-12-09','2026-01-01') RETURNING *")).rows[0]
  const {preflight}=require('./preflight.cjs')
  const beforePreflight=await preflight(db)
  assert.equal(beforePreflight[0][0].read_only,'on')
  assert.equal(beforePreflight[1][0].counts.invalid_cvss,1)
  assert.equal(beforePreflight[1][0].counts.invalid_certification_order,1)
  for(let i=0;i<2;i++)await db.query(fs.readFileSync('db/migration_006.sql','utf8'))
  assert.deepEqual((await db.query('SELECT * FROM writeups WHERE id=$1',[legacy.id])).rows[0],legacy)
  await assert.rejects(db.query('UPDATE writeups SET cvss_score=12 WHERE id=$1',[legacy.id]),{code:'23514'})
  assert.deepEqual((await db.query('SELECT * FROM certifications WHERE id=$1',[legacyCert.id])).rows[0],legacyCert)
  const afterPreflight=await preflight(db)
  assert.equal(afterPreflight[1][0].counts.invalid_cvss,1)
  assert.equal(afterPreflight[1][0].counts.invalid_certification_order,1)
  await assert.rejects(db.query('ALTER TABLE writeups VALIDATE CONSTRAINT writeups_cvss_range'),{code:'23514'})
  // NOT VALID preserves historical rows but still checks unrelated UPDATEs.
  // Owner-reviewed data repair is a rollout prerequisite, not automatic truncation.
  await assert.rejects(db.query('UPDATE writeups SET published=false WHERE id=$1',[legacy.id]),{code:'23514'})
  await assert.rejects(db.query('ALTER TABLE certifications VALIDATE CONSTRAINT certifications_date_order'),{code:'23514'})
  for(const score of [null,0,10]) await db.query("INSERT INTO writeups(title,slug,lab_date,category,overview,attack_vector,exploitation_walkthrough,mitigation,cvss_score) VALUES('Valid boundaries',$1,CURRENT_DATE,'Other','o','a','e','m',$2)",['boundary-'+String(score),score])
  // Explicit synthetic test-fixture remediation, never a production data rule.
  await db.query('UPDATE certifications SET expiry_date=NULL WHERE id=$1',[legacyCert.id])
  await db.query('ALTER TABLE certifications VALIDATE CONSTRAINT certifications_date_order')
  await db.query('UPDATE writeups SET cvss_score=0 WHERE id=$1',[legacy.id])
  await db.query('ALTER TABLE writeups VALIDATE CONSTRAINT writeups_cvss_range')
  await assert.rejects(db.query("INSERT INTO certifications(name,issuer,issue_date,expiry_date) VALUES('Bad','Synthetic','2026-12-09','2026-01-01')"),{code:'23514'})
  const {migrate}=require('../db/migrate.cjs')
  // Upgrade a representative ledger-tracked 009 database, preserving old content.
  const os=require('node:os'),path=require('node:path')
  const oldDir=fs.mkdtempSync(path.join(os.tmpdir(),'neon-migration009-'))
  try {
    for(const file of fs.readdirSync('db').filter(name=>/^(init|migration_\d+)\.sql$/.test(name)&&name!=='migration_010.sql'))fs.copyFileSync('db/'+file,path.join(oldDir,file))
    await migrate(db,{directory:oldDir})
  } finally {fs.rmSync(oldDir,{recursive:true,force:true})}
  assert.equal((await db.query('SELECT count(*)::int n FROM schema_migrations')).rows[0].n,10)
  const report009=(await db.query("INSERT INTO reports(title,slug,report_type) VALUES('Preserved 009 report','preserved-009','security-audit') RETURNING id,title")).rows[0]
  await migrate(db);await migrate(db)
  for(const [table,id]of [['notes',rows[0].id],['writeups',legacy.id],['reports',report009.id]])assert.deepEqual((await db.query(`SELECT ecosystem_ids FROM ${table} WHERE id=$1`,[id])).rows[0].ecosystem_ids,[])
  assert.deepEqual((await db.query('SELECT public_ecosystem_ids FROM reports WHERE id=$1',[report009.id])).rows[0].public_ecosystem_ids,[])
  for(const ids of [[],['bee'],['anglerfish','cuckoo','bee','raven']])await db.query('UPDATE reports SET ecosystem_ids=$1,public_ecosystem_ids=$2 WHERE id=$3',[ids,['owl'],report009.id])
  const separated=(await db.query('SELECT ecosystem_ids,public_ecosystem_ids FROM reports WHERE id=$1',[report009.id])).rows[0]
  assert.deepEqual(separated.ecosystem_ids,['anglerfish','cuckoo','bee','raven']);assert.deepEqual(separated.public_ecosystem_ids,['owl'])
  for(const ids of [null,['unknown'],['bee','bee'],['bee',null],['anglerfish','tiger','octopus','chameleon','spider','mosquito','parasitic-wasp']])for(const column of ['ecosystem_ids','public_ecosystem_ids'])await assert.rejects(db.query(`UPDATE reports SET ${column}=$1 WHERE id=$2`,[ids,report009.id]))
  await assert.rejects(db.query("UPDATE reports SET ecosystem_ids='[0:0]={bee}'::text[] WHERE id=$1",[report009.id]))
  await assert.rejects(db.query("UPDATE reports SET ecosystem_ids=ARRAY[ARRAY['bee','owl']] WHERE id=$1",[report009.id]))
  assert.equal((await db.query('SELECT count(*)::int n FROM schema_migrations')).rows[0].n,11)
  const releaseChecks=(await db.query(fs.readFileSync('db/preflight_release.sql','utf8'))).filter(result=>result.command==='SELECT')
  assert.equal(releaseChecks[0].rows[0].read_only,'on')
  assert.equal(releaseChecks[1].rows[0].counts.duplicate_slugs,0)
  assert.equal(releaseChecks[2].rows.length,11)
  assert.equal(releaseChecks[3].rows.length,0)
  const blankNote=(await db.query("INSERT INTO notes(title,slug) VALUES('','release-preflight-blank') RETURNING id")).rows[0]
  const danglingReport=(await db.query("INSERT INTO reports(title,slug,report_type,related_writeups) VALUES('Synthetic preflight','release-preflight-dangling','security-audit',ARRAY[gen_random_uuid()]) RETURNING id")).rows[0]
  const representativeChecks=(await db.query(fs.readFileSync('db/preflight_release.sql','utf8'))).filter(result=>result.command==='SELECT')
  assert.equal(representativeChecks[1].rows[0].counts.blank_note_fields,1)
  assert.equal(representativeChecks[1].rows[0].counts.dangling_related_labs,1)
  await db.query('DELETE FROM notes WHERE id=$1',[blankNote.id])
  await db.query('DELETE FROM reports WHERE id=$1',[danglingReport.id])
  assert.equal((await db.query('SELECT published FROM notes WHERE id=$1',[rows[0].id])).rows[0].published,true)
  assert.deepEqual((await db.query('SELECT lab_details FROM writeups WHERE id=$1',[legacy.id])).rows[0].lab_details,{})
  await assert.rejects(db.query("INSERT INTO reports(title,slug,report_type,published,public_title) VALUES('Synthetic','invalid-private-publication','security-audit',true,'Public')"),{code:'23514'})
  console.log('PASS: tracked 008 upgrade preserves sentinel; unresolved constraint validation fails; nullable/0/10 CVSS accepted; '+
    ' original 001–004 -> 005 checks retained; 005 -> 006 upgrade/repeat + read-only preflight preserves incompatible CVSS and date rows, blocks invalid new CVSS/dates, validates after explicit repair')

})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{
  if(db) await db.end()
  await admin.query(`DROP DATABASE IF EXISTS ${name}`)
  await admin.end()
})
