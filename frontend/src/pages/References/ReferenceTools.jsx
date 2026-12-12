import { useEffect, useState } from 'react'
import { referencesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import { Input, Textarea } from '../../components/ui/Field/Field'
import { ErrorMessage } from '../../components/ui/Spinner/Spinner'
import { Markdown } from '../../components/ui/Markdown/Markdown'
import './ReferenceTools.css'

function publicationDraft(publication, projectId) {
  return {
    ...publication,
    projectId,
    type: publication.type || 'article',
  }
}

export function AcademicDiscovery({ projectId, onReview }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [warnings, setWarnings] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const search = async (event) => {
    event.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    try {
      const response = await referencesApi.discover(query.trim())
      setResults(response.results)
      setWarnings(response.warnings)
    } catch (cause) {
      setError(cause.message)
      setResults([])
      setWarnings([])
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="reference-tools">
      <header className="reference-tools-heading">
        <div>
          <h2>Discover academic papers</h2>
          <p>Search Crossref, OpenAlex and Semantic Scholar. Review the returned metadata before adding a source.</p>
        </div>
      </header>
      <form className="reference-discovery-search" onSubmit={search}>
        <Input type="search" aria-label="Search academic papers" placeholder="Search by topic, title, author or DOI"
          value={query} onChange={(event) => setQuery(event.target.value)} />
        <Button type="submit" variant="primary" icon="search" loading={loading} disabled={!query.trim()}>Search papers</Button>
      </form>
      {error && <ErrorMessage>{error}</ErrorMessage>}
      {warnings.map((warning) => <p className="reference-provider-warning" role="status" key={warning}>{warning}</p>)}
      {!loading && results.length === 0 && !error && (
        <p className="reference-tool-empty">Search across academic indexes to find papers relevant to your research.</p>
      )}
      <div className="reference-search-results">
        {results.map((paper) => (
          <article className="reference-search-result" key={`${paper.source}-${paper.doi || paper.title}`}>
            <div className="reference-result-meta">
              <span>{paper.source}</span>
              {paper.year && <span>{paper.year}</span>}
              {paper.journal && <span>{paper.journal}</span>}
            </div>
            <h3>{paper.title}</h3>
            <p className="reference-result-authors">{paper.authors || 'Author metadata unavailable'}</p>
            {paper.abstract && <p className="reference-result-abstract">{paper.abstract}</p>}
            <Button size="sm" onClick={() => onReview(publicationDraft(paper, projectId))}>Review metadata & save</Button>
          </article>
        ))}
      </div>
      <p className="reference-tool-disclaimer">Search results are provider metadata, not endorsement or verification. Confirm each record against the published paper.</p>
    </section>
  )
}

const STARTERS = [
  'Summarize the main findings across these papers, citing the exact pages.',
  'Compare similarities and contradictions in the methods and conclusions.',
  'Group these papers into themes and suggest potential gaps, with page citations.',
]

export function LiteratureReviewAssistant({ references }) {
  const papers = references.filter((reference) => reference.hasPdf)
  const [selectedIds, setSelectedIds] = useState([])
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [sources, setSources] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const availableIds = new Set(papers.map((paper) => paper.id))
    setSelectedIds((current) => current.filter((id) => availableIds.has(id)))
  }, [papers.map((paper) => paper.id).join(',')])

  const ask = async (event) => {
    event.preventDefault()
    if (!question.trim() || !selectedIds.length || loading) return
    setLoading(true)
    setError('')
    setAnswer('')
    setSources([])
    try {
      const result = await referencesApi.literatureReview(selectedIds, question.trim())
      setAnswer(result.answer)
      setSources(result.sources)
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLoading(false)
    }
  }

  const togglePaper = (id) => {
    setSelectedIds((current) => current.includes(id)
      ? current.filter((selectedId) => selectedId !== id)
      : current.length < 8 ? [...current, id] : current)
  }

  return (
    <section className="reference-tools">
      <header className="reference-tools-heading">
        <div>
          <h2>AI Literature Review Assistant</h2>
          <p>Answers are grounded in extracted text from your uploaded PDFs and should cite source pages.</p>
        </div>
      </header>
      {!papers.length ? (
        <p className="reference-tool-empty">Upload text-searchable PDFs to references in your library before asking questions.</p>
      ) : (
        <form className="literature-review-form" onSubmit={ask}>
          <p className="reference-tool-disclaimer">Only papers you select are sent to Google Gemini for analysis. Uploaded PDFs remain in your private ResearchMate account workspace.</p>
          <fieldset className="literature-paper-picker">
            <legend>Choose papers (up to 8)</legend>
            {papers.map((paper) => (
              <label key={paper.id}>
                <input type="checkbox" checked={selectedIds.includes(paper.id)} onChange={() => togglePaper(paper.id)}
                  disabled={!selectedIds.includes(paper.id) && selectedIds.length >= 8} />
                <span><strong>{paper.title}</strong><small>{paper.authors || 'Author not listed'} · {paper.year || 'Year not listed'}</small></span>
              </label>
            ))}
          </fieldset>
          <div className="literature-starters">
            {STARTERS.map((starter) => <button key={starter} type="button" onClick={() => setQuestion(starter)}>{starter}</button>)}
          </div>
          <label className="literature-question">
            <span>Your question</span>
            <Textarea rows={4} value={question} onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask for a comparison, summary, themes, or a cautious discussion of potential gaps…" />
          </label>
          {error && <ErrorMessage>{error}</ErrorMessage>}
          <Button type="submit" variant="primary" icon="assistant" loading={loading}
            disabled={!selectedIds.length || !question.trim()}>Ask about selected papers</Button>
        </form>
      )}
      {answer && (
        <article className="literature-answer">
          <h3>Source-grounded response</h3>
          <Markdown text={answer} />
          <h4>Sources supplied to the assistant</h4>
          <ul>{sources.map((source) => (
            <li key={source.referenceId}><strong>[{source.citation}]</strong> {source.title} · PDF pages {source.pages.join(', ')}</li>
          ))}</ul>
        </article>
      )}
    </section>
  )
}
