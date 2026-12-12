import db from '../lib/db'
import { contentFields } from '../lib/content/contracts'
import { httpError } from '../lib/api/errors'

// Only these two known tables may enter SQL. Callers retain the transaction;
// all locks, evidence validation and saves must use that same client.
function table(kind) {
  if (typeof kind !== 'string' || !Object.hasOwn(contentFields, kind)) throw new Error('Unknown content kind')
  return kind
}
export async function findPublishedById(kind, id) {
  const { rows } = await db.query(
    `SELECT * FROM ${table(kind)} WHERE id=$1 AND published=true`, [id],
  )
  return rows[0]
}
export async function findAdminById(kind, id) {
  const { rows } = await db.query(`SELECT * FROM ${table(kind)} WHERE id=$1`, [id])
  return rows[0]
}
export async function lockById(client, kind, id) {
  const { rows } = await client.query(
    `SELECT * FROM ${table(kind)} WHERE id=$1 FOR UPDATE`, [id],
  )
  return rows[0]
}
export async function deleteContent(client, kind, id) {
  await client.query(`DELETE FROM ${table(kind)} WHERE id=$1`, [id])
}
export async function withdrawContent(client, kind, id) {
  const { rows } = await client.query(
    `UPDATE ${table(kind)} SET published=false WHERE id=$1 RETURNING *`, [id],
  )
  return rows[0]
}
export async function saveContent(client, kind, data, { id, creating, explicitSlug }) {
  table(kind)
  const desired = data.slug || data.title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'report'
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(desired) || desired.length > 100)
    throw httpError('Slug must contain lowercase words separated by hyphens.')
  let slug = desired
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [kind + ':' + desired])
  if (creating) {
    let suffix = 2
    while ((await client.query(`SELECT id FROM ${kind} WHERE slug=$1`, [slug])).rows.length) {
      if (explicitSlug) throw httpError('This slug already exists.', 409)
      slug = desired + '-' + suffix++
    }
  }
  const fields = contentFields[kind]
  const values = fields.map(field => {
    const value = field === 'slug' ? slug : data[field]
    if(field==='lab_details')return JSON.stringify(value||{})
    if (['refs', 'screenshots', 'evidence_ids'].includes(field)) return JSON.stringify(value || [])
    if (['tools_used', 'tags', 'ecosystem_ids'].includes(field)) return value || []
    if (field === 'cvss_score') return value === '' || value == null ? null : Number(value)
    if (field.startsWith('impact_')) return value || 'None'
    if (field === 'published') return value
    return value ?? ''
  })
  const sql = creating
    ? `INSERT INTO ${kind}(${fields.join(',')}) VALUES(${fields.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`
    : `UPDATE ${kind} SET ${fields.map((f, i) => f + '=$' + (i + 1)).join(',')} WHERE id=$${values.length + 1} RETURNING *`
  if (!creating) values.push(id)
  const { rows } = await client.query(sql, values)
  return rows[0]
}
