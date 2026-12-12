/** Client-safe content vocabulary. No database, credentials, HTTP or rendering imports.
 * @typedef {'notes'|'writeups'} ContentKind
 * @typedef {{label:string,url:string}} Reference
 * @typedef {{url:string,description:string}} Screenshot
 * Database rows, writable requests and public projections remain separate contracts.
 */
export const WRITEUP_CATEGORIES=Object.freeze(['Web','Network','Malware','Forensics','CTF','Other'])
export const NOTE_CATEGORIES=Object.freeze(['Networking','Tool','Algorithm','Protocol','Security','OS','Other'])
export const contentFields=Object.freeze({
  writeups: Object.freeze([
    'title',
    'slug',
    'lab_date',
    'lab_details',
    'category',
    'overview',
    'impact_confidentiality',
    'impact_integrity',
    'impact_availability',
    'attack_vector',
    'exploitation_walkthrough',
    'mitigation',
    'key_takeaways',
    'tools_used',
    'tags',
    'refs',
    'screenshots',
    'cvss_score',
    'difficulty',
    'lab_environment',
    'published',
    'report_markdown',
    'evidence_ids',
    'ecosystem_ids',
  ]),
  notes: Object.freeze([
    'title',
    'slug',
    'note_date',
    'category',
    'summary',
    'content',
    'examples',
    'tools_used',
    'refs',
    'published',
    'evidence_ids',
    'ecosystem_ids',
  ]),
})

export const LAB_CATEGORIES=['Web application security','Network security','Active Directory security','Linux security','Windows security','Cloud security','SOC and SIEM','Detection engineering','Digital forensics','Malware analysis','Cyber threat intelligence','AI and LLM security','Security automation','Governance, risk and compliance','CTF exercises','General security engineering']
export const LAB_SECTIONS=['learning_objectives','authorisation_scope','prerequisites','network_topology','tools_versions','methodology','observations','results','limitations','lessons_learned']
