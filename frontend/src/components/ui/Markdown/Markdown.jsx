import './Markdown.css'
import { Fragment } from 'react'

/**
 * Small, safe Markdown renderer for AI answers. It builds React elements directly (never raw
 * HTML), supports headings, lists, quotes, code, tables, bold/italic/inline code and http(s) links.
 */

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g

function renderInline(text, keyPrefix = 'i') {
  const nodes = []
  let last = 0
  let index = 0
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}-${index++}`
    if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(<strong key={key}>{renderInline(token.slice(2, -2), key)}</strong>)
    } else if (token.startsWith('*')) {
      nodes.push(<em key={key}>{renderInline(token.slice(1, -1), key)}</em>)
    } else {
      const [, label, href] = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/)
      nodes.push(
        <a key={key} href={href} target="_blank" rel="noopener noreferrer">
          {label}
        </a>,
      )
    }
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

const isTableSeparator = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line)
const splitRow = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim())

export function Markdown({ text, className = '' }) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const key = `b-${blocks.length}`

    if (!line.trim()) {
      i++
    } else if (line.trim().startsWith('```')) {
      const code = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i++
      blocks.push(<pre key={key}><code>{code.join('\n')}</code></pre>)
    } else if (/^#{1,6}\s+/.test(line)) {
      const level = Math.min(line.match(/^#+/)[0].length, 4)
      const Tag = `h${level + 2}`
      blocks.push(<Tag key={key}>{renderInline(line.replace(/^#+\s+/, ''), key)}</Tag>)
      i++
    } else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      blocks.push(<hr key={key} />)
      i++
    } else if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const header = splitRow(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(splitRow(lines[i++]))
      blocks.push(
        <div className="md-table-wrap" key={key}>
          <table>
            <thead>
              <tr>{header.map((cell, c) => <th key={c}>{renderInline(cell, `${key}-h${c}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>{row.map((cell, c) => <td key={c}>{renderInline(cell, `${key}-${r}-${c}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
    } else if (/^\s*[-*+]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''))
      blocks.push(<ul key={key}>{items.map((item, n) => <li key={n}>{renderInline(item, `${key}-${n}`)}</li>)}</ul>)
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      blocks.push(<ol key={key}>{items.map((item, n) => <li key={n}>{renderInline(item, `${key}-${n}`)}</li>)}</ol>)
    } else if (/^>\s?/.test(line)) {
      const quote = []
      while (i < lines.length && /^>\s?/.test(lines[i])) quote.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push(<blockquote key={key}>{renderInline(quote.join(' '), key)}</blockquote>)
    } else {
      const paragraph = []
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|>|```)/.test(lines[i])
      ) {
        paragraph.push(lines[i++])
      }
      blocks.push(
        <p key={key}>
          {paragraph.map((l, n) => (
            <Fragment key={n}>
              {n > 0 && ' '}
              {renderInline(l, `${key}-${n}`)}
            </Fragment>
          ))}
        </p>,
      )
    }
  }

  return <div className={`markdown ${className}`.trim()}>{blocks}</div>
}
