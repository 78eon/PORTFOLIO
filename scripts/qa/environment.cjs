const fs = require('node:fs'), path = require('node:path')
const { execFileSync } = require('node:child_process')
function descriptor() {
  const filename=process.env.QA_ENV_FILE
  if(!filename)throw Error('Owned QA environment required. Use npm test or npm run test:all.')
  const stat=fs.lstatSync(filename)
  if(!stat.isFile()||stat.isSymbolicLink()||(stat.mode&0o077)||stat.uid!==process.getuid?.())throw Error('QA descriptor must be a private owned regular file')
  const data=JSON.parse(fs.readFileSync(filename,'utf8'))
  const url=new URL(data.database)
  if(data.version!==1||!/^[a-f0-9]{64}$/.test(data.marker)||url.hostname!=='127.0.0.1'||url.username!=='neon_qa'||url.password||url.search||url.hash||!/^\/neon_security_[a-z0-9_]+$/.test(url.pathname)||!path.isAbsolute(data.pgData)||!path.isAbsolute(data.pgBin))throw Error('Invalid disposable descriptor')
  const base=new URL(data.base)
  if(base.protocol!=='http:'||!['localhost','127.0.0.1'].includes(base.hostname)||base.username||base.password||base.search||base.hash)throw Error('Invalid local preview URL')
  return data
}
function verify(data=descriptor()) {
  const target=path.resolve(__dirname,'../security/outage.cjs'),cli=path.resolve(__dirname,'../../node_modules/tsx/dist/cli.mjs')
  const direct=process.argv.length===3&&path.resolve(process.argv[1])===target&&process.argv[2]==='verify'
  const throughTsx=process.argv.length===6&&path.resolve(process.argv[1])===cli&&process.argv[2]==='--tsconfig'&&process.argv[3]==='jsconfig.json'&&path.resolve(process.argv[4])===target&&process.argv[5]==='verify'
  if(process.env.QA_EXPECT_OUTAGE==='1' && (direct||throughTsx)) {
    const config=fs.readFileSync(path.join(data.pgData,'postgresql.conf'),'utf8')
    if(!config.includes(`neon.qa_instance='${data.marker}'`)||fs.existsSync(path.join(data.pgData,'postmaster.pid')))throw Error('Expected owned cluster to be stopped')
    return data
  }
  // The randomly owned cluster marker is configured by initdb's operator. This
  // check runs before loading any test handler that may mutate/drop databases.
  const url=new URL(data.database)
  const pgEnv={...process.env,PGHOST:url.hostname,PGPORT:url.port,PGUSER:url.username,PGDATABASE:url.pathname.slice(1),PGSSLMODE:'disable',PGPASSWORD:'',PGHOSTADDR:url.hostname,PGOPTIONS:''}
  delete pgEnv.PGSERVICE;delete pgEnv.PGSERVICEFILE
  const actual=execFileSync(path.join(data.pgBin,'psql'),['-X','-At','-v','ON_ERROR_STOP=1','-c',"SELECT current_setting('neon.qa_instance',true)"],{encoding:'utf8',timeout:10000,stdio:['ignore','pipe','pipe'],env:pgEnv}).trim()
  if(actual!==data.marker)throw Error('Refusing tests: disposable server marker mismatch')
  return data
}
function pgTool(name) {
  if(process.env.QA_PG_BIN)return path.join(process.env.QA_PG_BIN,name)
  return name
}
module.exports={descriptor,verify,pgTool}
