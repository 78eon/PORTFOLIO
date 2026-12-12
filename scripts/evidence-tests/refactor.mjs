import test from 'node:test'
import assert from 'node:assert/strict'
import { initialWriteup, initialNote } from '../../lib/content/formModels.js'
import { publicRecord } from '../../lib/content/public.js'
import { contentFields, WRITEUP_CATEGORIES } from '../../lib/content/contracts.js'
import { contentInput } from '../../lib/api/validation.js'

test('new content forms start as independent drafts', () => {
  const a=initialWriteup(),b=initialWriteup(),n=initialNote()
  a.tools_used.push('nmap');a.evidence_ids.push('local fixture')
  assert.deepEqual(b.tools_used,[]);assert.deepEqual(b.evidence_ids,[])
  assert.equal(a.published,false);assert.equal(n.published,false)
})
test('UTC date defaults are evaluated when each form opens, including midnight rollover', t => {
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)})
  try{
    assert.equal(initialWriteup().lab_date,'2026-01-01')
    t.mock.timers.tick(86400000)
    assert.equal(initialWriteup().lab_date,'2026-01-02');assert.equal(initialNote().note_date,'2026-01-02')
  }finally{t.mock.timers.reset()}
})
test('edit models retain content/dates/zero while omitting database-only properties',()=>{
  const input={id:'private-id',created_at:'server-only',title:'Technical title',lab_date:'2026-12-01',cvss_score:0,published:true,report_markdown:'```sh\ncurl https://example.invalid\n```'}
  const draft=initialWriteup(input)
  assert.equal(draft.title,input.title);assert.equal(draft.lab_date,input.lab_date);assert.equal(draft.cvss_score,0);assert.equal(draft.report_markdown,input.report_markdown);assert.equal(draft.published,true)
  assert.ok(!Object.hasOwn(draft,'id'));assert.ok(!Object.hasOwn(draft,'created_at'))
})
test('legacy screenshots normalize without replacing structured image metadata',()=>{
  assert.deepEqual(initialWriteup({screenshot_urls:['https://example.invalid/a.png']}).screenshots,[{url:'https://example.invalid/a.png',description:''}])
  assert.deepEqual(initialWriteup({screenshots:['https://example.invalid/a.png']}).screenshots,[{url:'https://example.invalid/a.png',description:''}])
  const shot={url:'https://example.invalid/b.png',description:'Preserved caption'}
  assert.deepEqual(initialWriteup({screenshots:[shot],screenshot_urls:['ignored']}).screenshots,[shot])
})
test('note presentation state preserves existing Markdown and draft semantics',()=>{
  const note=initialNote({id:'omit',title:'Note',content:'α\n```sh\necho $HOME\n```',published:'true',examples:null,note_date:'2026-12-01'})
  assert.equal(note.content,'α\n```sh\necho $HOME\n```');assert.equal(note.published,false);assert.equal(note.examples,'');assert.equal(note.note_date,'2026-12-01');assert.ok(!Object.hasOwn(note,'id'))
})
test('public projection excludes future/private fields and unsafe links without mutating rows',()=>{
  const row={id:'public',title:'Title',evidence_ids:['private'],future_secret:'private',refs:[{label:'Safe',url:'https://example.invalid'},{label:'Unsafe',url:'javascript:alert(1)'}],screenshots:[{url:'https://res.cloudinary.com/demo/image/authenticated/private.png',description:''}]}
  const result=publicRecord(row)
  assert.ok(!Object.hasOwn(result,'evidence_ids'));assert.ok(!Object.hasOwn(result,'future_secret'));assert.equal(result.refs.length,1);assert.equal(row.refs.length,2);assert.deepEqual(result.screenshots,[])
})
test('shared field vocabulary stays immutable and does not permit response-only input',()=>{
  assert.ok(Object.isFrozen(contentFields.writeups));assert.ok(Object.isFrozen(WRITEUP_CATEGORIES))
  assert.throws(()=>contentInput({id:'not-writable'},'writeups'),/Unexpected field/)
  assert.equal(contentInput({cvss_score:0},'writeups').cvss_score,0)
})
