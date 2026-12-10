// Owner runs this locally in a trusted terminal; never invoke in CI/log pipelines.
const {Secret,TOTP}=require('otpauth'),{randomBytes,createHash}=require('node:crypto')
if(process.argv.slice(2).join(' ')==='--help'){
 console.log('Usage: node scripts/security/enrol-totp.cjs --generate (trusted interactive terminal only). Store the seed in the server secret manager and recovery codes offline. Never redirect output or commit it.');process.exit(0)
}
if(process.argv.slice(2).join(' ')!=='--generate'||!process.stdout.isTTY)throw Error('Trusted interactive terminal required; use --help')
const secret=new Secret({size:20}),codes=Array.from({length:10},()=>randomBytes(16).toString('hex'))
console.log('ADMIN_MFA_REQUIRED=true\nADMIN_TOTP_SECRET='+secret.base32+'\nADMIN_RECOVERY_CODE_HASHES='+codes.map(c=>createHash('sha256').update(c).digest('hex')).join(','))
console.log('Authenticator enrollment URI (contains secret; keep private):\n'+new TOTP({issuer:'NEON',label:'Administrator',algorithm:'SHA1',digits:6,period:30,secret}).toString())
console.log('One-time recovery codes: store offline, not in server environment:\n'+codes.join('\n'))
