const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync,spawnSync}=require('node:child_process')
const root=path.resolve(__dirname,'../..'),binary=process.env.GITLEAKS_BIN||path.join(root,'.qa/tools/gitleaks')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'neon-secret-scan-')),results=path.join(root,'.qa/results')
fs.mkdirSync(results,{recursive:true})
let failed=false
try{
 const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean)
 // Scan an explicit source snapshot, not ignored .env files/owned DBs/dependencies.
 // Opaque prototype files are not CI source, but tracked files are always scanned.
 const tracked=new Set(execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0'))
 for(const file of paths){
  if(!tracked.has(file)&&(file==='neon-cyber-webgl.zip'||file.startsWith('neon-cyber-webgl/')))continue
  if(!fs.statSync(file).isFile())continue
  const dest=path.join(temp,'source',file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest)
 }
 const history=process.argv.includes('--history')
 const report=path.join(temp,'findings.json')
 const scan=spawnSync(binary,['dir',path.join(temp,'source'),'--config',path.join(root,'.gitleaks.toml'),'--redact=100','--ignore-gitleaks-allow','--no-banner','--report-format','json','--report-path',report],{encoding:'utf8'})
 const findings=fs.existsSync(report)?JSON.parse(fs.readFileSync(report,'utf8')):[]
 let historyScan,historyFindings=[]
 if(history){
  const report=path.join(temp,'history.json')
  historyScan=spawnSync(binary,['git',root,'--log-opts=HEAD','--config',path.join(root,'.gitleaks.toml'),'--ignore-gitleaks-allow','--redact=100','--no-banner','--report-format','json','--report-path',report],{encoding:'utf8',timeout:120000})
  if(fs.existsSync(report))historyFindings=JSON.parse(fs.readFileSync(report,'utf8'))
 }
 const summary={version:execFileSync(binary,['version'],{encoding:'utf8'}).trim(),scope:history?'Authored source snapshot and current HEAD ancestry':'Authored source snapshot only',passed:scan.status===0&&(!history||historyScan.status===0),findings:[...findings,...historyFindings].map(f=>({rule:f.RuleID,file:path.isAbsolute(f.File)?path.relative(path.join(temp,'source'),f.File):f.File,line:f.StartLine}))}
 fs.writeFileSync(path.join(results,'secrets.json'),JSON.stringify(summary,null,2)+'\n')
 if(!summary.passed){failed=true;console.error('Secret scan failed. See sanitized .qa/results/secrets.json; no credential values printed.')}
 else console.log('Secret scan passed')
}finally{fs.rmSync(temp,{recursive:true,force:true})}
if(failed)process.exitCode=1
