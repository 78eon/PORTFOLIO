const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process'),{randomBytes}=require('node:crypto')
const {descriptor}=require('./environment.cjs')
test('missing owned descriptor rejects direct destructive suite setup',()=>{
 const before=process.env.QA_ENV_FILE;delete process.env.QA_ENV_FILE
 try{assert.throws(()=>descriptor(),/Owned QA/)}finally{if(before)process.env.QA_ENV_FILE=before}
})
test('unsafe URL and permissive descriptor cannot authorize tests',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'neon-guard-')),file=path.join(temp,'env.json'),before=process.env.QA_ENV_FILE
 try{
  process.env.QA_ENV_FILE=file;fs.writeFileSync(file,JSON.stringify({version:1,marker:'a'.repeat(64),database:'postgresql://user@remote.invalid/neon_security_qa',pgData:temp,pgBin:temp}),{mode:0o600});assert.throws(()=>descriptor(),/Invalid disposable/)
  fs.chmodSync(file,0o644);assert.throws(()=>descriptor(),/private owned/)
 }finally{if(before)process.env.QA_ENV_FILE=before;else delete process.env.QA_ENV_FILE;fs.rmSync(temp,{recursive:true,force:true})}
})
test('CodeQL high severity gates include extension rule packs; warnings stay visible',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'neon-sarif-')),file=path.join(temp,'js.sarif')
 const run=severity=>({version:'2.1.0',runs:[{tool:{extensions:[{rules:[{id:'rule',properties:{'security-severity':severity}}]}]},results:[{ruleId:'rule',level:'warning'}]}]})
 try{
  fs.writeFileSync(file,JSON.stringify(run('5')));assert.equal(spawnSync(process.execPath,['scripts/qa/codeql-gate.cjs',temp]).status,0)
  fs.writeFileSync(file,JSON.stringify(run('8')));assert.equal(spawnSync(process.execPath,['scripts/qa/codeql-gate.cjs',temp]).status,1)
  fs.writeFileSync(file,'{}');assert.notEqual(spawnSync(process.execPath,['scripts/qa/codeql-gate.cjs',temp]).status,0)
  fs.unlinkSync(file);assert.notEqual(spawnSync(process.execPath,['scripts/qa/codeql-gate.cjs',temp]).status,0)
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})
test('real Gitleaks detects synthetic canary and accepts marker-only fixture',()=>{
 const tool=process.env.GITLEAKS_BIN||'.qa/tools/gitleaks'
 const scan=input=>spawnSync(tool,['stdin','--config','.gitleaks.toml','--redact=100','--no-banner'],{input,encoding:'utf8'})
 const canary='GITHUB_TOKEN=ghp_'+randomBytes(27).toString('base64').replaceAll('+','A').replaceAll('/','B')
 assert.equal(scan(canary).status,1,'Expected scanner to reject synthetic key-shaped canary')
 assert.equal(scan('-----BEGIN PRIVATE KEY-----').status,0,'No key material in intentional marker')
})

test('workflows pin executable actions and avoid privileged PR execution or production secrets',()=>{
 assert.match(fs.readFileSync('.github/workflows/extended-qa.yml','utf8'),/apt-get install[^\n]*poppler-utils/, 'Extended browser PDF checks require Poppler')
 for(const file of fs.readdirSync('.github/workflows').filter(x=>x.endsWith('.yml'))){
  const source=fs.readFileSync(path.join('.github/workflows',file),'utf8')
  if(['ci.yml','extended-qa.yml'].includes(file))assert.match(source,/fetch-depth: 0/, 'Rollback compatibility fixtures require the public ancestor source')
  assert.doesNotMatch(source,/pull_request_target|secrets\./)
  for(const match of source.matchAll(/uses:\s*([^\s#]+)/g))assert.match(match[1],/^[a-zA-Z0-9_./-]+@[a-f0-9]{40}$/)
  assert.match(source,/permissions:\n  contents: read/);assert.match(source,/timeout-minutes:/)
 }
})

test('publication branch runs CI and security while its automatic Vercel Git deployments are disabled',()=>{
 const config=JSON.parse(fs.readFileSync('vercel.json','utf8'))
 assert.deepEqual(config.git.deploymentEnabled,{'release/neon-public-v1':false,'release/neon-public-v1-0':false})
 for(const file of ['ci.yml','security.yml']){
  const source=fs.readFileSync(path.join('.github/workflows',file),'utf8')
  assert.match(source,/push:\n    branches: \[main, 'security\/\*\*', 'release\/neon-public-v1', 'release\/neon-public-v1-0'\]/)
 }
})

test('artifact exporter discards raw logs, credentials and unapproved metadata',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'neon-artifacts-')),source=path.join(temp,'results'),target=path.join(temp,'artifacts')
 fs.mkdirSync(source)
 try{
  fs.writeFileSync(path.join(source,'all.json'),JSON.stringify({version:1,checks:[{name:'unit',passed:false,request_body:'secret-canary'}],cookies:'secret-canary'}))
  fs.writeFileSync(path.join(source,'private-dump.json'),'secret-canary')
  const result=spawnSync(process.execPath,['scripts/qa/artifacts.cjs'],{env:{...process.env,QA_RESULTS_DIR:source,QA_ARTIFACTS_DIR:target}})
  assert.equal(result.status,0);assert.deepEqual(fs.readdirSync(target),['all.json']);assert.doesNotMatch(fs.readFileSync(path.join(target,'all.json'),'utf8'),/secret-canary|cookies|request_body/)
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})

test('legacy mutating suites reject QA flag/name without owned server proof',()=>{
 for(const file of ['scripts/qa/admin-regression.cjs','scripts/qa/portfolio-regression.cjs','scripts/evidence-tests/integration.cjs']){
  const result=spawnSync(process.execPath,[file],{env:{...process.env,QA_ENV_FILE:'',QA_DISPOSABLE:'1',QA_PASSWORD:'synthetic'},timeout:10000})
  assert.notEqual(result.status,0);assert.match(result.stderr.toString(),/Owned QA environment required/)
 }
})
