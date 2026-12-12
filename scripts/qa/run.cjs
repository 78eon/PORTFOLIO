const fs=require('node:fs'),path=require('node:path'),net=require('node:net')
const {randomBytes}=require('node:crypto'),{spawn,execFileSync}=require('node:child_process')
const {readOpenLog}=require('./private-files.cjs')
const root=path.resolve(__dirname,'../..'),privateRoot=path.join(root,'.qa','private'),results=path.join(root,'.qa','results')
const mode=process.argv[2]||'integration'
const allowed=['fast','all','extended','integration','security','api','storage','operations','migrations','e2e','accessibility','forms','design','assessment','independent-browser','legacy-compatibility']
if(!allowed.includes(mode))throw Error('Unknown QA suite')
if(process.getuid?.()===0)throw Error('Run disposable PostgreSQL as an unprivileged user')
fs.mkdirSync(privateRoot,{recursive:true,mode:0o700});fs.mkdirSync(results,{recursive:true})
const state=fs.mkdtempSync(path.join(privateRoot,'run-'));fs.chmodSync(state,0o700)
let pgBin=process.env.QA_PG_BIN
if(!pgBin)pgBin=execFileSync('pg_config',['--bindir'],{encoding:'utf8'}).trim()
const pgData=path.join(state,'pg'),pgLog=path.join(state,'postgres.log'),marker=randomBytes(32).toString('hex')
const lock=path.join(privateRoot,'runner.lock')
try{fs.writeFileSync(lock,String(process.pid),{flag:'wx',mode:0o600})}catch{throw Error('Another QA run owns the workspace; do not run builds/installations concurrently. Inspect .qa/private/runner.lock after a crash.')}
let pgStarted=false,server,activeChild,stopping=false,failed=false
const summary={version:1,source_dirty:Boolean(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()),mode,date:new Date().toISOString(),node:process.version,commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),checks:[]}
const env={...process.env,NODE_OPTIONS:'',QA_ENV_FILE:path.join(state,'environment.json'),QA_PG_BIN:pgBin,QA_STATE_DIR:state,QA_OUTPUT:path.join(state,'browser'),QA_CSP_OUTPUT:path.join(state,'csp-browser.json'),QA_OPERATIONS_OUTPUT:path.join(state,'operations-browser.json')}
for(const key of Object.keys(env))if(key.startsWith('PG'))delete env[key]
function tool(name,args){return execFileSync(path.join(pgBin,name),args,{env,encoding:'utf8',timeout:60000,stdio:['ignore','pipe','pipe']})}
function port(){return new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const n=s.address().port;s.close(()=>resolve(n))})})}
async function check(name,command,args,extra={}){
 const start=Date.now(),file=path.join(state,name+'.log'),fd=fs.openSync(file,'wx+',0o600)
 console.log('QA:',name)
 const child=spawn(command,args,{cwd:root,env:{...env,...extra},detached:process.platform!=='win32',stdio:['ignore',fd,fd]})
 activeChild=child
 const watchdog=setTimeout(()=>{try{process.kill(-child.pid,'SIGTERM')}catch{child.kill('SIGTERM')}},300000)
 let result,log
 try{result=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}))});log=readOpenLog(fd)}finally{clearTimeout(watchdog);activeChild=null;fs.closeSync(fd)}
 const count=log.match(/(?:ℹ |# )tests (\d+)/)
 summary.checks.push({name,passed:result.code===0,exit_code:result.code,duration_ms:Date.now()-start,...(count?{tests:Number(count[1])}:{})})
 if(result.code!==0){
  summary.checks.at(-1).failed_tests=log.split('\n').filter(line=>/^\s*(✖|not ok \d+)/.test(line)).slice(0,15).map(line=>line.replace(/[a-f0-9]{24,}/gi,'[redacted]').replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/g,'[redacted]').slice(0,180))
  console.error(`QA failed: ${name}; private diagnostic log: ${file}`);throw Error('Check failed: '+name)}
}
const node=(name,file,args=[])=>check(name,process.execPath,['--require',path.join(root,'scripts/security/local-env.cjs'),file,...args])
const tsx=(name,file,args=[])=>node(name,'node_modules/tsx/dist/cli.mjs',['--tsconfig','jsconfig.json',...(args[0]==='--test'?[...args,file]:[file,...args])])
async function tests(){for(const [name,file]of [['isolation','scripts/security/isolation.cjs'],['unit','scripts/evidence-tests/unit.mjs'],['ecosystem','scripts/evidence-tests/ecosystem.mjs'],['ecosystem-persistence','scripts/evidence-tests/ecosystem-persistence.mjs'],['form-models','scripts/evidence-tests/refactor.mjs'],['security','scripts/security/regression.cjs'],['api','scripts/security/api-validation.cjs'],['reports','scripts/security/reports.cjs'],['mfa','scripts/security/mfa.cjs'],['storage','scripts/security/storage-tests.cjs'],['csp','scripts/security/csp-policy-tests.mjs'],['operations','scripts/security/operations.cjs']])await tsx(name,file,['--test'])}
async function build(){await node('build','node_modules/next/dist/bin/next',['build','--webpack']);await check('bundle-boundary',process.execPath,['scripts/qa/bundle-boundary.cjs'])}
async function preview(){
 const fd=fs.openSync(path.join(state,'server.log'),'w',0o600)
 server=spawn(process.execPath,['--require',path.join(root,'scripts/security/local-env.cjs'),'node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',new URL(env.QA_BASE_URL).port],{cwd:root,env,stdio:['ignore',fd,fd]});fs.closeSync(fd)
 const deadline=Date.now()+60000
 while(Date.now()<deadline){if(server.exitCode!==null)throw Error('Preview exited before readiness');try{if(fs.readFileSync(path.join(state,'server.log'),'utf8').includes('Ready in')){const r=await fetch(env.QA_BASE_URL+'/login');if(r.status===200)return}}catch{}await new Promise(r=>setTimeout(r,150))}
 throw Error('Preview readiness timed out')
}
async function browserSuite(){await node('ecosystem-browser','scripts/qa/ecosystem-browser.cjs');await node('browser','scripts/security/browser.cjs');await node('reports-browser','scripts/security/reports-browser.cjs');await node('contact-browser','scripts/security/operations-browser.cjs');await node('csp-browser','scripts/security/csp-browser.cjs')}
async function outage(){
 await tsx('outage-prepare','scripts/security/outage.cjs',['prepare'])
 tool('pg_ctl',['-D',pgData,'stop','-m','fast','-w']);pgStarted=false
 try{env.QA_EXPECT_OUTAGE='1';await tsx('outage','scripts/security/outage.cjs',['verify'])}finally{delete env.QA_EXPECT_OUTAGE;tool('pg_ctl',['-D',pgData,'-l',pgLog,'start','-w']);pgStarted=true}
 await tsx('outage-recover','scripts/security/outage.cjs',['recover'])
}
async function mfaBrowser(){
 if(server&&server.exitCode===null){const current=server;current.kill('SIGTERM');await new Promise(resolve=>current.once('exit',resolve))}
 env.QA_MFA='1'
 await preview()
 await node('mfa-browser','scripts/security/mfa-browser.cjs')
 delete env.QA_MFA
}
async function cleanup(){
 if(stopping)return;stopping=true
 if(activeChild&&activeChild.exitCode===null){try{process.kill(-activeChild.pid,'SIGTERM')}catch{activeChild.kill('SIGTERM')}}
 if(server&&server.exitCode===null){server.kill('SIGTERM');await new Promise(resolve=>{const timer=setTimeout(()=>{server.kill('SIGKILL');resolve()},5000);server.once('exit',()=>{clearTimeout(timer);resolve()})})}
 if(pgStarted){try{tool('pg_ctl',['-D',pgData,'stop','-m','fast','-w']);pgStarted=false}catch{failed=true;console.error('Owned PostgreSQL shutdown failed; inspect private state')}}
 fs.unlinkSync(lock)
 summary.passed=!failed;summary.finished=new Date().toISOString()
 fs.writeFileSync(path.join(results,mode+'.json'),JSON.stringify(summary,null,2)+'\n')
 // Never publish private logs, certificates, DB files, session fixture JSON or dumps.
 if(!failed)fs.rmSync(state,{recursive:true,force:true})
 console.log('QA summary:',path.join(results,mode+'.json'))
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{failed=true;cleanup().finally(()=>process.exit(1))})
;(async()=>{
 const pgPort=await port(),webPort=process.env.QA_PORT||String(await port())
 env.QA_BASE_URL=`http://localhost:${webPort}`
 tool('initdb',['-D',pgData,'-A','trust','-U','neon_qa','--no-locale','--encoding=UTF8'])
 const cert=path.join(state,'server.crt'),key=path.join(state,'server.key')
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','2','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'],{stdio:'ignore'});fs.chmodSync(key,0o600)
 fs.appendFileSync(path.join(pgData,'postgresql.conf'),`\nlisten_addresses='127.0.0.1'\nport=${pgPort}\nunix_socket_directories='${state.replaceAll("'","''")}'\nssl=on\nssl_cert_file='${cert.replaceAll("'","''")}'\nssl_key_file='${key.replaceAll("'","''")}'\nneon.qa_instance='${marker}'\n`)
 tool('pg_ctl',['-D',pgData,'-l',pgLog,'start','-w']);pgStarted=true
 tool('createdb',['-h','127.0.0.1','-p',String(pgPort),'-U','neon_qa','neon_security_ci'])
 fs.writeFileSync(env.QA_ENV_FILE,JSON.stringify({version:1,marker,pgData,pgBin,state,base:env.QA_BASE_URL,database:`postgresql://neon_qa@127.0.0.1:${pgPort}/neon_security_ci`}),{mode:0o600})
 env.NODE_EXTRA_CA_CERTS=cert
 summary.postgres=tool('postgres',['--version']).trim()
 await node('setup','scripts/security/setup-db.cjs')
 if(['fast','all'].includes(mode))await check('lint',process.execPath,['node_modules/eslint/bin/eslint.js'])
 if(['fast','all','integration'].includes(mode))await check('private-files',process.execPath,['--test','scripts/qa/private-files-tests.cjs'])
 if(['fast','all','integration'].includes(mode)){await check('architecture',process.execPath,['scripts/qa/architecture.cjs']);await check('architecture-tests',process.execPath,['--test','scripts/qa/architecture-tests.cjs']);await tests()}
 if(['fast','all','integration','migrations'].includes(mode))await node('migrations','scripts/security/migration.cjs')
 if(['all','fast','integration'].includes(mode))await node('legacy-compatibility','scripts/qa/legacy-app-compat.cjs')
 if(['all','fast','integration'].includes(mode))await tsx('independent','scripts/security/assessment.cjs')
 if(mode==='legacy-compatibility')await node('legacy-compatibility','scripts/qa/legacy-app-compat.cjs')
 if(mode==='assessment')await tsx('independent','scripts/security/assessment.cjs')
 if(['security','api','storage','operations'].includes(mode))await tsx(mode,`scripts/security/${{security:'regression',api:'api-validation',storage:'storage-tests',operations:'operations'}[mode]}.cjs`,['--test'])
 const web=['all','extended','e2e','accessibility','forms','design','independent-browser'].includes(mode)
 if(['fast','all'].includes(mode)||web)await build()
 if(web){
  await preview()
  if(mode==='design'||mode==='all'&&process.env.QA_VISUAL_PHASE==='after')await tsx('design','scripts/qa/design.cjs')
  if(mode==='independent-browser')await node('independent-browser','scripts/security/independent-browser.cjs')
  if(mode==='design')await node('performance','scripts/qa/performance.cjs')
  if(['all','extended','e2e','forms'].includes(mode)||process.env.QA_FORM_CAPTURE==='1')await node('form-components','scripts/qa/forms.cjs')
  if(['all','extended','e2e'].includes(mode)){
   await browserSuite();await tsx('http','scripts/security/http-validation.cjs');await tsx('withdrawal','scripts/security/withdrawal.cjs')
   await node('dynamic','scripts/qa/dynamic.cjs')
   await node('independent-browser','scripts/security/independent-browser.cjs')
  }
  if(['all','extended','accessibility'].includes(mode))await node('accessibility','scripts/qa/accessibility.cjs')
  if(['all','extended'].includes(mode))await node('retired-graph','scripts/qa/retired-graph.cjs')
  if(['all','extended'].includes(mode)){await node('performance','scripts/qa/performance.cjs');await outage();await mfaBrowser()}
 }
})().catch(error=>{console.error('QA setup/check failed:',error.message?.split('\n')[0]);failed=true;process.exitCode=1}).finally(cleanup)
