const { Pool } = require('pg')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const directory = path.resolve(__dirname, '../../db')
function safeTarget() {
  const url = new URL(process.env.DATABASE_URL || 'http://invalid')
  const qa = process.env.QA_DISPOSABLE === '1' && url.hostname === '127.0.0.1' && /^\/neon_security_[a-z0-9_]+$/.test(url.pathname)
  const dev = process.env.DEVELOPMENT_DATABASE === '1' && ['127.0.0.1', 'db'].includes(url.hostname) && url.pathname === '/neon_dev'
  if(qa) {
    const descriptor=require('../qa/environment.cjs').verify()
    if(new URL(descriptor.database).href!==url.href)throw new Error('QA connection must match the owned descriptor')
  }
  if (!qa && !dev) throw new Error('Explicit disposable loopback or Compose development database required')
  return url.href
}
async function migrate(pool, { status = false, directory: dir = directory } = {}) {
  const client = await pool.connect()
  let locked = false
  try {
    await client.query("SET lock_timeout='3s'")
    const lock = await client.query('SELECT pg_try_advisory_lock(786304) AS locked')
    if (!lock.rows[0].locked) throw new Error('Another migration is running')
    locked = true
    const names = fs.readdirSync(dir).filter(x => /^migration_\d{3}\.sql$/.test(x)).sort()
    names.forEach((name, i) => { if (Number(name.match(/\d+/)[0]) !== i + 1) throw new Error('Migration numbering gap') })
    const files = ['init.sql', ...names]
    const exists = (await client.query("SELECT to_regclass('public.schema_migrations') AS name")).rows[0].name
    const rows = exists ? (await client.query('SELECT name,checksum FROM schema_migrations')).rows : []
    if (rows.some(row => !files.includes(row.name))) throw new Error('Database migration history is newer than source')
    const applied = new Set(rows.map(row=>row.name))
    const firstPending = files.findIndex(name=>!applied.has(name))
    if(firstPending>=0 && files.slice(firstPending).some(name=>applied.has(name))) throw new Error('Migration history is not contiguous')
    const sources = files.map(name => {
      const source = fs.readFileSync(path.join(dir,name),'utf8')
      const checksum = createHash('sha256').update(source).digest('hex')
      const previous = rows.find(row=>row.name===name)
      if(previous && previous.checksum!==checksum) throw new Error(`Migration checksum mismatch: ${name}`)
      return {name,source,checksum,previous}
    })
    const result = []
    for (const {name,source,checksum,previous} of sources) {
      result.push({ name, applied: Boolean(previous) })
      if (status || previous) continue
      // Existing historical files contain their own BEGIN/COMMIT. Own the transaction
      // here so SQL and history commit together. Future nontransactional SQL needs a
      // separately reviewed runner; never silently execute it without a transaction.
      const sql = source.replace(/^\s*(BEGIN|COMMIT);\s*$/gmi, '')
      await client.query('BEGIN')
      try {
        await client.query("SET LOCAL statement_timeout='30s'")
        await client.query('CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())')
        await client.query(sql)
        await client.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [name, checksum])
        await client.query('COMMIT')
        result[result.length-1].applied = true
      } catch {
        await client.query('ROLLBACK')
        throw new Error(`Migration failed and rolled back: ${name}`)
      }
    }
    return result
  } finally {
    if (locked) await client.query('SELECT pg_advisory_unlock(786304)').catch(() => {})
    await client.query('RESET lock_timeout').catch(() => {})
    client.release()
  }
}
function migrationMessage(error) {
  const message=error?.message
  return /^(Migration (checksum mismatch|failed and rolled back): (init|migration_\d{3})\.sql|Migration numbering gap|Migration history is not contiguous|Another migration is running|Database migration history is newer than source)$/.test(message || '') ? message : 'Migration operation failed; inspect schema and connectivity privately.'
}
module.exports = { migrate, safeTarget, migrationMessage }
if (require.main === module) {
  const args = process.argv.slice(2)
  if (args.some(x => x !== '--status')) throw new Error('Only --status is supported')
  const pool = new Pool({ connectionString: safeTarget(), connectionTimeoutMillis: 5000 })
  migrate(pool, { status: args.includes('--status') }).then(rows => console.log(JSON.stringify(rows)))
    .catch(error => { console.error(migrationMessage(error)); process.exitCode = 1 })
    .finally(() => pool.end())
}
