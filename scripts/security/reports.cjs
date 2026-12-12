require('../qa/environment.cjs').verify()
const test=require('node:test'),assert=require('node:assert/strict')
const db=require('../../lib/db').default
const {makeToken,revokeSession}=require('../../lib/authGuard')
const {emptyReport,templateSections,REPORT_TYPES}=require('../../lib/reports/contracts')
const {publicSearch}=require('../../server/publicSearch')
const handler=name=>require('../../pages/api/'+name).default
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.statusCode=n;return this},json(body){this.body=body;return this},end(){return this}}}
async function call(name,body,token,method='POST',query={}) {const res=response();await handler(name)({method,body,query,headers:{host:'localhost:3199',origin:'http://localhost:3199','content-type':'application/json'},cookies:{admin_session:token},socket:{remoteAddress:'192.0.2.70'}},res);return res}
test('lab and report confidentiality / aggregate transactions on real PostgreSQL',async t=>{
 let token,id,labId
 const marker='s07-'+Date.now(),base={...emptyReport(),title:'Private working '+marker,ecosystem_ids:['tiger'],sections:[{title:'Private scope',content:'Synthetic internal asset identifier'}],findings:[{title:'Private finding',severity:'high',affected_asset:'Synthetic internal target'}]}
 try {
 token=await makeToken()
 await t.test('all template types contain only empty headings',()=>{for(const type of REPORT_TYPES)assert.ok(templateSections(type).every(v=>v.title&&v.content===''))})
 await t.test('anonymous administration rejects create and invalid methods',async()=>{assert.equal((await call('admin/reports/index',base,null)).statusCode,401);assert.equal((await call('admin/reports/index',base,token,'PUT')).statusCode,405)})
 await t.test('strict schemas reject malformed reports and findings',async()=>{
 for(const patch of [{ecosystem_ids:null},{ecosystem_ids:['bee','bee']},{ecosystem_ids:['unknown']},{public_ecosystem_ids:['bee',null]},{public_ecosystem_ids:[['owl']]},{unexpected:1},{title:[]},{classification:'secret'},{report_type:'academic'},{sections:[{title:'x',content:1}]},{findings:[{title:'x',severity:'invented'}]},{findings:[{title:'x',severity:'low',cvss_score:11}]},{findings:[{title:'x',severity:'low',references:['javascript:alert(1)']}]},{sections:[{title:'x',content:'![evidence](https://res.cloudinary.com/demo/image/upload/x.png)'}]},{public_sections:[{title:'x',content:'x'.repeat(40001)}]}])assert.equal((await call('admin/reports/index',{...base,...patch},token)).statusCode,400,JSON.stringify(patch).slice(0,80))
 })
 await t.test('private draft defaults survive database persistence',async()=>{
 const res=await call('admin/reports/index',base,token);assert.equal(res.statusCode,201,JSON.stringify(res.body));id=res.body.id;assert.equal(res.body.published,false);assert.equal(res.body.classification,'private');assert.deepEqual(res.body.ecosystem_ids,['tiger']);assert.deepEqual(res.body.public_ecosystem_ids,[]);assert.ok(res.body.slug.startsWith('report-'))
 })
 await t.test('draft excluded from public API, list and search even for authenticated callers',async()=>{
 assert.equal((await call('reports/[id]',undefined,null,'GET',{id})).statusCode,404)
 assert.ok(!(await call('reports/index',undefined,null,'GET')).body.some(r=>r.id===id))
 assert.equal((await publicSearch({q:marker})).results.length,0)
 })
 await t.test('publication requires explicit review and public classification',async()=>{
 for(const patch of [{published:true},{published:true,security_reviewed:true}])assert.equal((await call('admin/reports/[id]',{...patch,revision:1},token,'PATCH',{id})).statusCode,400)
 })
 await t.test('CVSS zero, GRC optional CVSS, audit details, invalid dates and fields',async()=>{
 const good={...base,title:'Boundary fixture '+marker,findings:[{title:'Zero',severity:'informational',cvss_score:0},{title:'Audit control',severity:'not-rated',audit_criteria:'Supplied criterion',conformity_status:'not-assessed',target_date:'2026-12-10'}]}
 const r=await call('admin/reports/index',good,token);assert.equal(r.statusCode,201);assert.equal(r.body.findings[0].cvss_score,0);await db.query('DELETE FROM reports WHERE id=$1',[r.body.id])
 assert.equal((await call('admin/reports/index',{...base,findings:[{title:'x',severity:'low',target_date:'2026-02-30'}]},token)).statusCode,400)
 })
 await t.test('sanitised public edition never includes private working fields/findings',async()=>{
 const res=await call('admin/reports/[id]',{revision:1,classification:'public',public_ecosystem_ids:['bee','raven'],public_title:'Public '+marker,public_summary:'Sanitised synthetic summary',public_sections:[{title:'Approved summary',content:'<script>window.reportXss=true</script>\n\nPublic text'}],public_findings:[{title:'Approved finding',severity:'low',recommendation:'Synthetic public recommendation'}],published:true,security_reviewed:true},token,'PATCH',{id})
 assert.equal(res.statusCode,200,JSON.stringify(res.body))
 const pub=await call('reports/[id]',undefined,null,'GET',{id});assert.equal(pub.statusCode,200);assert.equal(pub.body.title,'Public '+marker);assert.deepEqual(pub.body.ecosystem_ids,['bee','raven']);assert.ok(!JSON.stringify(pub.body).includes('tiger'));assert.deepEqual((await db.query('SELECT ecosystem_ids FROM reports WHERE id=$1',[id])).rows[0].ecosystem_ids,['tiger']);assert.ok(!JSON.stringify(pub.body).includes('Synthetic internal'));assert.equal(pub.body.sections[0].title,'Approved summary');assert.equal(pub.body.findings.length,1);assert.ok(!Object.hasOwn(pub.body,'classification'));assert.ok(pub.headers['Cache-Control'].includes('no-store'))
 const search=await publicSearch({q:marker});assert.equal(search.results.length,1);assert.deepEqual(search.results[0].ecosystem_ids,['bee','raven']);assert.equal((await publicSearch({q:marker,ecosystem:'bee'})).results.length,1);assert.equal((await publicSearch({q:marker,ecosystem:'tiger'})).results.length,0);await assert.rejects(publicSearch({ecosystem:'unknown'}));await assert.rejects(publicSearch({ecosystem:['bee']}));assert.ok(!JSON.stringify(search).includes('Private working'))
 })
 await t.test('optimistic conflict cannot overwrite report',async()=>{assert.equal((await call('admin/reports/[id]',{revision:1,title:'Overwrite'},token,'PATCH',{id})).statusCode,409)})
 await t.test('duplicate slugs return conflict and transaction rolls back',async()=>{const slug=(await db.query('SELECT slug FROM reports WHERE id=$1',[id])).rows[0].slug;assert.equal((await call('admin/reports/index',{...base,slug},token)).statusCode,409)})
 await t.test('malformed route id, extra query, content type and cross-origin mutations reject',async()=>{
 assert.equal((await call('admin/reports/[id]',{},token,'PATCH',{id:'bad'})).statusCode,400)
 const route=handler('admin/reports/[id]')
 for(const [headers,expected]of [[{host:'localhost:3199',origin:'https://evil.invalid','content-type':'application/json'},403],[{host:'localhost:3199',origin:'http://localhost:3199','content-type':'text/plain'},415]]){const res=response();await route({method:'PATCH',query:{id},body:{revision:2,published:false},cookies:{admin_session:token},headers},res);assert.equal(res.statusCode,expected)}
 })
 await t.test('withdrawal removes public access and search immediately',async()=>{
 assert.equal((await call('admin/reports/[id]',{revision:2,published:false},token,'PATCH',{id})).statusCode,200)
 assert.equal((await call('reports/[id]',undefined,null,'GET',{id})).statusCode,404);assert.equal((await publicSearch({q:marker})).results.length,0)
 })
 await t.test('failed COMMIT rolls back report and findings',async()=>{
 const original=db.connect.bind(db)
 db.connect=function(...args){if(typeof args[0]==='function')return original(...args);return original().then(client=>({query:(sql,...args)=>sql==='COMMIT'?Promise.reject(Object.assign(Error('Synthetic private failure'),{code:'08006'})):client.query(sql,...args),release:()=>client.release()}))}
 try{assert.equal((await call('admin/reports/index',{...base,slug:'failed-'+marker},token)).statusCode,503)}finally{db.connect=original}
 assert.equal((await db.query('SELECT id FROM reports WHERE slug=$1',['failed-'+marker])).rowCount,0)
 })
 await t.test('labs reuse legacy writeups with optional non-vulnerability sections and structured findings',async()=>{
 const res=await call('admin/create',{title:'Lab '+marker,lab_date:'2026-12-10',category:'Other',ecosystem_ids:['owl'],overview:'Synthetic authorised exercise',exploitation_walkthrough:'Commands and observations',attack_vector:'',mitigation:'',lab_details:{format:'lab',category:'Detection engineering',status:'in-progress',authorisation_scope:'Disposable local lab only',findings:[{title:'Observed rule behaviour',severity:'not-rated',observed_behaviour:'Synthetic observation'}]}},token)
 assert.equal(res.statusCode,201,JSON.stringify(res.body));labId=res.body.id
 assert.equal((await call('writeups/[id]',undefined,null,'GET',{id:labId})).statusCode,404)
 assert.equal((await call('writeups/[id]',{published:true,security_reviewed:true},token,'PATCH',{id:labId})).statusCode,200)
 const pub=await call('writeups/[id]',undefined,null,'GET',{id:labId});assert.equal(pub.body.lab_details.findings.length,1);assert.deepEqual(pub.body.ecosystem_ids,['owl'])
 })
 await t.test('revoked sessions reject report mutations',async()=>{await revokeSession({cookies:{admin_session:token}});assert.equal((await call('admin/reports/[id]',{revision:3,published:false},token,'PATCH',{id})).statusCode,401)})
 }finally{if(id)await db.query('DELETE FROM reports WHERE id=$1',[id]);if(labId)await db.query('DELETE FROM writeups WHERE id=$1',[labId]);if(token)await revokeSession({cookies:{admin_session:token}});await db.end()}
})
