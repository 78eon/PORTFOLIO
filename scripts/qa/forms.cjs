const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
require('./environment.cjs').verify()
;(async()=>{
 const owned=[]
 let context
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.QA_CHROMIUM_PATH})
 try{
  context=await browser.newContext({reducedMotion:'reduce',viewport:{width:1024,height:768}})
  const page=await context.newPage(),errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  await context.addInitScript(()=>localStorage.setItem('cookie_consent','declined'))
  await page.goto(process.env.QA_BASE_URL+'/login');await page.getByLabel('PASSWORD').fill('disposable-test-password');await page.getByRole('button',{name:'Access Admin'}).click();await page.waitForURL(process.env.QA_BASE_URL+'/qa-admin')
  await page.route('**/api/tags',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Service temporarily unavailable.'})}))
  await page.goto(process.env.QA_BASE_URL+'/qa-admin/new')
  await page.getByLabel('TITLE *',{exact:true}).fill('Retained without tag suggestions')
  await page.waitForLoadState('networkidle')
  assert.equal(await page.getByLabel('TITLE *',{exact:true}).inputValue(),'Retained without tag suggestions')
  await page.unroute('**/api/tags')
  for(const kind of ['writeups','notes']){
   await page.goto(process.env.QA_BASE_URL+(kind==='notes'?'/qa-admin/notes/new':'/qa-admin/new'))
   await page.getByLabel('TITLE *',{exact:true}).fill('Synthetic form contract')
   await page.locator('input[type=date]').fill('2026-12-01')
   await page.getByRole('button',{name:/^\+ Add reference$/i}).click()
   await page.getByLabel('Reference label',{exact:true}).fill('Technical reference')
   await page.getByLabel('Reference URL',{exact:true}).fill('https://example.invalid/reference')
   const region=page.getByLabel('Reference label',{exact:true}).locator('..')
   for(const width of [390,1024]){
    await page.setViewportSize({width,height:768});await region.scrollIntoViewIfNeeded()
    if(process.env.QA_CAPTURE_DIR){fs.mkdirSync(process.env.QA_CAPTURE_DIR,{recursive:true});await region.screenshot({path:path.join(process.env.QA_CAPTURE_DIR,kind+'-'+width+'.png'),animations:'disabled'})}
    assert.equal(await page.getByLabel('Reference URL',{exact:true}).inputValue(),'https://example.invalid/reference')
    if(kind==='writeups'){const bounds=await region.evaluate(el=>({row:el.getBoundingClientRect().toJSON(),url:el.querySelector('input[type=url]').getBoundingClientRect().toJSON()}));assert.ok(bounds.url.width>=60 && bounds.url.right<=bounds.row.right+1,'reference URL must remain visible within its row')}
   }
   await region.getByRole('button',{name:'Remove reference'}).click();assert.equal(await page.getByLabel('Reference label',{exact:true}).count(),0)
  }
  await page.goto(process.env.QA_BASE_URL+'/qa-admin/notes/new')
  await page.getByLabel('TITLE *',{exact:true}).fill('Synthetic form persistence')
  await page.getByLabel('SHORT DESCRIPTION *',{exact:true}).fill('Synthetic summary')
  await page.locator('#note-content').fill('## Technical note\n\n```sh\necho safe\n```')
  await page.route('**/api/admin/notes/create',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Service temporarily unavailable.'})}))
  await page.getByRole('button',{name:'Save Note',exact:true}).click()
  await page.getByRole('alert').filter({hasText:'Service temporarily unavailable'}).waitFor()
  assert.equal(await page.getByLabel('TITLE *',{exact:true}).inputValue(),'Synthetic form persistence')
  await page.unroute('**/api/admin/notes/create')
  const [saved]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/admin/notes/create')&&r.request().method()==='POST'),page.getByRole('button',{name:'Save Note',exact:true}).click()])
  assert.equal(saved.status(),201);const note=await saved.json();owned.push(note.id);assert.equal(note.published,false)
  await page.waitForURL(process.env.QA_BASE_URL+'/qa-admin/notes')
  assert.deepEqual(errors,[])
  console.log('PASS unavailable tag suggestions retain editor state without runtime errors')
  console.log('PASS note save failure recovery and confirmed draft save')
  console.log('PASS reference editor add/update/remove and responsive form state for both content types')
 }finally{if(context)for(const id of owned)await context.request.delete(process.env.QA_BASE_URL+'/api/notes/'+id,{headers:{Origin:process.env.QA_BASE_URL}});await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
