import { useState } from 'react'
import { Input, Select } from '../../components/ui/Field/Field'
import Tabs from '../../components/ui/Tabs/Tabs'
import {
  CITATION_STYLES,
  citationReferenceOrder,
  formatInText,
  sortReferences,
  formatCitation,
} from '../../utils/citations'
import { DOCUMENT_FONTS, DOCUMENT_FONT_SIZES, escapeHtml } from '../../utils/richText'
import { PAGE_SIZES } from './pageSetup'
import ToolButton from './ToolButton'
import './Ribbon.css'

const TABS = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'layout', label: 'Layout' },
  { id: 'review', label: 'Review' },
  { id: 'view', label: 'View' },
]

const Group = ({ caption, children }) => (
  <div className="ribbon-group">
    <div className="ribbon-group-row">{children}</div>
    <span className="ribbon-caption">{caption}</span>
  </div>
)
const Divider = () => <span className="ribbon-divider" aria-hidden="true" />

function HomePanel({ cmd }) {
  const { format } = cmd
  const [textColor, setTextColor] = useState('#101a33')
  const [highlight, setHighlight] = useState('#ffe24a')
  return (
    <>
      <Group caption="Font">
        <Select aria-label="Font" className="ribbon-font" defaultValue="Literata" onChange={(e) => cmd.exec('fontName', e.target.value, { css: true })}>
          {DOCUMENT_FONTS.map((f) => <option key={f}>{f}</option>)}
        </Select>
        <Select aria-label="Font size" className="ribbon-size" defaultValue="11" onChange={(e) => cmd.setFontSize(Number(e.target.value))}>
          {DOCUMENT_FONT_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <ToolButton label="Bold (Ctrl+B)" active={format.bold} onClick={() => cmd.exec('bold')}><strong>B</strong></ToolButton>
        <ToolButton label="Italic (Ctrl+I)" active={format.italic} onClick={() => cmd.exec('italic')}><em>I</em></ToolButton>
        <ToolButton label="Underline (Ctrl+U)" active={format.underline} onClick={() => cmd.exec('underline')}><u>U</u></ToolButton>
        <ToolButton label="Strikethrough" active={format.strike} onClick={() => cmd.exec('strikeThrough')}><s>S</s></ToolButton>
        <label className="color-tool" title="Text colour">
          <span className="color-tool-face" style={{ '--swatch': textColor }}>A</span>
          <input type="color" aria-label="Text colour" value={textColor} onChange={(e) => { setTextColor(e.target.value); cmd.exec('foreColor', e.target.value, { css: true }) }} />
        </label>
        <label className="color-tool" title="Highlight colour">
          <span className="color-tool-face is-highlight" style={{ '--swatch': highlight }}>ab</span>
          <input type="color" aria-label="Highlight colour" value={highlight} onChange={(e) => { setHighlight(e.target.value); cmd.exec('hiliteColor', e.target.value, { css: true }) }} />
        </label>
      </Group>

      <Group caption="Paragraph">
        <Select aria-label="Paragraph style" className="ribbon-style" value={format.block} onChange={(e) => cmd.setBlock(e.target.value)}>
          <option value="p">Normal</option>
          <option value="h1">Title</option>
          <option value="h2">Heading 1</option>
          <option value="h3">Heading 2</option>
          <option value="blockquote">Quote</option>
        </Select>
        <ToolButton icon="bullets" label="Bulleted list" active={format.ul} onClick={() => cmd.exec('insertUnorderedList')} />
        <ToolButton icon="numbers" label="Numbered list" active={format.ol} onClick={() => cmd.exec('insertOrderedList')} />
        <Divider />
        <ToolButton icon="alignLeft" label="Align left" active={format.align === 'left'} onClick={() => cmd.exec('justifyLeft')} />
        <ToolButton icon="alignCenter" label="Centre" active={format.align === 'center'} onClick={() => cmd.exec('justifyCenter')} />
        <ToolButton icon="alignRight" label="Align right" active={format.align === 'right'} onClick={() => cmd.exec('justifyRight')} />
        <ToolButton icon="alignJustify" label="Justify" active={format.align === 'justify'} onClick={() => cmd.exec('justifyFull')} />
        <Divider />
        <ToolButton icon="outdent" label="Decrease indent" onClick={() => cmd.exec('outdent')} />
        <ToolButton icon="indent" label="Increase indent" onClick={() => cmd.exec('indent')} />
      </Group>

      <Group caption="Edit">
        <ToolButton icon="undo" label="Undo (Ctrl+Z)" onClick={() => cmd.exec('undo')} />
        <ToolButton icon="redo" label="Redo (Ctrl+Y)" onClick={() => cmd.exec('redo')} />
        <ToolButton label="Clear formatting" onClick={() => cmd.exec('removeFormat')}>Tx</ToolButton>
      </Group>
    </>
  )
}

function InsertPanel({ cmd, references, citationStyle, onCitationStyleChange, getDocumentHtml }) {
  const [url, setUrl] = useState('')
  const [referenceId, setReferenceId] = useState('')
  const sorted = sortReferences(references)
  const chosen = sorted.find((r) => String(r.id) === referenceId) ?? sorted[0]

  const addLink = () => { if (cmd.insertLink(url)) setUrl('') }
  const cited = () => citationReferenceOrder(getDocumentHtml(), sorted)
  const insertCitation = () => {
    if (!chosen) return
    const citedReferences = cited()
    const position = citedReferences.findIndex((reference) => reference.id === chosen.id)
    const number = position >= 0 ? position + 1 : citedReferences.length + 1
    const citation = formatInText(chosen, citationStyle, number)
    cmd.insertHtml(`<span data-reference-id="${chosen.id}" data-citation-style="${citationStyle}">${escapeHtml(citation)}</span>&nbsp;`)
  }
  const addBibliography = () => {
    const inDocument = cited()
    const items = citationStyle === 'ieee' || citationStyle === 'vancouver' ? inDocument : sortReferences(inDocument)
    const order = new Map(inDocument.map((reference, index) => [reference.id, index + 1]))
    const rows = items.map((reference) => (
      `<p>${escapeHtml(formatCitation(reference, citationStyle, order.get(reference.id)))}</p>`
    )).join('')
    cmd.insertHtml(`<div data-researchmate-bibliography="true"><h2>References</h2>${rows}</div>`)
  }

  return (
    <>
      <Group caption="Links and rules">
        <Input type="url" aria-label="Link address" className="ribbon-url" placeholder="https://example.com" value={url}
          onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }} />
        <ToolButton icon="link" label="Insert link" onClick={addLink} disabled={!url.trim()} />
        <ToolButton label="Insert horizontal line" onClick={() => cmd.exec('insertHorizontalRule')}>—</ToolButton>
      </Group>
      <Group caption="Citations">
        <Select aria-label="Citation style" className="ribbon-reference" value={citationStyle} onChange={(event) => onCitationStyleChange(event.target.value)}>
          {CITATION_STYLES.map((style) => <option key={style.value} value={style.value}>{style.label}</option>)}
        </Select>
        {sorted.length ? (
          <>
            <Select aria-label="Saved reference" className="ribbon-reference" value={chosen ? String(chosen.id) : ''} onChange={(e) => setReferenceId(e.target.value)}>
              {sorted.map((r) => <option key={r.id} value={r.id}>{formatInText(r)} {r.title.slice(0, 40)}</option>)}
            </Select>
            <button type="button" className="ribbon-text-button" onMouseDown={(e) => e.preventDefault()} onClick={insertCitation}>Insert citation</button>
            <button type="button" className="ribbon-text-button" onMouseDown={(e) => e.preventDefault()} disabled={!cited().length} title={!cited().length ? 'Insert at least one citation first.' : undefined} onClick={addBibliography}>Insert/update bibliography</button>
          </>
        ) : (
          <span className="ribbon-note">Save references on the References page to cite them here.</span>
        )}
      </Group>
    </>
  )
}

function LayoutPanel({ setup, onSetup }) {
  return (
    <Group caption="Page setup">
      <label className="ribbon-control">Size
        <Select value={setup.pageSize} onChange={(e) => onSetup({ pageSize: e.target.value })}>
          {Object.entries(PAGE_SIZES).map(([id, s]) => <option key={id} value={id}>{s.label}</option>)}
        </Select>
      </label>
      <label className="ribbon-control">Orientation
        <Select value={setup.orientation} onChange={(e) => onSetup({ orientation: e.target.value })}>
          <option value="portrait">Portrait</option><option value="landscape">Landscape</option>
        </Select>
      </label>
      <label className="ribbon-control">Margins
        <Select value={setup.margins} onChange={(e) => onSetup({ margins: e.target.value })}>
          <option value="normal">Normal</option><option value="narrow">Narrow</option>
        </Select>
      </label>
    </Group>
  )
}

export default function Ribbon({ cmd, setup, onSetup, references, citationStyle, onCitationStyleChange, getDocumentHtml, spellcheck, onSpellcheck, zoom, onZoom, focusMode, onFocusMode, words, chars }) {
  const [tab, setTab] = useState('home')
  return (
    <div className="ribbon">
      <Tabs label="Document tools" tabs={TABS} value={tab} onChange={setTab} />
      <div className="ribbon-panel" role="tabpanel">
        {tab === 'home' && <HomePanel cmd={cmd} />}
        {tab === 'insert' && <InsertPanel cmd={cmd} references={references} citationStyle={citationStyle}
          onCitationStyleChange={onCitationStyleChange} getDocumentHtml={getDocumentHtml} />}
        {tab === 'layout' && <LayoutPanel setup={setup} onSetup={onSetup} />}
        {tab === 'review' && (
          <Group caption="Proofing">
            <label className="ribbon-check"><input type="checkbox" checked={spellcheck} onChange={(e) => onSpellcheck(e.target.checked)} /> Check spelling as I type</label>
            <span className="ribbon-note">{words.toLocaleString()} words · {chars.toLocaleString()} characters</span>
          </Group>
        )}
        {tab === 'view' && (
          <Group caption="View">
            <label className="ribbon-control">Zoom {Math.round(zoom * 100)}%
              <input type="range" min="0.6" max="1.4" step="0.05" value={zoom} aria-label="Zoom" onChange={(e) => onZoom(Number(e.target.value))} />
            </label>
            <button type="button" className={`ribbon-text-button${focusMode ? ' is-active' : ''}`} aria-pressed={focusMode} onClick={() => onFocusMode(!focusMode)}>
              {focusMode ? 'Exit focus mode' : 'Focus mode'}
            </button>
          </Group>
        )}
      </div>
    </div>
  )
}
