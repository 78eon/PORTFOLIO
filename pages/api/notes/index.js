import { apiRoute } from '@/lib/api/http'
import db from '@/lib/db'

async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end()
  const { rows } = await db.query(
    'SELECT id, title, slug, note_date, category, summary FROM notes WHERE published = true ORDER BY note_date DESC'
  )
  res.json(rows)
}

export const config = { api: { bodyParser: false } }

export default apiRoute(handler, { methods:['GET'] })
