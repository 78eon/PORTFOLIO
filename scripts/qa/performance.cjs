const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
require('./environment.cjs').verify()
;(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_PATH,args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'}),errors=[]
  page.on('pageerror',error=>errors.push(error.name))
  await page.addInitScript(()=>{
   window.__vitals={lcp_ms:null,cls:0,long_task_blocking_ms:0}
   new PerformanceObserver(list=>{for(const e of list.getEntries())window.__vitals.lcp_ms=e.startTime}).observe({type:'largest-contentful-paint',buffered:true})
   new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__vitals.cls+=e.value}).observe({type:'layout-shift',buffered:true})
   new PerformanceObserver(list=>{for(const e of list.getEntries())window.__vitals.long_task_blocking_ms+=Math.max(0,e.duration-50)}).observe({type:'longtask',buffered:true})
  })
  const response=await page.goto(process.env.QA_BASE_URL);if(response.status()!==200)throw Error('Performance route unavailable')
  await page.waitForLoadState('networkidle')
  const metrics=await page.evaluate(()=>({ ...window.__vitals,ttfb_ms:performance.getEntriesByType('navigation')[0].responseStart,initial_js:performance.getEntriesByType('resource').filter(e=>e.initiatorType==='script').map(e=>({path:new URL(e.name).pathname,transfer_bytes:e.transferSize})) }))
  fs.writeFileSync(path.join('.qa','results','performance.json'),JSON.stringify({conditions:'Single local headless mobile viewport, no throttling, reduced motion; informational, not Lighthouse/field INP. Long-task blocking is observed-window sum, NOT standardized TBT.',browser:browser.version(),...metrics,errors},null,2)+'\n')
  if(errors.length)throw Error('Browser runtime errors')
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
