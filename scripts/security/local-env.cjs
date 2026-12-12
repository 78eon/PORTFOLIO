// TEST-ONLY preload: never import from application code or deployment settings.
const { scryptSync } = require('node:crypto')
const { verify } = require('../qa/environment.cjs')
const data=verify()
process.env.DATABASE_URL=data.database
process.env.QA_PG_BIN=data.pgBin
process.env.QA_STATE_DIR=data.state
process.env.QA_BASE_URL=data.base
process.env.QA_DISPOSABLE='1'
process.env.ADMIN_PASSWORD_HASH='scrypt$'+'ab'.repeat(16)+'$'+scryptSync('disposable-test-password','ab'.repeat(16),64,{N:32768,r:8,p:3,maxmem:64*1024*1024}).toString('hex')
process.env.SESSION_SECRET='cd'.repeat(32)
process.env.ADMIN_PATH='qa-admin'
process.env.CONTACT_RETENTION_ENABLED='false'
process.env.CONTACT_RETENTION_DAYS='90'
// Strip provider/ingress overrides before Next reads local dotenv files.
process.env.VERCEL='0'
for(const name of ['CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET','CLOUDINARY_CLOUD_NAME','CLOUDINARY_UPLOAD_PRESET','CLOUDINARY_URL'])process.env[name]=''

// Never inherit a real second-factor configuration into disposable QA.
process.env.ADMIN_MFA_REQUIRED=process.env.QA_MFA==='1'?'true':'false'
process.env.ADMIN_TOTP_SECRET=process.env.QA_MFA==='1'?'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ':''
process.env.ADMIN_RECOVERY_CODE_HASHES=process.env.QA_MFA==='1'?require('node:crypto').createHash('sha256').update('a'.repeat(32)).digest('hex'):''
