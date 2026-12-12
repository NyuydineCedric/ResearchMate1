/**
 * Document storage format. Kept identical to the original ResearchMate so documents already in
 * an existing analyze.db open unchanged: "researchmate-rich-text-v1\n" + sanitised HTML.
 * Older plain-text documents (no prefix) are converted to paragraphs on load.
 */
export const RICH_PREFIX = 'researchmate-rich-text-v1\n'

export const DOCUMENT_FONTS = ['Literata', 'Aptos', 'Arial', 'Calibri', 'Georgia', 'Times New Roman', 'Verdana']
export const DOCUMENT_FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72]

const ALLOWED_TAGS = new Set([
  'A', 'B', 'BLOCKQUOTE', 'BR', 'CODE', 'DIV', 'EM', 'FIGCAPTION', 'FIGURE', 'H1', 'H2', 'H3', 'H4',
  'HR', 'I', 'IMG', 'LI', 'OL', 'P', 'PRE', 'S', 'SPAN', 'STRIKE', 'STRONG', 'SUB', 'SUP', 'TABLE',
  'TBODY', 'TD', 'TFOOT', 'TH', 'THEAD', 'TR', 'U', 'UL',
])
const DANGEROUS_TAGS = new Set(['IFRAME', 'OBJECT', 'SCRIPT', 'STYLE', 'SVG', 'TEMPLATE', 'EMBED', 'LINK', 'META'])
const FONT_PATTERN = new RegExp(`^(${DOCUMENT_FONTS.join('|')})$`, 'i')
const GENERATED_IMAGE_PATTERN = /^\/api\/generated-images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const SHARED_IMAGE_PATTERN = /^\/api\/shared-documents\/[A-Za-z0-9_-]{40,60}\/images\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Allow-list sanitiser: unknown tags are unwrapped, dangerous ones removed, attributes dropped
 *  except a handful of safe inline styles and http(s)/mailto links. */
export function sanitizeHtml(value) {
  const parsed = new DOMParser().parseFromString(value, 'text/html')

  const clean = (parent) => {
    Array.from(parent.childNodes).forEach((node) => {
      if (!(node instanceof Element)) return
      if (!ALLOWED_TAGS.has(node.tagName)) {
        if (DANGEROUS_TAGS.has(node.tagName)) {
          node.remove()
          return
        }
        clean(node)
        node.replaceWith(...Array.from(node.childNodes))
        return
      }

      if (node.tagName === 'IMG') {
        const src = node.getAttribute('src') ?? ''
        const alt = (node.getAttribute('alt') ?? '').slice(0, 500)
        Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name))
        if (GENERATED_IMAGE_PATTERN.test(src) || SHARED_IMAGE_PATTERN.test(src)) {
          node.setAttribute('src', src)
          node.setAttribute('alt', alt)
        } else {
          node.remove()
        }
        return
      }

      const { color, backgroundColor, fontSize, textAlign } = node.style
      const fontFamily = node.style.fontFamily.replace(/["']/g, '').trim()
      const href = node.tagName === 'A' ? node.getAttribute('href') : null
      const referenceId = node.tagName === 'SPAN' ? node.getAttribute('data-reference-id') : null
      const citationStyle = node.tagName === 'SPAN' ? node.getAttribute('data-citation-style') : null
      const researchmateBibliography = node.tagName === 'DIV'
        ? node.getAttribute('data-researchmate-bibliography')
        : null
      Array.from(node.attributes).forEach((attribute) => node.removeAttribute(attribute.name))

      if (color && CSS.supports('color', color)) node.style.color = color
      if (backgroundColor && CSS.supports('color', backgroundColor)) node.style.backgroundColor = backgroundColor
      if (/^(8|9|[1-9]\d|1[0-3]\d|14[0-4])px$/.test(fontSize)) node.style.fontSize = fontSize
      if (FONT_PATTERN.test(fontFamily)) node.style.fontFamily = fontFamily
      if (['left', 'center', 'right', 'justify'].includes(textAlign)) node.style.textAlign = textAlign
      if (node.tagName === 'SPAN' && /^[1-9]\d{0,8}$/.test(referenceId ?? '')) {
        node.setAttribute('data-reference-id', referenceId)
        if (['apa7', 'mla9', 'harvard', 'chicago', 'ieee', 'vancouver'].includes(citationStyle)) {
          node.setAttribute('data-citation-style', citationStyle)
        }
      }
      if (node.tagName === 'DIV' && researchmateBibliography === 'true') {
        node.setAttribute('data-researchmate-bibliography', 'true')
      }

      if (node.tagName === 'A' && href) {
        try {
          const url = new URL(href, window.location.origin)
          if (['http:', 'https:', 'mailto:'].includes(url.protocol)) {
            node.setAttribute('href', href)
            node.setAttribute('rel', 'noopener noreferrer')
            node.setAttribute('target', '_blank')
          }
        } catch {
          // Invalid links are dropped from saved content.
        }
      }
      clean(node)
    })
  }

  clean(parsed.body)
  return parsed.body.innerHTML
}

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const INLINE_MARKDOWN_PATTERN = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g

function markdownInlineToHtml(text) {
  let html = ''
  let cursor = 0
  for (const match of text.matchAll(INLINE_MARKDOWN_PATTERN)) {
    html += escapeHtml(text.slice(cursor, match.index))
    const token = match[0]
    if (token.startsWith('`')) {
      html += `<code>${escapeHtml(token.slice(1, -1))}</code>`
    } else if (token.startsWith('**') || token.startsWith('__')) {
      html += `<strong>${markdownInlineToHtml(token.slice(2, -2))}</strong>`
    } else if (token.startsWith('*')) {
      html += `<em>${markdownInlineToHtml(token.slice(1, -1))}</em>`
    } else {
      const [, label, href] = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
      html += `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`
    }
    cursor = match.index + token.length
  }
  return html + escapeHtml(text.slice(cursor))
}

const isMarkdownTableSeparator = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line)
const splitMarkdownRow = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())

export function markdownToHtml(value) {
  const lines = value.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let index = 0
  const startsBlock = (at) => {
    const line = lines[at] ?? ''
    return /^#{1,6}\s+/.test(line)
      || /^\s*```/.test(line)
      || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)
      || /^\s*[-*+]\s+/.test(line)
      || /^\s*\d+[.)]\s+/.test(line)
      || /^>\s?/.test(line)
      || (at + 1 < lines.length && line.includes('|') && isMarkdownTableSeparator(lines[at + 1]))
  }

  while (index < lines.length) {
    const line = lines[index]
    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (!line.trim()) {
      index += 1
    } else if (/^\s*```/.test(line)) {
      const code = []
      index += 1
      while (index < lines.length && !/^\s*```/.test(lines[index])) code.push(lines[index++])
      if (index < lines.length) index += 1
      blocks.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
    } else if (heading) {
      const level = Math.min(heading[1].length, 4)
      blocks.push(`<h${level}>${markdownInlineToHtml(heading[2])}</h${level}>`)
      index += 1
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push('<hr>')
      index += 1
    } else if (line.includes('|') && index + 1 < lines.length && isMarkdownTableSeparator(lines[index + 1])) {
      const header = splitMarkdownRow(line)
      index += 2
      const rows = []
      while (index < lines.length && lines[index].includes('|') && lines[index].trim()) {
        rows.push(splitMarkdownRow(lines[index++]))
      }
      blocks.push(`<table><thead><tr>${header.map((cell) => `<th>${markdownInlineToHtml(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${markdownInlineToHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`)
    } else if (/^\s*[-*+]\s+/.test(line)) {
      const items = []
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        items.push(`<li>${markdownInlineToHtml(lines[index++].replace(/^\s*[-*+]\s+/, ''))}</li>`)
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = []
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(`<li>${markdownInlineToHtml(lines[index++].replace(/^\s*\d+[.)]\s+/, ''))}</li>`)
      }
      blocks.push(`<ol>${items.join('')}</ol>`)
    } else if (/^>\s?/.test(line)) {
      const quote = []
      while (index < lines.length && /^>\s?/.test(lines[index])) quote.push(lines[index++].replace(/^>\s?/, ''))
      blocks.push(`<blockquote><p>${markdownInlineToHtml(quote.join(' '))}</p></blockquote>`)
    } else {
      const paragraph = []
      while (index < lines.length && lines[index].trim() && !startsBlock(index)) {
        paragraph.push(lines[index++])
      }
      blocks.push(`<p>${markdownInlineToHtml(paragraph.join(' '))}</p>`)
    }
  }
  return blocks.join('') || '<p><br></p>'
}

export function aiContentToHtml(value) {
  const source = value.trim().replace(/^```(?:html)?\s*([\s\S]*?)\s*```$/i, '$1')
  if (/<\s*(?:a|b|blockquote|br|code|div|em|figcaption|figure|h[1-4]|hr|i|img|li|ol|p|pre|s|span|strike|strong|sub|sup|table|tbody|td|tfoot|th|thead|tr|u|ul)\b/i.test(source)) {
    return sanitizeHtml(source)
  }
  return sanitizeHtml(markdownToHtml(source))
}

/** Stored string -> safe HTML for the editor. */
export function fromStoredContent(content) {
  if (!content) return '<p><br></p>'
  if (content.startsWith(RICH_PREFIX)) return sanitizeHtml(content.slice(RICH_PREFIX.length)) || '<p><br></p>'
  return content
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

/** Editor HTML -> string persisted by the API. */
export const toStoredContent = (html) => `${RICH_PREFIX}${sanitizeHtml(html)}`

const BLOCK_TAGS = new Set([
  'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'LI', 'BLOCKQUOTE', 'PRE', 'HR', 'UL', 'OL',
  'TABLE', 'TR', 'TH', 'TD', 'FIGURE', 'FIGCAPTION',
])

/** HTML -> readable plain text with paragraph breaks (works on detached HTML; no layout needed). */
export function htmlToPlainText(html) {
  const root = new DOMParser().parseFromString(html, 'text/html').body
  let output = ''
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      output += node.textContent
      return
    }
    if (!(node instanceof Element)) return
    if (node.tagName === 'BR') {
      output += '\n'
      return
    }
    const isBlock = BLOCK_TAGS.has(node.tagName)
    if (isBlock && output && !output.endsWith('\n')) output += '\n'
    if (node.tagName === 'LI') output += '• '
    node.childNodes.forEach(walk)
    if (isBlock && !output.endsWith('\n')) output += '\n'
  }
  walk(root)
  return output.replace(/\u200b/g, '').replace(/\n{3,}/g, '\n\n').trim()
}

/** Plain text of a stored document (for search, AI context and exports). */
export const storedToPlainText = (content) => htmlToPlainText(fromStoredContent(content))

export function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}

export { escapeHtml }
