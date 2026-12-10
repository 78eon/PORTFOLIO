import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import rehypeHighlight from 'rehype-highlight'
import rehypeStringify from 'rehype-stringify'
import { visit } from 'unist-util-visit'
import GithubSlugger from 'github-slugger'
import { safeLink, safeImage } from './evidence/policy'

const schema = {
  ...defaultSchema,
  // Raw HTML is never parsed. Sanitize generated HTML before the trusted
  // highlighter and presentation plugins add their own fixed attributes.
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-[a-z0-9-]+$/i]],
    th: ['align'],
    td: ['align'],
  },
}
function presentation() {
  return (tree) => {
    const slugger = new GithubSlugger()
    visit(tree, 'element', (node) => {
      node.properties ||= {}
      if (/^h[1-6]$/.test(node.tagName)) {
        const text = textContent(node)
        const id = 'section-' + slugger.slug(text)
        node.properties.id = id
        node.children.push({
          type: 'element',
          tagName: 'a',
          properties: {
            href: '#' + id,
            className: ['md-anchor'],
            ariaLabel: `Link to ${text}`,
          },
          children: [{ type: 'text', value: '#' }],
        })
      }
      if (node.tagName === 'pre') {
        node.properties.tabIndex = 0
        node.properties.role = 'region'
        node.properties.ariaLabel = 'Code example'
      }
      if (node.tagName === 'a') {
        const href = safeLink(node.properties.href)
        if (!href) delete node.properties.href
        else {
          node.properties.href = href
          if (/^https?:/.test(href)) {
            node.properties.rel = ['noopener', 'noreferrer']
            node.properties.referrerPolicy = 'no-referrer'
          }
        }
      }
      if (node.tagName === 'img') {
        const src = safeImage(node.properties.src)
        if (!src) {
          const alt = node.properties.alt
          node.tagName = 'span'
          node.properties = { className: ['md-missing-evidence'] }
          node.children = [
            {
              type: 'text',
              value: `[Evidence unavailable: ${alt || 'use the evidence library to resolve this reference'}]`,
            },
          ]
        } else {
          node.properties.src = src
          node.properties.loading = 'lazy'
          node.properties.decoding = 'async'
          node.properties.referrerPolicy = 'no-referrer'
        }
      }
    })
    // Markdown image title is an escaped, visible caption, never raw HTML.
    visit(tree, 'element', (node) => {
      if (
        node.tagName === 'p' &&
        node.children.length === 1 &&
        node.children[0].tagName === 'img' &&
        node.children[0].properties.title
      ) {
        const image = node.children[0]
        node.tagName = 'figure'
        node.children.push({
          type: 'element',
          tagName: 'figcaption',
          properties: {},
          children: [{ type: 'text', value: image.properties.title }],
        })
      }
    })
  }
}
function textContent(node) {
  return node.type === 'text' || node.type === 'inlineCode'
    ? node.value
    : (node.children || []).map(textContent).join('')
}
const parser = unified().use(remarkParse).use(remarkGfm)
const renderer = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize, schema)
  .use(rehypeHighlight, {
    detect: false,
    subset: [
      'bash',
      'json',
      'javascript',
      'python',
      'sql',
      'http',
      'plaintext',
    ],
    ignoreMissing: true,
  })
  .use(presentation)
  .use(rehypeStringify)
export function renderMarkdown(raw) {
  return String(renderer.processSync(String(raw || '').slice(0, 409600)))
}
export function extractHeadings(raw) {
  const slugger = new GithubSlugger()
  const headings = []
  visit(parser.parse(String(raw || '')), 'heading', (node) => {
    const text = textContent(node)
    const id = 'section-' + slugger.slug(text)
    if ([2, 3].includes(node.depth))
      headings.push({ level: node.depth, text, id })
  })
  return headings
}
export function markdownReferences(raw) {
  const tree = parser.parse(String(raw || ''))
  const definitions = new Map()
  const result = []
  visit(tree, 'definition', (node) =>
    definitions.set(node.identifier, node.url),
  )
  visit(tree, (node) => {
    if (['image', 'link'].includes(node.type))
      result.push({
        url: node.url,
        image: node.type === 'image',
        start: node.position.start.offset,
        end: node.position.end.offset,
        alt: node.alt || '',
        title: node.title || '',
      })
    if (['imageReference', 'linkReference'].includes(node.type))
      result.push({
        url: definitions.get(node.identifier) || '',
        image: node.type === 'imageReference',
        start: node.position.start.offset,
        end: node.position.end.offset,
        alt: node.alt || '',
        title: '',
      })
  })
  return result
}
export function replaceEvidenceReferences(raw, mapping) {
  let output = String(raw || '')
  const refs = markdownReferences(output).sort((a, b) => b.start - a.start)
  for (const ref of refs) {
    const key = ref.url.replace(/^\.\//, '')
    const asset = Object.hasOwn(mapping, key) ? mapping[key] : null
    if (asset) {
      const text =
        ref.alt.replace(/[\[\]\\]/g, '') || asset.caption || 'Evidence'
      const replacement =
        asset.public_url && ref.image
          ? `![${text}](${asset.public_url} "${String(asset.caption || '').replace(/["\\\n]/g, '')}")`
          : `[Private evidence: ${text.replace(/[\[\]]/g, '')}]`
      output = output.slice(0, ref.start) + replacement + output.slice(ref.end)
    }
  }
  return output
}
export function brokenReferences(raw) {
  return markdownReferences(raw).filter((ref) =>
    ref.image
      ? !safeImage(ref.url)
      : !safeLink(ref.url) || /^(?:evidence\/|\.\/evidence\/)/.test(ref.url),
  )
}
export function readingTime(raw) {
  return Math.max(
    1,
    Math.ceil(
      String(raw || '')
        .trim()
        .split(/\s+/).length / 200,
    ),
  )
}
