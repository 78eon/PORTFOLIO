import { catalogRoute } from '@/lib/api/catalogRoute'
export const config = { api: { bodyParser: false } }
export default catalogRoute('certifications', false)
