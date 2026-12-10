import { useState } from 'react'
import { referencesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Modal from '../../components/ui/Modal/Modal'
import { SelectField, TextField, TextareaField } from '../../components/ui/Field/Field'
import { REFERENCE_TYPES } from '../../utils/citations'
import './ReferenceFormModal.css'

const EMPTY = { title: '', authors: '', type: 'article', year: '', url: '', abstract: '' }

export default function ReferenceFormModal({ open, reference, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={reference ? 'Edit reference' : 'Add a reference'}
      description="Citation drafts use only what you enter here.">
      <ReferenceForm key={reference?.id ?? 'new'} reference={reference} onClose={onClose} onSaved={onSaved} />
    </Modal>
  )
}

function ReferenceForm({ reference, onClose, onSaved }) {
  const [values, setValues] = useState(() => (reference ? { ...EMPTY, ...reference } : EMPTY))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (name) => (event) => setValues((current) => ({ ...current, [name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!values.title.trim()) { setError('A reference needs a title.'); return }
    if (values.url.trim() && !/^https?:\/\/\S+$/i.test(values.url.trim())) {
      setError('The link must start with http:// or https://')
      return
    }
    setSaving(true)
    setError('')
    const payload = { title: values.title, authors: values.authors, type: values.type, year: values.year, url: values.url, abstract: values.abstract }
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
      <div className="reference-form-grid">
        <TextField label="Author(s)" optional value={values.authors} onChange={set('authors')} maxLength={500} placeholder="Smith, J. A.; Doe, M." />
        <TextField label="Year" optional value={values.year} onChange={set('year')} maxLength={20} placeholder="2024" />
        <SelectField label="Source type" value={values.type} onChange={set('type')}>
          {REFERENCE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </SelectField>
        <TextField label="Link" optional type="url" value={values.url} onChange={set('url')} maxLength={2000} placeholder="https://" />
      </div>
      <TextareaField label="Abstract or reading notes" optional rows={4} value={values.abstract} onChange={set('abstract')} maxLength={5000} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="reference-form-actions">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="primary" loading={saving}>{reference ? 'Save changes' : 'Save reference'}</Button>
      </div>
    </form>
  )
}
