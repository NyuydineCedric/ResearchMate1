import { useState } from 'react'
import { referencesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Modal from '../../components/ui/Modal/Modal'
import { SelectField, TextField, TextareaField } from '../../components/ui/Field/Field'
import ProjectSelect from '../../components/shared/ProjectSelect/ProjectSelect'
import { REFERENCE_TYPES } from '../../utils/citations'
import './ReferenceFormModal.css'

const EMPTY = {
  title: '', authors: '', type: 'article', year: '', url: '', abstract: '',
  doi: '', journal: '', volume: '', issue: '', pages: '', publisher: '',
  keywords: '', tags: '', notes: '',
}

export default function ReferenceFormModal({ open, reference, prefill, initialProjectId = null, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={reference ? 'Edit reference' : 'Add a reference'}
      description="Review imported details before saving. Confirm punctuation and required fields with your institution's style guide.">
      <ReferenceForm
        key={reference?.id ?? `${prefill?.doi ?? prefill?.title ?? 'new'}-${initialProjectId ?? ''}`}
        reference={reference}
        prefill={prefill}
        initialProjectId={initialProjectId}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Modal>
  )
}

function ReferenceForm({ reference, prefill, initialProjectId, onClose, onSaved }) {
  const [values, setValues] = useState(() => (
    reference
      ? { ...EMPTY, ...reference }
      : { ...EMPTY, ...prefill, projectId: prefill?.projectId ?? initialProjectId }
  ))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [lookingUp, setLookingUp] = useState(false)
  const set = (name) => (event) => setValues((current) => ({ ...current, [name]: event.target.value }))

  const lookup = async () => {
    const identifier = values.doi.trim() || values.url.trim()
    if (!identifier) {
      setError('Enter a DOI or publication URL first.')
      return
    }
    setLookingUp(true)
    setError('')
    try {
      const publication = await referencesApi.lookupMetadata(identifier)
      setValues((current) => ({
        ...current,
        ...Object.fromEntries(
          ['title', 'authors', 'type', 'year', 'abstract', 'url', 'doi', 'journal', 'volume', 'issue', 'pages', 'publisher', 'keywords']
            .map((field) => [field, publication[field] ?? current[field]]),
        ),
      }))
    } catch (cause) {
      setError(cause.message)
    } finally {
      setLookingUp(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!values.title.trim()) { setError('A reference needs a title.'); return }
    if (values.url.trim() && !/^https?:\/\/\S+$/i.test(values.url.trim())) {
      setError('The link must start with http:// or https://')
      return
    }
    setSaving(true)
    setError('')
    const payload = {
      title: values.title,
      authors: values.authors,
      type: values.type,
      year: values.year,
      url: values.url,
      abstract: values.abstract,
      doi: values.doi,
      journal: values.journal,
      volume: values.volume,
      issue: values.issue,
      pages: values.pages,
      publisher: values.publisher,
      keywords: values.keywords,
      tags: values.tags,
      notes: values.notes,
      projectId: values.projectId ?? null,
    }
    try {
      const saved = reference ? await referencesApi.update(reference.id, payload) : await referencesApi.create(payload)
      onSaved(saved, Boolean(reference))
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="reference-form" onSubmit={submit} noValidate>
      <TextField label="Title" value={values.title} onChange={set('title')} maxLength={300} autoFocus />
      <div className="reference-lookup-row">
        <TextField label="DOI or publication URL" optional value={values.doi || values.url}
          onChange={(event) => {
            const value = event.target.value
            setValues((current) => value.includes('/') && /^https?:/i.test(value)
              ? { ...current, doi: value, url: value }
              : { ...current, doi: value })
          }}
          maxLength={2000} placeholder="10.1234/example or https://doi.org/…" />
        <Button type="button" onClick={lookup} loading={lookingUp} disabled={saving}>Fetch Crossref details</Button>
      </div>
      <div className="reference-form-grid">
        <TextField label="Author(s)" optional value={values.authors} onChange={set('authors')} maxLength={500} placeholder="Smith, J. A.; Doe, M." />
        <TextField label="Year" optional value={values.year} onChange={set('year')} maxLength={20} placeholder="2024" />
        <SelectField label="Source type" value={values.type} onChange={set('type')}>
          {REFERENCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </SelectField>
        <TextField label="Link" optional type="url" value={values.url} onChange={set('url')} maxLength={2000} placeholder="https://" />
      </div>
      <div className="reference-form-grid">
        <TextField label="Journal or publication" optional value={values.journal} onChange={set('journal')} maxLength={500} />
        <TextField label="Volume" optional value={values.volume} onChange={set('volume')} maxLength={100} />
        <TextField label="Issue" optional value={values.issue} onChange={set('issue')} maxLength={100} />
        <TextField label="Page range" optional value={values.pages} onChange={set('pages')} maxLength={100} placeholder="12–28" />
        <TextField label="Publisher" optional value={values.publisher} onChange={set('publisher')} maxLength={500} />
        <TextField label="Keywords" optional value={values.keywords} onChange={set('keywords')} maxLength={1000} placeholder="Use semicolons between keywords" />
        <TextField label="Category tags" optional value={values.tags} onChange={set('tags')} maxLength={500} placeholder="theory; methods; background" />
      </div>
      <ProjectSelect
        label="Research project"
        value={values.projectId}
        onChange={(projectId) => setValues((current) => ({ ...current, projectId }))}
      />
      <TextareaField label="Abstract" optional rows={3} value={values.abstract} onChange={set('abstract')} maxLength={5000} />
      <TextareaField label="Your notes" optional rows={3} value={values.notes} onChange={set('notes')} maxLength={5000} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="reference-form-actions">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" loading={saving}>{reference ? 'Save changes' : 'Save reference'}</Button>
      </div>
    </form>
  )
}
