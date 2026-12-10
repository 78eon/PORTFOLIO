import { createHmac } from 'node:crypto'
import db from '../lib/db'
import { credentialVersion,makeToken,revokeSession } from '../lib/authGuard'
import { mfaConfiguration,totpCounter,recoveryDigest } from '../lib/mfa'
// Proof consumption, old-session revocation and new-session creation commit together.
export async function createLoginSession(req,factors) {
  const config=mfaConfiguration()
  const client=await db.connect()
  try {
    await client.query('BEGIN')
    if(config.enabled) {
      const kind=factors.recovery_code?'recovery':'totp'
      const proof=kind==='recovery'?recoveryDigest(factors.recovery_code):totpCounter(factors.otp,config)
      if(proof===null||kind==='recovery'&&!config.recovery.includes(proof)){await client.query('ROLLBACK');return null}
      const hash=createHmac('sha256',process.env.SESSION_SECRET).update(kind+':'+proof).digest('hex')
      const result=await client.query('INSERT INTO admin_mfa_uses(credential_version,proof_hash,kind) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING proof_hash',[credentialVersion(),hash,kind])
      if(!result.rowCount){await client.query('ROLLBACK');return null}
    }
    await revokeSession(req,client)
    const token=await makeToken(client)
    await client.query('COMMIT')
    return token
  }catch(error){await client.query('ROLLBACK').catch(()=>{});throw error}finally{client.release()}
}
