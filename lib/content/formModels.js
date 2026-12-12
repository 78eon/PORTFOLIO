/** Form presentation models are writable UI state, not complete database rows.
 * UTC defaults are evaluated when the form opens, never at module load.
 * Legacy screenshot strings/URLs and a CVSS score of zero remain supported.
 */
export function initialWriteup(initial = {}, today = new Date().toISOString().slice(0, 10)) {
  const defaults = {
    lab_details: {}, title: '', lab_date: today, category: 'Web', published: false,
    report_markdown: '', evidence_ids: [], ecosystem_ids: [], overview: '',
    impact_confidentiality: 'None', impact_integrity: 'None', impact_availability: 'None',
    attack_vector: '', exploitation_walkthrough: '', mitigation: '', key_takeaways: '',
    tools_used: [], tags: [], refs: [], screenshots: [], cvss_score: '',
    difficulty: '', lab_environment: '',
  }
  const data = { ...defaults, ...Object.fromEntries(Object.keys(defaults)
    .filter(key => initial && Object.hasOwn(initial, key)).map(key => [key, initial[key]])) }
  if (!data.screenshots?.length && initial?.screenshot_urls?.length)
    data.screenshots = initial.screenshot_urls.map(url => ({ url, description: '' }))
  return {
    ...data, tools_used: initial?.tools_used || [], tags: initial?.tags || [],
    refs: initial?.refs || [],
    screenshots: (data.screenshots || []).map(shot => typeof shot === 'string' ? { url: shot, description: '' } : shot),
    cvss_score: initial?.cvss_score ?? '', difficulty: initial?.difficulty || '',
    lab_environment: initial?.lab_environment || '', key_takeaways: initial?.key_takeaways || '',
  }
}
export function initialNote(initial, today = new Date().toISOString().slice(0, 10)) {
  return {
    title: initial?.title || '', note_date: initial?.note_date || today,
    category: initial?.category || 'Networking', summary: initial?.summary || '',
    content: initial?.content || '', examples: initial?.examples || '',
    tools_used: initial?.tools_used || [], refs: initial?.refs || [],
    published: initial?.published === true, evidence_ids: initial?.evidence_ids || [], ecosystem_ids: initial?.ecosystem_ids || [],
  }
}
