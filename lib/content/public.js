import { safeLink } from '../evidence/policy'

export function publicRecord(record) {
  if (!record) return record
  // Explicit public contract: future columns stay private until approved here.
  const fields = ['id', 'title', 'slug', 'created_at', 'updated_at', 'lab_date',
    'lab_details', 'note_date', 'category', 'overview', 'summary', 'content', 'examples',
    'impact_confidentiality', 'impact_integrity', 'impact_availability',
    'attack_vector', 'exploitation_walkthrough', 'mitigation', 'key_takeaways',
    'tools_used', 'tags', 'refs', 'screenshots', 'cvss_score', 'difficulty',
    'lab_environment', 'published', 'ecosystem_ids', 'report_markdown', 'screenshot_urls']
  const safe = Object.fromEntries(fields.filter((key) => Object.hasOwn(record, key)).map((key) => [key, record[key]]))
  safe.refs = (safe.refs || []).filter((ref) => safeLink(ref.url))
  safe.screenshots = (safe.screenshots || []).filter(
    (shot) =>
      safeLink(typeof shot === 'string' ? shot : shot.url) &&
      !/\/(authenticated|private)\//.test(
        typeof shot === 'string' ? shot : shot.url,
      ),
  )
  if (safe.screenshot_urls) safe.screenshot_urls = safe.screenshot_urls.filter((url) => safeLink(url) && !/\/(authenticated|private)\//.test(url))
  return safe
}
