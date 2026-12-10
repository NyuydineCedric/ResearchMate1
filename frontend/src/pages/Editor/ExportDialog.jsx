import { useState } from 'react'
import Button from '../../components/ui/Button/Button'
import Modal from '../../components/ui/Modal/Modal'
import { EXPORT_FORMATS } from './exportDocument'
import './ExportDialog.css'

export default function ExportDialog({ open, onClose, onExport }) {
  const [format, setFormat] = useState('doc')
  return (
    <Modal open={open} onClose={onClose} title="Export document" size="sm"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon="download" onClick={() => { onExport(format); onClose() }}>Export</Button></>}>
      <fieldset className="export-options">
        <legend className="sr-only">Export format</legend>
        {EXPORT_FORMATS.map((f) => (
          <label key={f.value} className={`export-option${format === f.value ? ' is-selected' : ''}`}>
            <input type="radio" name="export-format" value={f.value} checked={format === f.value} onChange={() => setFormat(f.value)} />
            <strong>{f.label}</strong><span>{f.help}</span>
          </label>
        ))}
      </fieldset>
    </Modal>
  )
}
