import { contentInput } from '../api/validation'
import { brokenReferences } from '../md'
import { safeLink, scanSensitive, LIMITS } from './policy'
import { httpError as problem } from '../api/errors'
export { publicRecord } from '../content/public'
const textFields = [
  'title',
  'category',
  'overview',
  'attack_vector',
  'exploitation_walkthrough',
  'mitigation',
  'key_takeaways',
  'difficulty',
  'lab_environment',
  'report_markdown',
  'summary',
  'content',
  'examples',
  'impact_confidentiality',
  'impact_integrity',
  'impact_availability',
]
export async function validateContent(input, existing, kind, client) {
  input = contentInput(input, kind)
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw problem('Invalid report data.')
  const data = { ...(existing || {}), ...input }
  const required =
    kind === 'writeups'
      ? [
          'title',
          'lab_date',
          'category',
          'overview',
          'attack_vector',
          'exploitation_walkthrough',
          'mitigation',
        ]
      : ['title', 'note_date', 'category']
  for (const field of required.filter(field=>!(data.lab_details?.format==='lab'&&['attack_vector','mitigation'].includes(field))))
    if (typeof data[field] !== 'string' || !data[field].trim())
      throw problem(`${field} is required.`)
  for (const field of textFields)
    if (
      data[field] !== undefined &&
      data[field] !== null &&
      (typeof data[field] !== 'string' ||
        new TextEncoder().encode(data[field]).length >
          ([
            'report_markdown',
            'content',
            'exploitation_walkthrough',
            'examples',
          ].includes(field)
            ? LIMITS.markdown
            : 20000))
    )
      throw problem(`Invalid or oversized ${field}.`)
  if (data.title.length > 250 || data.category.length > 80)
    throw problem('Title or category is too long.')
  const date = data[kind === 'writeups' ? 'lab_date' : 'note_date']
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    Number.isNaN(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw problem('Invalid publication date.')
  for (const field of ['tools_used', 'tags'])
    if (
      data[field] !== undefined &&
      (!Array.isArray(data[field]) ||
        data[field].length > 64 ||
        data[field].some((x) => typeof x !== 'string' || x.length > 100))
    )
      throw problem(`Invalid ${field}.`)
  if (
    data.cvss_score !== undefined &&
    data.cvss_score !== null &&
    data.cvss_score !== '' &&
    (!Number.isFinite(Number(data.cvss_score)) ||
      Number(data.cvss_score) < 0 ||
      Number(data.cvss_score) > 10)
  )
    throw problem('CVSS must be between 0 and 10.')
  if (data.published !== undefined && typeof data.published !== 'boolean')
    throw problem('Invalid publication state.')
  data.published = data.published === true
  data.refs ||= []
  if (
    !Array.isArray(data.refs) ||
    data.refs.length > 64 ||
    data.refs.some(
      (ref) =>
        !ref ||
        typeof ref.label !== 'string' ||
        ref.label.length > 500 ||
        !safeLink(ref.url),
    )
  )
    throw problem('References require a label and a safe HTTP(S) URL.')
  data.evidence_ids ||= []
  if (
    !Array.isArray(data.evidence_ids) ||
    data.evidence_ids.length > 64 ||
    new Set(data.evidence_ids).size !== data.evidence_ids.length ||
    data.evidence_ids.some((id) => !/^[a-f0-9-]{36}$/.test(id))
  )
    throw problem('Invalid evidence library selection.')
  const assets = data.evidence_ids.length
    ? (
        await client.query(
          "SELECT * FROM evidence_assets WHERE id=ANY($1::uuid[]) AND status='verified'",
          [data.evidence_ids],
        )
      ).rows
    : []
  if (assets.length !== data.evidence_ids.length)
    throw problem('One or more evidence assets are missing or unverified.')
  const allowed = new Set(
    assets
      .filter((a) => a.classification === 'public')
      .map((a) => a.public_url),
  )
  // Grandfather existing URLs without rewriting or deleting stored assets.
  for (const shot of existing?.screenshots || [])
    allowed.add(typeof shot === 'string' ? shot : shot.url)
  for (const url of existing?.screenshot_urls || []) allowed.add(url)
  data.screenshots ||= []
  if (
    !Array.isArray(data.screenshots) ||
    data.screenshots.length > 64 ||
    data.screenshots.some(
      (shot) =>
        !shot ||
        typeof shot.url !== 'string' ||
        !allowed.has(shot.url) ||
        !safeLink(shot.url) ||
        /\/(authenticated|private)\//.test(shot.url) ||
        typeof shot.description !== 'string' ||
        shot.description.length > 1000,
    )
  )
    throw problem(
      'Screenshots must be reviewed public evidence or an existing stored image.',
    )
  let markdown =
    kind === 'writeups'
      ? [
          data.report_markdown,
          data.exploitation_walkthrough,
          data.mitigation,
          data.key_takeaways,
        ]
          .filter(Boolean)
          .join('\n')
      : [data.content, data.examples].filter(Boolean).join('\n')
  markdown += '\n'+Object.values(data.lab_details||{}).filter(v=>typeof v==='string').join('\n')+JSON.stringify(data.lab_details?.findings||[])
  const labMarkdown = Object.values(data.lab_details||{}).filter(v=>typeof v==='string').join('\n') + JSON.stringify(data.lab_details?.findings||[])
  const allText = labMarkdown +
    textFields.map((k) => data[k] || '').join('\n') +
    JSON.stringify(data.refs) +
    JSON.stringify(data.screenshots)
  if (data.published) {
    if (input.security_reviewed !== true)
      throw problem('Confirm the publication review before publishing.')
    if (scanSensitive(allText).blocked)
      throw problem(
        'Possible credentials or tokens detected. Redact them before publishing.',
      )
    if (
      scanSensitive(allText).warnings &&
      input.sensitive_details_reviewed !== true
    )
      throw problem(
        'Review personal information or private network details before publishing.',
      )
    if (
      brokenReferences(markdown).length ||
      /\[Private evidence:|\/(?:authenticated|private)\/|neon\/originals\//i.test(
        markdown,
      )
    )
      throw problem(
        'Resolve broken or private evidence references before publishing.',
      )
    // New Markdown images can only use selected verified public assets. Existing
    // Markdown images remain renderable under the renderer URL policy.
    const { markdownReferences } = await import('../md')
    const oldMarkdown = [
      existing?.report_markdown,
      existing?.content,
      existing?.examples,
      existing?.exploitation_walkthrough,
      existing?.mitigation,
      existing?.key_takeaways,
    ]
      .filter(Boolean)
      .join('\n')
    const oldImages = new Set(
      markdownReferences(oldMarkdown)
        .filter((r) => r.image)
        .map((r) => r.url),
    )
    if (
      markdownReferences(markdown).some(
        (r) => r.image && !allowed.has(r.url) && !oldImages.has(r.url),
      )
    )
      throw problem('Insert images from selected, reviewed public evidence.')
  }
  return data
}
