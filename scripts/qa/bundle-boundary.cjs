const fs=require('node:fs'),path=require('node:path')
function scan(directory){
 const failures=[]
 function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const file=path.join(dir,entry.name)
  if(entry.isDirectory())walk(file)
  else if(file.endsWith('.js')&&/ADMIN_TOTP_SECRET|ADMIN_RECOVERY_CODE_HASHES|ADMIN_PASSWORD_HASH|SESSION_SECRET|DATABASE_URL|credential_version|token_hash/.test(fs.readFileSync(file,'utf8')))failures.push(file)
 }}
 walk(directory);return failures
}
module.exports={scan}
if(require.main===module){const failures=scan('.next/static');if(failures.length){console.error('Unexpected server-only markers in browser chunks:',failures);process.exitCode=1}else console.log('Browser build contains no configured server credential/session-store markers')}
