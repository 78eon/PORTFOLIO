// Presentation vocabulary only. Authorization and validation remain server-side.
export function humanLabel(value='') {
  const known={cvss_score:'CVSS score',cvss_version:'CVSS version',cwe:'CWE',cve:'CVE',finding_id:'Finding ID',references:'References',ai:'AI',grc:'GRC',iso27001:'ISO 27001'}
  return known[value] || String(value).replaceAll('_',' ').replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
}
export function displayDate(value) {
  if(!value)return null
  const date=new Date(value)
  return Number.isNaN(date.valueOf())?null:date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
}
