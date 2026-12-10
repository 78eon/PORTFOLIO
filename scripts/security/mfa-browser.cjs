require('../qa/environment.cjs').verify()
const {chromium}=require('playwright'),{AxeBuilder}=require('@axe-core/playwright'),{TOTP,Secret}=require('otpauth'),{Pool}=require('pg'),assert=require('node:assert/strict'),fs=require('node:fs')
const base=process.env.QA_BASE_URL,db=new Pool({connectionString:process.env.DATABASE_URL})
const generator=new TOTP({secret:Secret.fromBase32('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'),digits:6,period:30,algorithm:'SHA1'}),checks=[]
const check=(name,value)=>{assert.ok(value,name);checks.push(name)}
;(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']}),context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage()
 try{
  await db.query("DELETE FROM rate_limits WHERE ip LIKE 'auth:%'");await db.query('DELETE FROM admin_mfa_uses')
  await page.goto(base+'/login');await page.getByLabel('Authenticator code',{exact:true}).waitFor()
  check('MFA login has no axe violations',(await new AxeBuilder({page}).analyze()).violations.length===0)
  check('MFA login reflows at390',await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.getByLabel('PASSWORD',{exact:true}).fill('disposable-test-password')
  const used=generator.generate();await page.getByLabel('Authenticator code',{exact:true}).fill(used)
  await page.getByRole('button',{name:'Access Admin',exact:true}).click();await page.waitForURL(base+'/qa-admin')
  check('actual production login accepts password plus TOTP',page.url().endsWith('/qa-admin'))
  const token=(await context.cookies()).find(c=>c.name==='admin_session').value,headers={Origin:base,'Content-Type':'application/json'}
  check('TOTP cannot be reused',(await context.request.post(base+'/api/auth/check',{headers,data:{password:'disposable-test-password',otp:used}})).status()===401)
  check('server logout succeeds',(await context.request.post(base+'/api/auth/logout',{headers,data:{}})).status()===200)
  check('revoked cookie cannot access private APIs',(await context.request.get(base+'/api/admin/reports',{headers:{Cookie:'admin_session='+token}})).status()===401)
  await page.goto(base+'/login');await page.getByLabel('Use a recovery code',{exact:true}).check();await page.getByLabel('PASSWORD',{exact:true}).fill('disposable-test-password');await page.getByLabel('Recovery code',{exact:true}).fill('a'.repeat(32))
  await page.getByRole('button',{name:'Access Admin',exact:true}).click();await page.waitForURL(base+'/qa-admin')
  check('recovery-code login works in the actual interface',page.url().endsWith('/qa-admin'))
  check('recovery-code reuse is denied',(await context.request.post(base+'/api/auth/check',{headers,data:{password:'disposable-test-password',recovery_code:'a'.repeat(32)}})).status()===401)
  fs.writeFileSync('.qa/results/mfa-browser.json',JSON.stringify({passed:true,checks},null,2)+'\n')
 }finally{await browser.close();await db.end()}
})().catch(e=>{console.error(e);process.exitCode=1})
