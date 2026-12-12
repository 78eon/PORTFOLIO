import { findPublishedById, findAdminById, lockById, deleteContent, withdrawContent, saveContent } from '../../server/contentRepository'
import { securityLog } from '../securityLog'
import { apiRoute } from '../api/http'
import db from '../db'
import { checkAuth } from '../authGuard'
import { failure, problem } from './request'
import { validateContent } from './content'
import { publicRecord } from '../content/public'
import { dateOnly } from '../date'
export function contentRoute(kind, creating = false) {
  return apiRoute(async function handler(req, res) {
    res.setHeader('Cache-Control', 'private, no-store')
    const id = req.query.id
    if (!creating && !/^[a-f0-9-]{36}$/.test(id || ''))
      return res.status(404).json({ error: 'Not found' })
    if (!creating && req.method === 'GET') {
      const authed = await checkAuth(req)
      try {
        const record = authed ? await findAdminById(kind, id) : await findPublishedById(kind, id)
        if (!record) return res.status(404).json({ error: 'Not found' })
        return res.json(authed ? record : publicRecord(record))
      } catch {
        return res.status(503).json({ error: 'Content is unavailable.' })
      }
    }
    let client
    try {
      client = await db.connect()
    } catch {
      return res.status(503).json({
        error: 'Database unavailable. Your changes have not been saved.',
      })
    }
    try {
      await client.query('BEGIN')
      let existing
      if (!creating) {
        existing = await lockById(client, kind, id)
        if (!existing) throw problem('Not found', 404)
        existing[kind === 'writeups' ? 'lab_date' : 'note_date'] = dateOnly(
          existing[kind === 'writeups' ? 'lab_date' : 'note_date'],
        )
      }
      if (req.method === 'DELETE') {
        await deleteContent(client, kind, id)
        await client.query('COMMIT')
        securityLog('content',{resource:kind,outcome:'success',operation:'delete',correlationId:res.getHeader?.('X-Request-ID')})
        return res.status(204).end()
      }
      // Withdrawal must not require repairing unrelated legacy article metadata.
      // The narrow exact-body operation cannot publish or alter other fields.
      if (!creating && req.method === 'PATCH' && req.body?.published === false &&
          Object.keys(req.body).length === 1) {
        const record = await withdrawContent(client, kind, id)
        await client.query('COMMIT')
        securityLog('content',{resource:kind,outcome:'success',operation:'withdraw',correlationId:res.getHeader?.('X-Request-ID')})
        return res.json({ ...record, revalidation_pending: false })
      }
      // Dashboard category-only changes preserve the current publication review.
      const categoryOnly =
        !creating &&
        Object.keys(req.body || {}).length === 1 &&
        typeof req.body.category === 'string'
      const input = categoryOnly
        ? {
            ...req.body,
            security_reviewed: true,
            sensitive_details_reviewed: true,
          }
        : req.body
      const data = await validateContent(input, existing, kind, client)
      const record = await saveContent(client, kind, data, { id, creating, explicitSlug: req.body.slug })
      await client.query('COMMIT')
      securityLog('content',{resource:kind,outcome:'success',operation:data.published?'publish':creating?'create':'update',correlationId:res.getHeader?.('X-Request-ID')})
      // Request-time public reads have no cache regeneration to await.
      res
        .status(creating ? 201 : 200)
        .json({ ...record, revalidation_pending: false })
    } catch (error) {
      try { await client.query('ROLLBACK') } catch { /* Preserve the original failure. */ }
      if (error.code === '23505')
        failure(res, problem('This slug already exists.', 409))
      else
        failure(
          res,
          error.code === '42703' || error.code === '42P01'
            ? { status: 503 }
            : error,
        )
    } finally {
      client.release()
    }
  }, { authenticated: req => req.method !== 'GET', methods: creating ? ['POST'] : ['GET', 'PATCH', 'DELETE'], query: creating ? [] : ['id'], limit: 1048576 })
}
