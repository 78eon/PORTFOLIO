require('../qa/environment.cjs').verify()
const test=require('node:test'),assert=require('node:assert/strict')
const db=require('../../lib/db').default
const {makeToken,revokeSession}=require('../../lib/authGuard')
const {publicPage}=require('../../lib/publicPage')
const handler=name=>require('../../pages/api/'+name+'.js').default
const goodWriteup={title:'API fixture',lab_date:'2026-12-09',category:'Web',overview:'Overview',attack_vector:'Attack',exploitation_walkthrough:'Steps',mitigation:'Mitigation',cvss_score:0,published:false}
const goodNote={title:'API note',note_date:'2026-12-09',category:'Other',content:'```sh\ncurl https://example.com\n```',published:false}
const goodCert={name:'Local test',issuer:'Synthetic',issue_date:'2026-12-09',sort_order:0}
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.statusCode=c;return this},json(v){this.body=v;return this},end(){return this}}}
function request(body,token,method='POST',query={}){return {method,body,query,cookies:{admin_session:token},headers:{host:'localhost:3199',origin:'http://localhost:3199','content-type':'application/json'},socket:{remoteAddress:'192.0.2.22'}}}
async function call(route,req){const res=response();await handler(route)(req,res);return res}
test('API boundary and reliability regressions on real PostgreSQL',async t=>{
 assert.equal(process.env.QA_DISPOSABLE,'1');assert.equal(new URL(process.env.DATABASE_URL).hostname,'127.0.0.1')
 const token=await makeToken(),created=[]
 try{
  for(const [route,base,changes] of [
   ['admin/create',goodWriteup,[['extra',{unknown:1}],['titleType',{title:{}}],['titleMissing',{title:null}],['titleLength',{title:'a'.repeat(251)}],['date',{lab_date:'2026-02-30'}],['dateType',{lab_date:123}],['category',{category:'Invented'}],['impact',{impact_integrity:'Unlimited'}],['difficulty',{difficulty:'Impossible'}],['cvssLow',{cvss_score:-1}],['cvssHigh',{cvss_score:10.1}],['cvssBool',{cvss_score:false}],['cvssArray',{cvss_score:[1]}],['cvssObject',{cvss_score:{}}],['cvssPrecision',{cvss_score:1.234}],['tools',{tools_used:'not-array'}],['duplicateTools',{tools_used:[' curl ','curl']}],['tags',{tags:[null]}],['refs',{refs:[{label:'x',url:'javascript:alert(1)'}]}],['refExtra',{refs:[{label:'x',url:'https://example.com',secret:'x'}]}],['screenshots',{screenshots:[{}]}],['evidence',{evidence_ids:['-'.repeat(36)]}],['publish',{published:'true'}],['review',{security_reviewed:1}],['slug',{slug:'../bad'}],['nullBody',null],['arrayBody',[]],['largeText',{overview:'a'.repeat(20001)}],['NUL',{title:'bad\0title'}]]],
   ['admin/notes/create',goodNote,[['extra',{extra:true}],['category',{category:'Web'}],['date',{note_date:'2025-02-29'}],['summaryType',{summary:[]}],['markdownType',{content:{}}],['examplesType',{examples:2}],['refArray',{refs:{}}],['evidenceArray',{evidence_ids:[123]}],['toolsType',{tools_used:[true]}]]],
   ['admin/create-cert',goodCert,[['extra',{extra:true}],['issuer',{issuer:{}}],['name',{name:''}],['issueDate',{issue_date:'today'}],['expiry',{expiry_date:'2026-12-08'}],['url',{credential_url:'javascript:alert(1)'}],['badge',{badge_url:'http://example.com/x.png'}],['sort',{sort_order:1.5}],['negativeSort',{sort_order:-1}],['nameMax',{name:'a'.repeat(251)}]]],
   ['admin/create-tag',{name:'Test',color:'#abcdef'},[['extra',{extra:true}],['nameType',{name:{}}],['color',{color:'red'}],['length',{name:'a'.repeat(101)}],['empty',{name:'  '}]]],
   ['contact',{name:'Name',email:'test@example.invalid',message:'Message'},[['extra',{extra:true}],['nameType',{name:{}}],['emailType',{email:[]}],['email',{email:'invalid'}],['emptyDomainLabel',{email:'name@example..invalid'}],['localDots',{email:'a..b@example.invalid'}],['emailMax',{email:'x'.repeat(255)}],['messageMax',{message:'x'.repeat(2001)}],['messageType',{message:null}],['nameMax',{name:'x'.repeat(201)}]]],
   ['auth/check',{password:'disposable-test-password'},[['extra',{extra:true}],['passwordType',{password:[]}],['max',{password:'x'.repeat(1025)}],['empty',{password:''}]]],
   ['admin/evidence/sign',{filename:'file.png',bytes:50,sha256:'a'.repeat(64)},[['extra',{extra:true}],['filenameType',{filename:[]}],['bytes',{bytes:10485761}],['sha',{sha256:[]}],['path',{source_path:'../bad'}],['extension',{filename:'bad.svg'}]]],
   ['admin/evidence/complete',{id:'11111111-1111-4111-8111-111111111111'},[['id',{id:'-'.repeat(36)}],['extra',{unknown:1}]]],
  ])for(const [label,change]of changes)await t.test(route+' rejects '+label,async()=>{
   const body=change===null||Array.isArray(change)?change:{...base,...change}
   const result=await call(route,request(body,token))
   assert.equal(result.statusCode,400,JSON.stringify(result.body));assert.ok(result.body.request_id)
  })
  await t.test('all methods, invalid UUID/query and unsupported media are consistent',async()=>{
   for(const route of ['contact','notes/index','writeups/index','tags/index','certifications/index','auth/check','auth/logout','admin/create','admin/notes/create','admin/create-tag','admin/create-cert','admin/evidence/sign','admin/evidence/complete','admin/evidence/index','admin/evidence/[id]','admin/upload-image','notes/[id]','writeups/[id]','tags/[id]','certifications/[id]']){
    const res=await call(route,request({},token,'PUT'));assert.equal(res.statusCode,405,route);assert.ok(res.headers.Allow)
   }
   for(const route of ['notes/[id]','writeups/[id]','tags/[id]','certifications/[id]','admin/evidence/[id]'])assert.equal((await call(route,request({},token,'PATCH',{id:['bad']}))).statusCode,400,route)
   for(const route of ['notes/index','writeups/index','tags/index','certifications/index','admin/evidence/index'])assert.equal((await call(route,request({},token,'GET',{unexpected:'x'}))).statusCode,400,route)
   const req=request(goodCert,token);req.headers['content-type']='application/jsonp'
   assert.equal((await call('admin/create-cert',req)).statusCode,415)
  })
  await t.test('writeup zero CVSS, partial update, conflict and failed publish roll back',async()=>{
   const result=await call('admin/create',request({...goodWriteup,slug:'api-zero-'+Date.now()},token));assert.equal(result.statusCode,201,JSON.stringify(result.body))
   const id=result.body.id;created.push(['writeups',id]);assert.equal(Number(result.body.cvss_score),0)
   const patch=await call('writeups/[id]',request({published:true},token,'PATCH',{id}));assert.equal(patch.statusCode,400)
   assert.equal((await db.query('SELECT published FROM writeups WHERE id=$1',[id])).rows[0].published,false)
   const valid=await call('writeups/[id]',request({category:'Network'},token,'PATCH',{id}));assert.equal(valid.statusCode,200);assert.equal(Number(valid.body.cvss_score),0)
  })
  await t.test('withdrawal does not require rewriting unsafe legacy references',async()=>{
   const row=(await db.query("INSERT INTO notes(title,slug,category,published,refs) VALUES('Legacy withdrawal',$1,'Other',true,$2) RETURNING id",['legacy-withdraw-'+Date.now(),JSON.stringify([{label:'Legacy unsafe',url:'javascript:alert(1)'}])])).rows[0]
   created.push(['notes',row.id])
   const res=await call('notes/[id]',request({published:false},token,'PATCH',{id:row.id}))
   assert.equal(res.statusCode,200);assert.equal(res.body.published,false)
   assert.equal((await db.query('SELECT refs FROM notes WHERE id=$1',[row.id])).rows[0].refs[0].url,'javascript:alert(1)')
  })
  await t.test('missing fields and logout unknown properties are rejected',async()=>{
   for(const route of ['admin/create','admin/notes/create','admin/create-tag','admin/create-cert','contact','auth/check'])assert.equal((await call(route,request({},token))).statusCode,400,route)
   assert.equal((await call('auth/logout',request({extra:true},token))).statusCode,400)
  })
  await t.test('idle pool errors are handled and session outages return 503',async()=>{
   assert.ok(db.listenerCount('error')>0)
   assert.doesNotThrow(()=>db.emit('error',new Error('simulated idle failure; must not log details')))
   const original=db.query;db.query=async()=>{throw new Error('private session connection')}
   try { assert.equal((await call('admin/create-tag',request({name:'Fixture'},token))).statusCode,503) } finally {db.query=original}
  })
  await t.test('failed publication COMMIT rolls back real SQL and never reports success',async()=>{
   const original=db.connect.bind(db),slug='failed-commit-'+Date.now()
   db.connect=function(...args){
    if(typeof args[0]==='function')return original(...args)
    return original().then(client=>({
     query:(sql,...values)=>sql==='COMMIT'?Promise.reject(Object.assign(Error('private connection failure'),{code:'08006'})):client.query(sql,...values),
     release:()=>client.release(),
    }))
   }
   try{
    const res=await call('admin/create',request({...goodWriteup,slug,published:true,security_reviewed:true},token))
    assert.equal(res.statusCode,503)
   }finally{db.connect=original}
   assert.equal((await db.query('SELECT id FROM writeups WHERE slug=$1',[slug])).rows.length,0)
  })
  await t.test('tags normalize, duplicate safely, edit, and delete only existing rows',async()=>{
   const result=await call('admin/create-tag',request({name:'  API   tag '+Date.now(),color:'#ABCDEF'},token));assert.equal(result.statusCode,201)
   const id=result.body.id;created.push(['tags',id]);assert.equal(result.body.color,'#abcdef');assert.ok(!result.body.name.includes('  '))
   assert.equal((await call('admin/create-tag',request({name:result.body.name},token))).statusCode,409)
   assert.equal((await call('tags/[id]',request({name:result.body.name,color:'#123456'},token,'PATCH',{id}))).statusCode,200)
   assert.equal((await call('tags/[id]',request({},token,'DELETE',{id}))).statusCode,204)
   assert.equal((await call('tags/[id]',request({},token,'DELETE',{id}))).statusCode,404)
  })
  await t.test('certification CRUD preserves successful contract',async()=>{
   const result=await call('admin/create-cert',request(goodCert,token));assert.equal(result.statusCode,201)
   const id=result.body.id;created.push(['certifications',id])
   assert.equal((await call('certifications/[id]',request({...goodCert,expiry_date:'2027-12-09'},token,'PATCH',{id}))).statusCode,200)
   assert.equal((await call('certifications/[id]',request({},token,'DELETE',{id}))).statusCode,204)
  })
  await t.test('contact normalizes input and retains scoped throttling',async()=>{
   await db.query("DELETE FROM rate_limits WHERE ip='contact:192.0.2.22'")
   const result=await call('contact',request({name:'  API   fixture  ',email:' API@EXAMPLE.INVALID ',message:'message'},token));assert.equal(result.statusCode,201)
   const rows=await db.query("DELETE FROM contacts WHERE email='api@example.invalid' RETURNING name,email");assert.equal(rows.rows[0].name,'API fixture')
   for(let i=0;i<2;i++)await call('contact',request({name:'Fixture',email:'api@example.invalid',message:'message'},token))
   assert.equal((await call('contact',request({name:'Fixture',email:'api@example.invalid',message:'message'},token))).statusCode,429)
   await db.query("DELETE FROM contacts WHERE email='api@example.invalid'")
  })
  await t.test('unexpected database failures and constraint errors never expose exceptions',async()=>{
   const original=db.query
   for(const [code,status]of [['ECONNREFUSED',503],['XX000',500],['23505',409],['23514',400]]){
    db.query=async()=>{throw Object.assign(Error('password=secret postgres://sensitive stack trace'),{code})}
    try{const res=await call('tags/index',request({},token,'GET'));assert.equal(res.statusCode,status);assert.doesNotMatch(JSON.stringify(res.body),/secret|postgres|stack trace/)}finally{db.query=original}
   }
  })
  await t.test('request-time publication failure is no-store and fails closed',async()=>{
   const res=response();const result=await publicPage(async()=>{throw Error('private connection')})({res})
   assert.equal(res.statusCode,503);assert.deepEqual(result,{props:{unavailable:true}});assert.match(res.headers['Cache-Control'],/no-store/)
  })
  await t.test('content repository rejects unknown kinds before executing SQL',async()=>{
   const repo=require('../../server/contentRepository')
   await assert.rejects(repo.findPublishedById('contacts','ignored'),/Unknown content kind/)
  })
  await t.test('concurrent content creation serializes slug allocation on the save transaction',async()=>{
   const title='Concurrent refactor '+Date.now()
   const results=await Promise.all([call('admin/create',request({...goodWriteup,title},token)),call('admin/create',request({...goodWriteup,title},token))])
   for(const result of results){assert.equal(result.statusCode,201,JSON.stringify(result.body));created.push(['writeups',result.body.id])}
   assert.notEqual(results[0].body.slug,results[1].body.slug)
   assert.ok(results.some(result=>result.body.slug.endsWith('-2')))
  })
  await t.test('database constraints reject direct invalid writes',async()=>{
   const row=(await db.query("INSERT INTO certifications(name,issuer,issue_date) VALUES('Constraint fixture','Synthetic','2026-12-09') RETURNING id")).rows[0]
   created.push(['certifications',row.id])
   await assert.rejects(db.query("UPDATE certifications SET expiry_date='2026-01-01' WHERE id=$1",[row.id]),{code:'23514'})
   const id=created.find(([kind])=>kind==='writeups')[1]
   await assert.rejects(db.query('UPDATE writeups SET cvss_score=11 WHERE id=$1',[id]),{code:'23514'})
  })
 }finally{
  for(const [kind,id]of created)await db.query(`DELETE FROM ${kind} WHERE id=$1`,[id])
  await db.query("DELETE FROM contacts WHERE email='api@example.invalid'")
  await db.query("DELETE FROM rate_limits WHERE ip='contact:192.0.2.22'")
  await revokeSession({cookies:{admin_session:token}});await db.end()
 }
})
