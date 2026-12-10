export const REFERENCE_TYPES = [
  { value: 'article', label: 'Journal article' },
  { value: 'book', label: 'Book' },
  { value: 'chapter', label: 'Book chapter' },
  { value: 'thesis', label: 'Thesis' },
  { value: 'website', label: 'Website' },
  { value: 'other', label: 'Other source' },
]

const typeLabels = Object.fromEntries(REFERENCE_TYPES.map((t) => [t.value, t.label]))
export const referenceTypeLabel = (type) => typeLabels[type] ?? 'Source'

/** Author (Year). Title. [Type] URL — a draft only; users must verify against their style guide. */
export function formatCitation(reference) {
  const authors = reference.authors.trim() || '[Author not provided]'
  const authorPunctuation = /[.!?]$/.test(authors) ? '' : '.'
  const year = reference.year.trim() || 'n.d.'
  const title = reference.title.trim().replace(/\.+$/, '')
  const url = reference.url.trim()
  return `${authors}${authorPunctuation} (${year}). ${title}. [${referenceTypeLabel(reference.type)}]${url ? ` ${url}` : ''}`
}

export function formatInText(reference) {
  const author = reference.authors.trim() || reference.title.trim() || '[Author not provided]'
  return `(${author}, ${reference.year.trim() || 'n.d.'})`
}

const sortKey = (reference) => reference.authors.trim() || reference.title
export function sortReferences(references) {
  return [...references].sort(
    (a, b) =>
      sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: 'base' }) ||
      a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
  )
}

export const bibliographyText = (references) =>
  `${sortReferences(references).map(formatCitation).join('\r\n\r\n')}\r\n`
