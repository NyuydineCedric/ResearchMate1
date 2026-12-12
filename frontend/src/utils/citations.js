export const REFERENCE_TYPES = [
  { value: 'article', label: 'Journal article' },
  { value: 'book', label: 'Book' },
  { value: 'chapter', label: 'Book chapter' },
  { value: 'thesis', label: 'Thesis' },
  { value: 'website', label: 'Website' },
  { value: 'conference', label: 'Conference paper' },
  { value: 'report', label: 'Report' },
  { value: 'other', label: 'Other source' },
]

export const CITATION_STYLES = [
  { value: 'apa7', label: 'APA 7' },
  { value: 'mla9', label: 'MLA 9' },
  { value: 'harvard', label: 'Harvard' },
  { value: 'chicago', label: 'Chicago' },
  { value: 'ieee', label: 'IEEE' },
  { value: 'vancouver', label: 'Vancouver' },
]

const typeLabels = Object.fromEntries(REFERENCE_TYPES.map((type) => [type.value, type.label]))
const validStyles = new Set(CITATION_STYLES.map((style) => style.value))
const STYLE_KEY = 'researchmate.citation-style'

export const referenceTypeLabel = (type) => typeLabels[type] ?? 'Source'

export function getCitationStyle() {
  try {
    const saved = window.localStorage.getItem(STYLE_KEY)
    return validStyles.has(saved) ? saved : 'apa7'
  } catch {
    return 'apa7'
  }
}

export function saveCitationStyle(style) {
  if (!validStyles.has(style)) return
  try {
    window.localStorage.setItem(STYLE_KEY, style)
  } catch {
    // Keep the current page usable when browser storage is unavailable.
  }
}

function authorList(reference) {
  const raw = String(reference.authors ?? '').trim()
  if (!raw) return []
  return raw.split(/\s*;\s*|\s+\band\b\s+/i).map((author) => author.trim()).filter(Boolean)
}

function apaAuthor(author) {
  const parts = author.split(',').map((part) => part.trim()).filter(Boolean)
  if (parts.length > 1) {
    const family = parts.shift()
    const given = parts.join(' ')
    return `${family}, ${given.split(/\s+/).filter(Boolean).map((name) => `${name[0].toUpperCase()}.`).join(' ')}`
  }
  const words = author.split(/\s+/).filter(Boolean)
  if (words.length < 2) return author
  const family = words.pop()
  return `${family}, ${words.map((name) => `${name[0].toUpperCase()}.`).join(' ')}`
}

function authorsForStyle(reference, style) {
  const authors = authorList(reference)
  if (!authors.length) return '[Author not provided]'
  const names = style === 'apa7' || style === 'harvard'
    ? authors.map(apaAuthor)
    : style === 'ieee' || style === 'vancouver'
      ? authors.map(apaAuthor)
      : authors.map((author, index) => {
        if (index !== 0 || author.includes(',')) return author
        const words = author.split(/\s+/).filter(Boolean)
        return words.length > 1 ? `${words.pop()}, ${words.join(' ')}` : author
      })
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]}${style === 'apa7' ? ' & ' : ' and '}${names[1]}`
  if (style === 'apa7') {
    const shown = names.length > 20 ? [...names.slice(0, 19), '…', names[names.length - 1]] : names
    return `${shown.slice(0, -1).join(', ')}, & ${shown.at(-1)}`
  }
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`
}

function numericAuthors(reference, style) {
  const authors = authorList(reference)
  if (!authors.length) return '[Author not provided]'
  return authors.map((author) => {
    const parts = author.split(',').map((part) => part.trim()).filter(Boolean)
    const family = parts.length > 1 ? parts.shift() : ''
    const given = parts.length ? parts.join(' ') : author
    const words = given.split(/\s+/).filter(Boolean)
    const inferredFamily = family || words.pop() || given
    const initials = words.map((word) => `${word[0].toUpperCase()}.`).join(' ')
    return style === 'ieee'
      ? `${initials ? `${initials} ` : ''}${inferredFamily}`
      : `${inferredFamily}${initials ? ` ${initials.replace(/\./g, '')}` : ''}`
  }).join(', ')
}

function endPeriod(value) {
  return value.endsWith('.') ? value : `${value}.`
}

function publicationDetails(reference) {
  const volume = reference.volume ? `, vol. ${reference.volume}` : ''
  const issue = reference.issue ? `, no. ${reference.issue}` : ''
  const pages = reference.pages ? `, pp. ${reference.pages}` : ''
  return `${volume}${issue}${pages}`
}

function doiOrUrl(reference) {
  const doi = String(reference.doi ?? '').trim().replace(/^https?:\/\/doi\.org\//i, '')
  return doi ? `https://doi.org/${doi}` : String(reference.url ?? '').trim()
}

export function formatCitation(reference, style = 'apa7', number = 1) {
  const authors = style === 'ieee' || style === 'vancouver'
    ? numericAuthors(reference, style)
    : authorsForStyle(reference, style)
  const year = String(reference.year ?? '').trim() || 'n.d.'
  const title = String(reference.title ?? '').trim().replace(/[.]+$/, '')
  const journal = String(reference.journal ?? '').trim()
  const url = doiOrUrl(reference)
  const details = publicationDetails(reference)

  if (style === 'mla9') {
    const publication = journal
      ? `${journal}${details}, ${year}.`
      : reference.publisher ? `${reference.publisher}, ${year}.` : `${year}.`
    return `${endPeriod(authors)} “${title}.” ${publication}${url ? ` ${url}.` : ''}`
  }
  if (style === 'harvard') {
    const source = journal ? ` ${journal}${details}.` : ''
    const publisher = !journal && reference.publisher ? ` ${reference.publisher}.` : ''
    return `${authors} (${year}) ‘${title}’.${source}${publisher}${url ? ` Available at: ${url}.` : ''}`
  }
  if (style === 'chicago') {
    const source = journal
      ? ` ${journal}${reference.volume ? ` ${reference.volume}` : ''}${reference.issue ? `, no. ${reference.issue}` : ''} (${year})${reference.pages ? `: ${reference.pages}` : ''}.`
      : reference.publisher ? ` ${reference.publisher}, ${year}.` : ` ${year}.`
    return `${endPeriod(authors)} “${title}.”${source}${url ? ` ${url}.` : ''}`
  }
  if (style === 'ieee' || style === 'vancouver') {
    const doi = String(reference.doi ?? '').trim().replace(/^https?:\/\/doi\.org\//i, '')
    if (style === 'ieee') {
      const source = journal
        ? ` ${journal}${reference.volume ? `, vol. ${reference.volume}` : ''}${reference.issue ? `, no. ${reference.issue}` : ''}${reference.pages ? `, pp. ${reference.pages}` : ''},`
        : ''
      return `[${number}] ${authors}, “${title},”${source} ${year}.${doi ? ` doi: ${doi}.` : url ? ` ${url}.` : ''}`
    }
    const source = journal
      ? ` ${journal}.`
      : reference.publisher ? ` ${reference.publisher}.` : ''
    const issue = reference.volume
      ? `${reference.volume}${reference.issue ? `(${reference.issue})` : ''}`
      : ''
    const pages = reference.pages ? `:${reference.pages}` : ''
    return `[${number}] ${authors}. ${title}.${source} ${year}${issue ? `;${issue}${pages}` : ''}.${doi ? ` doi:${doi}.` : url ? ` ${url}.` : ''}`
  }
  const source = journal
    ? ` ${journal}${reference.volume ? `, ${reference.volume}` : ''}${reference.issue ? `(${reference.issue})` : ''}${reference.pages ? `, ${reference.pages}` : ''}.`
    : ''
  const publisher = !journal && reference.publisher ? ` ${reference.publisher}.` : ''
  return `${authors} (${year}). ${title}.${source}${publisher}${url ? ` ${url}` : ''}`
}

export function formatInText(reference, style = 'apa7', number = 1) {
  if (style === 'ieee' || style === 'vancouver') return `[${number}]`
  const authors = authorList(reference)
  const year = String(reference.year ?? '').trim() || 'n.d.'
  const title = String(reference.title ?? '').trim()
  if (!authors.length) {
    if (style === 'mla9') return `("${title}")`
    if (style === 'chicago') return `("${title}" ${year})`
    return `("${title}", ${year})`
  }
  const first = authors[0]
  const shortAuthor = first.includes(',') ? first.split(',')[0].trim() : first.split(/\s+/).at(-1)
  if (style === 'mla9') {
    if (authors.length > 2) return `(${shortAuthor} et al.)`
    if (authors.length === 2) {
      const second = authors[1].includes(',') ? authors[1].split(',')[0].trim() : authors[1].split(/\s+/).at(-1)
      return `(${shortAuthor} and ${second})`
    }
    return `(${shortAuthor})`
  }
  if (style === 'chicago') {
    if (authors.length === 2) {
      const second = authors[1].includes(',') ? authors[1].split(',')[0].trim() : authors[1].split(/\s+/).at(-1)
      return `(${shortAuthor} and ${second} ${year})`
    }
    if (authors.length > 2) return `(${shortAuthor} et al. ${year})`
    return `(${shortAuthor} ${year})`
  }
  if (authors.length > 2) return `(${shortAuthor} et al., ${year})`
  if (authors.length === 2) {
    const second = authors[1].includes(',') ? authors[1].split(',')[0].trim() : authors[1].split(/\s+/).at(-1)
    return `(${shortAuthor}${style === 'harvard' ? ' and ' : ' & '}${second}, ${year})`
  }
  return `(${shortAuthor}, ${year})`
}

const sortKey = (reference) => String(reference.authors ?? '').trim() || reference.title
export function sortReferences(references) {
  return [...references].sort(
    (a, b) =>
      sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: 'base' }) ||
      a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  )
}

export function bibliographyText(references, style = 'apa7') {
  const ordered = style === 'ieee' || style === 'vancouver' ? references : sortReferences(references)
  return `${ordered.map((reference, index) => formatCitation(reference, style, index + 1).replace(/<\/?em>/g, '')).join('\r\n\r\n')}\r\n`
}

function bibtexEscape(value) {
  return String(value ?? '').replace(/[{}]/g, '').replace(/([#$%&_])/g, '\\$1')
}

export function bibliographyBibTeX(references) {
  return sortReferences(references).map((reference) => {
    const type = ({
      book: 'book',
      chapter: 'incollection',
      conference: 'inproceedings',
      thesis: 'phdthesis',
      report: 'techreport',
      website: 'misc',
    })[reference.type] ?? 'article'
    const key = `${String(authorList(reference)[0] ?? 'reference').split(/[\s,]+/)[0]}${reference.year || ''}${reference.id ?? ''}`.replace(/[^A-Za-z0-9_-]/g, '')
    const fields = {
      author: authorList(reference).join(' and '),
      title: reference.title,
      journal: reference.journal,
      year: reference.year,
      volume: reference.volume,
      number: reference.issue,
      pages: reference.pages,
      publisher: reference.publisher,
      doi: reference.doi,
      url: reference.url,
      abstract: reference.abstract,
    }
    const rows = Object.entries(fields).filter(([, value]) => String(value ?? '').trim())
      .map(([name, value]) => `  ${name} = {${bibtexEscape(value)}}`)
    return `@${type}{${key || 'reference'},\n${rows.join(',\n')}\n}`
  }).join('\n\n')
}

export function bibliographyRIS(references) {
  return references.map((reference) => {
    const type = reference.type === 'book' ? 'BOOK' : reference.type === 'thesis' ? 'THES' : reference.type === 'conference' ? 'CPAPER' : 'JOUR'
    const rows = [`TY  - ${type}`, `TI  - ${reference.title}`]
    authorList(reference).forEach((author) => rows.push(`AU  - ${author}`))
    if (reference.year) rows.push(`PY  - ${reference.year}`)
    if (reference.journal) rows.push(`JO  - ${reference.journal}`)
    if (reference.volume) rows.push(`VL  - ${reference.volume}`)
    if (reference.issue) rows.push(`IS  - ${reference.issue}`)
    if (reference.pages) {
      const pageRange = reference.pages.match(/^(.+?)[–-](.+)$/)
      rows.push(`SP  - ${pageRange ? pageRange[1].trim() : reference.pages}`)
      if (pageRange) rows.push(`EP  - ${pageRange[2].trim()}`)
    }
    if (reference.doi) rows.push(`DO  - ${reference.doi}`)
    if (reference.url) rows.push(`UR  - ${reference.url}`)
    if (reference.abstract) rows.push(`AB  - ${reference.abstract}`)
    if (reference.keywords) reference.keywords.split(/\s*;\s*/).filter(Boolean).forEach((keyword) => rows.push(`KW  - ${keyword}`))
    rows.push('ER  -')
    return rows.join('\r\n')
  }).join('\r\n')
}

export function citationReferenceOrder(html, references) {
  const document = new DOMParser().parseFromString(html, 'text/html')
  const byId = new Map(references.map((reference) => [String(reference.id), reference]))
  const seen = new Set()
  return [...document.querySelectorAll('span[data-reference-id]')]
    .map((node) => node.getAttribute('data-reference-id'))
    .filter((id) => {
      if (!id || seen.has(id) || !byId.has(id)) return false
      seen.add(id)
      return true
    })
    .map((id) => byId.get(id))
}

export function refreshBibliographyHtml(html, references, style) {
  const document = new DOMParser().parseFromString(html, 'text/html')
  const citationNodes = [...document.querySelectorAll('span[data-reference-id]')]
  const orderedCitations = citationReferenceOrder(html, references)
  const citationNumbers = new Map(orderedCitations.map((reference, index) => [String(reference.id), index + 1]))
  citationNodes.forEach((node) => {
    const reference = references.find((item) => String(item.id) === node.getAttribute('data-reference-id'))
    if (reference) node.textContent = formatInText(reference, style, citationNumbers.get(String(reference.id)))
  })

  const bibliography = document.querySelector('[data-researchmate-bibliography="true"]')
  if (bibliography) {
    const items = style === 'ieee' || style === 'vancouver'
      ? orderedCitations
      : sortReferences(orderedCitations)
    const title = document.createElement('h2')
    title.textContent = 'References'
    bibliography.replaceChildren(title)
    items.forEach((reference) => {
      const paragraph = document.createElement('p')
      paragraph.textContent = formatCitation(reference, style, citationNumbers.get(String(reference.id)))
      bibliography.append(paragraph)
    })
  }
  return document.body.innerHTML
}

export const bibliographyCitationText = (references) =>
  `${sortReferences(references).map((reference) => formatCitation(reference).replace(/<\/?em>/g, '')).join('\r\n\r\n')}\r\n`
