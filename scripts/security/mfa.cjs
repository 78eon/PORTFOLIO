require('../qa/environment.cjs').verify()
const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto')
const {TOTP,Secret}=require('otpauth'),db=require('../../lib/db').default,auth=require('../../lib/authGuard'),{mfaConfiguration,totpCounter}=require('../../lib/mfa'),{createLoginSession}=require('../../server/authenticate')
const login=require('../../pages/api/auth/check').default
const seed='GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',recovery='a'.repeat(32),recoveryHash=createHash('sha256').update(recovery).digest('hex')
const generator=new TOTP({secret:Secret.fromBase32(seed),algorithm:'SHA1',digits:6,period:30})
const request=body=>({method:'POST',url:'/api/auth/check',query:{},headers:{host:'localhost:3199',origin:'http://localhost:3199','content-type':'application/json'},socket:{remoteAddress:'192.0.2.99'},body})
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},getHeader(k){return this.headers[k]},status(n){this.statusCode=n;return this},json(body){this.body=body;return this}}}
async function call(body){await db.query("DELETE FROM rate_limits WHERE ip='auth:192.0.2.99'");const res=response();await login(request(body),res);return res}
const body={password:'disposable-test-password'}
test('approved TOTP: real session endpoint, single-use proofs and transactional failure',async t=>{
 const previous=Object.fromEntries(['ADMIN_TOTP_SECRET','ADMIN_MFA_REQUIRED','ADMIN_RECOVERY_CODE_HASHES'].map(k=>[k,process.env[k]]))
 let oldToken,usedOtp
 try {
 oldToken=await auth.makeToken();process.env.ADMIN_TOTP_SECRET=seed;process.env.ADMIN_MFA_REQUIRED='true';process.env.ADMIN_RECOVERY_CODE_HASHES=recoveryHash
 await t.test('MFA configuration invalidates password-only sessions',async()=>{assert.equal(await auth.checkAuth({cookies:{admin_session:oldToken}}),false)})
 await t.test('RFC6238 SHA1 vector and bounded clock window',()=>{
  const config=mfaConfiguration();assert.equal(generator.generate({timestamp:59000}),'287082');assert.equal(totpCounter('287082',config,59000),1);assert.equal(totpCounter('287082',config,180000),null)
 })
 await t.test('missing/invalid factor rejects without issuing a cookie',async()=>{for(const factor of [{},{otp:'000000'},{recovery_code:'b'.repeat(32)}]){const res=await call({...body,...factor});assert.equal(res.statusCode,401);assert.equal(res.headers['Set-Cookie'],undefined)}})
 await t.test('malformed factors and dual factors are rejected',async()=>{for(const factor of [{otp:123456},{otp:'12345'},{otp:'123456',recovery_code:recovery},{recovery_code:'x'}])assert.equal((await call({...body,...factor})).statusCode,400)})
 await t.test('valid TOTP login creates a current secured session',async()=>{
  usedOtp=generator.generate();const res=await call({...body,otp:usedOtp});assert.equal(res.statusCode,200);assert.match(res.headers['Set-Cookie'],/HttpOnly/)
  const token=res.headers['Set-Cookie'].match(/admin_session=([a-f0-9]+)/)[1];assert.equal(await auth.checkAuth({cookies:{admin_session:token}}),true)
 })
 await t.test('TOTP replay rejected across requests',async()=>{assert.equal((await call({...body,otp:usedOtp})).statusCode,401)})
 await t.test('recovery code consumed exactly once with concurrent real transactions',async()=>{
  const results=await Promise.all([createLoginSession(request(body),{recovery_code:recovery}),createLoginSession(request(body),{recovery_code:recovery})]);assert.equal(results.filter(Boolean).length,1)
  assert.equal((await call({...body,recovery_code:recovery})).statusCode,401)
 })
 await t.test('factor rotation invalidates current sessions',async()=>{
  const token=await auth.makeToken();process.env.ADMIN_RECOVERY_CODE_HASHES='f'.repeat(64);assert.equal(await auth.checkAuth({cookies:{admin_session:token}}),false);process.env.ADMIN_RECOVERY_CODE_HASHES=recoveryHash
 })
 await t.test('invalid enrollment fails closed rather than silently disabling MFA',async()=>{
  for(const value of ['', 'bad']){process.env.ADMIN_TOTP_SECRET=value;assert.equal(auth.authConfigured(),false);assert.equal((await call(body)).statusCode,503)}process.env.ADMIN_TOTP_SECRET=seed
 })
 await t.test('a failed session commit rolls back consumed recovery proof',async()=>{
  const code='c'.repeat(32);process.env.ADMIN_RECOVERY_CODE_HASHES=createHash('sha256').update(code).digest('hex')
  const original=db.connect.bind(db)
  db.connect=function(...args){if(typeof args[0]==='function')return original(...args);return original().then(c=>({query:(sql,...values)=>sql==='COMMIT'?Promise.reject(Object.assign(Error('synthetic private failure'),{code:'08006'})):c.query(sql,...values),release:()=>c.release()}))}
  try{assert.equal((await call({...body,recovery_code:code})).statusCode,503)}finally{db.connect=original}
  assert.equal((await call({...body,recovery_code:code})).statusCode,200)
 })
 await t.test('MFA service failure cannot create an authenticated session',async()=>{
  const original=db.query.bind(db);db.query=async()=>{throw Object.assign(Error('synthetic private failure'),{code:'08006'})}
  try{const res=response();await login(request({...body,otp:generator.generate()}),res);assert.equal(res.statusCode,503);assert.equal(res.headers['Set-Cookie'],undefined)}finally{db.query=original}
 })
 }finally{for(const[k,v]of Object.entries(previous)){if(v===undefined)delete process.env[k];else process.env[k]=v}await db.query('DELETE FROM admin_mfa_uses');await db.end()}
})
