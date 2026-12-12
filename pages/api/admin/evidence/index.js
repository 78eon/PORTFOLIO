import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'
import { failure, problem } from '@/lib/evidence/request'
async function handler(req, res) {
  try {
    const offset = Number(req.query.offset || 0)
    if (!Number.isInteger(offset) || offset < 0 || offset > 1000000)
      throw problem('Invalid library page.')
    const ids =
      typeof req.query.ids === 'string' && req.query.ids
        ? req.query.ids.split(',')
        : []
    if (ids.length > 64 || ids.some((id) => !/^[a-f0-9-]{36}$/.test(id)))
      throw problem('Invalid selected evidence.')
    const { rows } = await db.query(
      "SELECT * FROM evidence_assets WHERE status='verified' ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $1",
      [offset],
    )
    const selected =
      offset === 0 && ids.length
        ? (
            await db.query(
              "SELECT * FROM evidence_assets WHERE status='verified' AND id=ANY($1::uuid[])",
              [ids],
            )
          ).rows
        : []
    res.json({
      assets: [
        ...new Map(
          [...rows, ...selected].map((asset) => [asset.id, asset]),
        ).values(),
      ],
      nextOffset: rows.length === 50 ? offset + 50 : null,
    })
  } catch (error) {
    failure(res, error.code === '42P01' ? { status: 503 } : error)
  }
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['GET'], authenticated:true, query:['offset','ids'] })
