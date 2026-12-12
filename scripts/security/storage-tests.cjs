require('../qa/environment.cjs').verify()
const test=require('node:test'),assert=require('node:assert/strict'),sharp=require('sharp')
const {createHash}=require('node:crypto'),{v2:cloudinary}=require('cloudinary')
const {verifyUpload,createPublicCopy}=require('../../lib/storage'),{decodeImage,deadline}=require('../../lib/mediaValidation')
const {validateBytes}=require('../../lib/evidence/policy')
process.env.CLOUDINARY_CLOUD_NAME='qa-cloud';process.env.CLOUDINARY_API_KEY='qa-key';process.env.CLOUDINARY_API_SECRET='qa-fake-secret'
const id='11111111-1111-4111-8111-111111111111'
const bytesFor=format=>sharp({create:{width:3,height:2,channels:3,background:'#123456'}}).toFormat(format).toBuffer()
const ticket=(bytes,mime='image/png')=>({id,public_id:'neon/originals/'+id,resource_type:'image',mime,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),filename:'sample.'+mime.split('/')[1]})
const resource=(asset)=>({public_id:asset.public_id,type:'authenticated',resource_type:'image',bytes:asset.bytes,width:3,height:2,format:asset.mime==='image/jpeg'?'jpg':asset.mime.slice(6)})
test('storage validation and provider failures',async t=>{
 const original=cloudinary.api.resource,upload=cloudinary.uploader.upload,fetch=global.fetch
 try{
  for(const format of ['png','jpeg','webp'])await t.test('full '+format+' decode and checksum registration',async()=>{
   const bytes=await bytesFor(format),asset=ticket(bytes,'image/'+format)
   cloudinary.api.resource=async()=>resource(asset);global.fetch=async()=>new Response(bytes)
   assert.ok((await verifyUpload(asset)).metadata.width===3)
  })
  await t.test('old positive PNG fixture had valid headers but corrupt pixels',async()=>{
   const b=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64')
   assert.doesNotThrow(()=>validateBytes(b,'image/png'));await assert.rejects(decodeImage(b,'image/png'),/malformed/)
  })
  await t.test('truncation, MIME mismatch and unsupported signatures rejected',async()=>{
   const b=await bytesFor('png')
   await assert.rejects(decodeImage(b.subarray(0,28),'image/png'))
   await assert.rejects(decodeImage(b,'image/jpeg'))
   await assert.rejects(decodeImage(Buffer.from('<svg onload=alert(1)>'),'image/png'))
  })
  await t.test('pixel budget and provider/detected dimensions checked',async()=>{
   const b=await bytesFor('png'),bad=Buffer.from(b);bad.writeUInt32BE(100000000,16)
   await assert.rejects(decodeImage(bad,'image/png'))
   await assert.rejects(decodeImage(b,'image/png',{width:99,height:2}))
  })
  const b=await bytesFor('png'),asset=ticket(b)
  for(const [name,change]of [['negative width',{width:-1}],['missing width',{width:undefined}],['unsafe type',{type:'upload'}],['format mismatch',{format:'jpg'}],['wrong identity',{public_id:'other'}],['oversize',{bytes:10485761}],['animated',{pages:2}]])await t.test('provider response '+name,async()=>{
   cloudinary.api.resource=async()=>({...resource(asset),...change});global.fetch=async()=>new Response(b)
   await assert.rejects(verifyUpload(asset))
  })
  await t.test('provider error/timeout never expose original payload',async()=>{
   cloudinary.api.resource=async()=>{throw Object.assign(Error('secret account payload'),{code:'ETIMEDOUT'})}
   await assert.rejects(verifyUpload(asset),e=>e.status===502&&!e.message.includes('secret'))
   await assert.rejects(deadline(new Promise(()=>{}),5),/timed out/)
  })
  await t.test('download timeout, HTTP failure, empty and oversized responses fail closed',async()=>{
   cloudinary.api.resource=async()=>resource(asset)
   global.fetch=async()=>{throw Error('Timeout secret')};await assert.rejects(verifyUpload(asset),/timed out/)
   global.fetch=async()=>new Response('',{status:503});await assert.rejects(verifyUpload(asset))
   global.fetch=async()=>new Response(null);await assert.rejects(verifyUpload(asset))
   global.fetch=async()=>new Response(Buffer.concat([b,b]));await assert.rejects(verifyUpload(asset),/exceeds/)
  })
  await t.test('concurrent verifications bounded per process and released after completion',async()=>{
   const release=[];cloudinary.api.resource=()=>new Promise(resolve=>release.push(()=>resolve(resource(asset))))
   global.fetch=async()=>new Response(b)
   const first=verifyUpload(asset),second=verifyUpload(asset)
   await assert.rejects(verifyUpload(asset),e=>e.status===429)
   release.forEach(fn=>fn());await Promise.all([first,second])
   cloudinary.api.resource=async()=>resource(asset);await verifyUpload(asset)
  })
  for(const url of ['https://resXcloudinary.com/qa-cloud/image/upload/a.png','https://res.cloudinary.com.evil.invalid/qa-cloud/image/upload/a.png','https://evil.invalid/https://res.cloudinary.com/qa-cloud/image/upload/a.png','https://evil.invalid/a.png','http://res.cloudinary.com/qa-cloud/image/upload/a.png','https://user:pass@res.cloudinary.com/qa-cloud/image/upload/a.png','https://res.cloudinary.com/qa-cloud/../private/a.png','https://res.cloudinary.com/qa-cloud/image/upload/a.png?token=secret'])await t.test('unsafe public provider URL '+new URL(url).hostname,async()=>{
   cloudinary.uploader.upload=async()=>({type:'upload',resource_type:'image',format:'png',public_id:'neon/public/'+id,secure_url:url})
   await assert.rejects(createPublicCopy({...asset,format:'png'}),e=>e.status===502)
  })
  await t.test('valid public copy remains PNG with metadata-stripping request',async()=>{
   cloudinary.uploader.upload=async(_,options)=>{
    assert.deepEqual(options.transformation[1].flags,['strip_profile','force_strip'])
    return {type:'upload',resource_type:'image',format:'png',public_id:'neon/public/'+id,secure_url:'https://res.cloudinary.com/qa-cloud/image/upload/v1/neon/public/'+id+'.png'}
   }
   assert.equal(new URL((await createPublicCopy({...asset,format:'png'})).url).origin,'https://res.cloudinary.com')
  })
  await t.test('real DB upload API auth, revocation, origin, legacy transport, quota and verified registration',async()=>{
   const db=require('../../lib/db').default,auth=require('../../lib/authGuard'),{randomUUID,createHash}=require('node:crypto')
   const complete=require('../../pages/api/admin/evidence/complete').default,retired=require('../../pages/api/admin/upload-image').default
   const token=await auth.makeToken(),revoked=await auth.makeToken(),assetId=randomUUID(),publicId='neon/originals/'+assetId
   const quota='evidence-verify:'+createHash('sha256').update(token).digest('hex')
   const req=(body,cookie=token,origin='http://localhost:3199')=>({method:'POST',query:{},body,cookies:{admin_session:cookie},headers:{origin,host:'localhost:3199','content-type':'application/json'}})
   const call=async(handler,request)=>{const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.statusCode=c;return this},json(v){this.body=v;return this},end(){}};await handler(request,res);return res}
   try{
    await auth.revokeSession({cookies:{admin_session:revoked}})
    assert.equal((await call(complete,req({id:assetId},null))).statusCode,401)
    assert.equal((await call(complete,req({id:assetId},revoked))).statusCode,401)
    assert.equal((await call(complete,req({id:assetId},token,'https://evil.invalid'))).statusCode,403)
    assert.equal((await call(retired,req({}))).statusCode,410)
    assert.equal((await call(retired,req({image:'data:image/png;base64,!invalid'}))).statusCode,400)
    await db.query("INSERT INTO evidence_assets(id,expires_at,public_id,filename,mime,bytes,sha256,resource_type) VALUES($1,NOW()+INTERVAL '10 minutes',$2,'sample.png','image/png',$3,$4,'image')",[assetId,publicId,b.length,createHash('sha256').update(b).digest('hex')])
    await db.query("INSERT INTO rate_limits(ip,count,reset_at) VALUES($1,150,NOW()+INTERVAL '1 hour')",[quota])
    const limited=await call(complete,req({id:assetId}));assert.equal(limited.statusCode,429);assert.equal(limited.headers['Retry-After'],'3600')
    await db.query('DELETE FROM rate_limits WHERE ip=$1',[quota])
    const stored={...asset,id:assetId,public_id:publicId}
    cloudinary.api.resource=async()=>resource(stored);global.fetch=async()=>new Response(b)
    const result=await call(complete,req({id:assetId}));assert.equal(result.statusCode,200,JSON.stringify(result.body))
    assert.equal((await db.query('SELECT status FROM evidence_assets WHERE id=$1',[assetId])).rows[0].status,'verified')
   }finally{
    await db.query('DELETE FROM evidence_assets WHERE id=$1',[assetId]);await db.query('DELETE FROM rate_limits WHERE ip=$1',[quota]);await auth.revokeSession({cookies:{admin_session:token}});await db.end()
   }
  })
 }finally{cloudinary.api.resource=original;cloudinary.uploader.upload=upload;global.fetch=fetch}
})
