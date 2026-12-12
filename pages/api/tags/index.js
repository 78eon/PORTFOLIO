import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { rows } = await db.query('SELECT id, created_at, name, color FROM tags ORDER BY name ASC')
  res.json(rows)
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['GET'] })
