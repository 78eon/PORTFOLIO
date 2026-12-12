const { randomUUID } = require('node:crypto')
const { Pool } = require('pg')
const { safeTarget } = require('./migrate.cjs')
function settings(env = process.env) {
  const days = Number(env.CONTACT_RETENTION_DAYS || 90)
  if (!Number.isInteger(days) || days < 1 || days > 3650) throw new Error('Invalid contact retention days')
  return { days, contacts: env.CONTACT_RETENTION_ENABLED === 'true' }
}
async function maintenance(pool, { apply = false, batch = 100, env = process.env } = {}) {
  if (!Number.isInteger(batch) || batch < 1 || batch > 1000) throw new Error('Invalid batch size')
  const config = settings(env)
  const predicates = {
    contacts: ['created_at < NOW() - ($1::int * INTERVAL \'1 day\')', [config.days]],
    admin_sessions: ["expires_at <= NOW() OR last_seen_at <= NOW() - INTERVAL '30 minutes'", []],
    rate_limits: ['reset_at < NOW()', []],
  }
  const client = await pool.connect()
  const result = { dry_run: !apply, contact_retention_enabled: config.contacts, days: config.days, counts: {} }
  try {
    await client.query('BEGIN')
    await client.query("SET LOCAL lock_timeout='1s'; SET LOCAL statement_timeout='5s'")
    for (const [table, [where, params]] of Object.entries(predicates)) {
      if (table === 'contacts' && !config.contacts) { result.counts[table] = 0; continue }
      const pk = table === 'admin_sessions' ? 'token_hash' : table === 'rate_limits' ? 'ip' : 'id'
      // Row locks and SKIP LOCKED prevent concurrent cleanup/count races. Only one
      // bounded batch per invocation. Active session/limiter updates share row locks.
      const order = table === 'contacts' ? 'created_at,id' : table === 'rate_limits' ? 'reset_at,ip' : 'expires_at,token_hash'
      const selected = await client.query(`SELECT ${pk} FROM ${table} WHERE ${where} ORDER BY ${order} LIMIT ${batch} FOR UPDATE SKIP LOCKED`, params)
      if (apply && selected.rows.length) await client.query(`DELETE FROM ${table} WHERE ${pk} = ANY($1::text[]${pk === 'id' ? '::uuid[]' : ''})`, [selected.rows.map(row => row[pk])])
      result.counts[table] = selected.rows.length
    }
    // Recovery proofs remain spent until an explicit credential-set rotation.
    // TOTP counters are valid for at most a short clock window, never two days.
    const proofs=await client.query("SELECT credential_version,proof_hash FROM admin_mfa_uses WHERE kind='totp' AND used_at<NOW()-INTERVAL '2 days' ORDER BY used_at LIMIT $1 FOR UPDATE SKIP LOCKED",[batch])
    if(apply)for(const proof of proofs.rows)await client.query('DELETE FROM admin_mfa_uses WHERE credential_version=$1 AND proof_hash=$2',[proof.credential_version,proof.proof_hash])
    result.counts.mfa_totp_proofs=proofs.rowCount
    await client.query(apply ? 'COMMIT' : 'ROLLBACK')
    return result
  } catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error }
  finally { client.release() }
}
module.exports = { maintenance, settings }
if (require.main === module) {
  const args = process.argv.slice(2)
  if (args.some(x => !['--apply', '--dry-run'].includes(x)) || args.length > 1) throw new Error('Use --dry-run or --apply')
  const pool = new Pool({ connectionString: safeTarget(), connectionTimeoutMillis: 5000 })
  maintenance(pool, { apply: args.includes('--apply') }).then(result => console.log(JSON.stringify({timestamp:new Date().toISOString(),event:'maintenance',outcome:'success',operation:'cleanup',correlation_id:randomUUID(),...result})))
    .catch(() => { console.error('Maintenance failed; no sensitive data logged.'); process.exitCode = 1 }).finally(() => pool.end())
}
