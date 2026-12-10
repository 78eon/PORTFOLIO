const {chromium}=require('playwright'),{AxeBuilder}=require('@axe-core/playwright'),assert=require('node:assert/strict')
require('./environment.cjs').verify()
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const context=await browser.newContext({reducedMotion:'reduce'})
  const page=await context.newPage()
  for(const route of ['/','/login','/notes','/privacy']){
   const res=await page.goto(process.env.QA_BASE_URL+route);assert.equal(res.status(),200)
   const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze()
   assert.deepEqual(result.violations.map(x=>x.id),[],route);console.log('PASS automated axe:',route)
  }
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
