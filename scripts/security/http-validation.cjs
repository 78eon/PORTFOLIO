require('../qa/environment.cjs').verify()
const assert=require('node:assert/strict'),http=require('node:http')
const {makeToken,revokeSession}=require('../../lib/authGuard'),db=require('../../lib/db').default
if(process.env.QA_DISPOSABLE!=='1'||new URL(process.env.DATABASE_URL).hostname!=='127.0.0.1')throw Error('Disposable local QA only')
;(async()=>{
 const token=await makeToken(),base=process.env.QA_BASE_URL||'http://localhost:3199',checks=[]
 const headers={Origin:base,'Content-Type':'application/json',Cookie:`admin_session=${token}`}
 try{
  for(const [path,body,status,media]of [
   ['/api/auth/check','{',400],['/api/auth/check','[]',400],['/api/auth/check','{"password":"x","extra":1}',400],
   ['/api/auth/check','{"password":"'+'x'.repeat(5000)+'"}',413],['/api/contact','{"name":"x"}',400],
   ['/api/admin/upload-image',JSON.stringify({image:'data:image/png;base64,'+'A'.repeat(10000)}),413],['/api/admin/upload-image',JSON.stringify({image:'data:image/png;base64,not-base64!'}),400],['/api/admin/create-tag','{',400],['/api/admin/create-cert','{}',400],['/api/admin/notes/create','null',400],
   ['/api/auth/logout','null',400],['/api/contact','{}',415,'application/json; charset=iso-8859-1'],['/api/contact',Buffer.from([0xff]),400],['/api/admin/create','{}',400],['/api/admin/create-tag','{}',415,'text/plain'],
   ['/api/admin/evidence/sign','{"filename":"bad.svg","bytes":10,"sha256":"'+'a'.repeat(64)+'"}',400],
  ]){
   const res=await fetch(base+path,{method:'POST',headers:{...headers,'Content-Type':media||'application/json'},body})
   assert.equal(res.status,status,path);assert.match(res.headers.get('content-type'),/json/);assert.match(res.headers.get('cache-control'),/no-store/)
   const error=await res.json();assert.ok(error.error);assert.equal(error.request_id,res.headers.get('x-request-id'));assert.doesNotMatch(JSON.stringify(error),/postgres:\/\/|stack|SESSION_SECRET/)
   checks.push(path+' '+status)
  }
  const oversized=await new Promise((resolve,reject)=>{
   const req=http.request(base+'/api/auth/check',{method:'POST',headers},res=>{res.resume();res.on('end',()=>resolve(res.statusCode))})
   req.on('error',reject);req.write('{"password":"');req.write('x'.repeat(6000));req.end('"}')
  })
  assert.equal(oversized,413);checks.push('chunked body limit 413')
  const id='11111111-1111-4111-8111-111111111111'
  for(const path of ['/api/notes/not-a-uuid','/api/writeups/'+id+'?id=duplicate','/api/admin/evidence?ids='+encodeURIComponent('-'.repeat(36))]){
   const res=await fetch(base+path,{headers});const expected=path.includes('?id=duplicate')?404:400;assert.equal(res.status,expected,path);checks.push(path+' '+expected+' canonical-path/schema')
  }
  const created=[]
  try {
    for(const published of [true,false])created.push((await db.query("INSERT INTO notes(title,slug,category,published) VALUES('Query isolation',$1,'Other',$2) RETURNING id",['http-query-'+published+'-'+Date.now(),published])).rows[0].id)
    const privateResponse=await fetch(base+'/api/notes/'+created[1]+'?id='+created[0])
    assert.equal(privateResponse.status,404);checks.push('query ID cannot override draft path authorization')
    const publicResponse=await fetch(base+'/api/notes/'+created[0]+'?id='+created[1])
    assert.equal((await publicResponse.json()).id,created[0]);checks.push('public path stays canonical despite query ID')
  } finally {for(const id of created)await db.query('DELETE FROM notes WHERE id=$1',[id])}
  for(const path of ['/','/notes','/notes/not-a-record','/writeups/not-a-record']){
   const res=await fetch(base+path);assert.match(res.headers.get('cache-control'),/no-store/);checks.push(path+' no-store')
  }
  const build=require('node:fs').readFileSync('.next/BUILD_ID','utf8').trim()
  const data=await fetch(base+'/_next/data/'+build+'/notes/not-a-record.json')
  assert.equal(data.status,404);assert.match(data.headers.get('cache-control'),/no-store/);checks.push('Next data route 404/no-store')
  console.log(JSON.stringify({checks:checks.length,results:checks},null,2))
 }finally{await revokeSession({cookies:{admin_session:token}});await db.end()}
})().catch(e=>{console.error(e);process.exitCode=1})
