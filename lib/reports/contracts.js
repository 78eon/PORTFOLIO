// Browser-safe contracts. Templates contain headings only, never conclusions.
export const REPORT_TYPES = ['penetration-testing','vulnerability-assessment','security-audit','iso27001-gap','grc','threat-intelligence','incident-investigation','digital-forensics','configuration-review','ai-llm-assessment','technical-assessment']
export const SEVERITIES = ['informational','low','medium','high','critical','not-rated']
export const FINDING_FIELDS = ['finding_id','title','description','affected_asset','severity','severity_rationale','cvss_score','cvss_version','cwe','cve','control_reference','evidence','preconditions','observed_behaviour','demonstrated_impact','potential_impact','recommendation','remediation_status','retest_status','retest_evidence','audit_criteria','expected_control_state','observed_control_state','conformity_status','nonconformity_classification','risk_description','corrective_action','responsible_party','target_date','references']
const general = ['Executive summary','Objectives','Scope and authorisation','Methodology','Evidence reviewed','Recommendations','Retesting','Limitations','Conclusion','Appendices']
export const TEMPLATES = {
 'penetration-testing':['Executive summary','Scope and rules of engagement','Methodology','Environment and tools','Impact assessment','Remediation','Retesting','Limitations','Appendices'],
 'security-audit':['Executive summary','Audit objectives','Audit scope','Audit criteria','Assessment methodology','Control assessment','Evidence reviewed','Nonconformities','Risk assessment','Corrective action plan','Conclusion'],
 'threat-intelligence':['Executive assessment','Intelligence requirements','Sources and collection','Threat overview','Indicators','ATT&CK mapping','Confidence assessment','Analytical findings','Defensive recommendations','Intelligence gaps'],
 'vulnerability-assessment':['Executive summary','Scope','Asset inventory','Assessment methodology','Severity rationale','Remediation priorities','Limitations','Verification'],
}
export function templateSections(type) { return (TEMPLATES[type] || general).map(title=>({title,content:''})) }
export function emptyReport() { return {title:'',slug:'',report_type:'technical-assessment',status:'draft',classification:'private',sections:templateSections('technical-assessment'),public_title:'',public_summary:'',public_sections:[],findings:[],public_findings:[],tags:[],related_writeups:[],published:false,ecosystem_ids:[],public_ecosystem_ids:[]} }
