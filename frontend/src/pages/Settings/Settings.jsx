import Panel from '../../components/ui/Panel/Panel'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { SelectField, Toggle } from '../../components/ui/Field/Field'
import Icon from '../../components/ui/Icon/Icon'
import { useSettings } from '../../context/SettingsContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import './Settings.css'

const THEMES = [
  { value: 'system', label: 'Match system', icon: 'settings' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
]

export default function Settings() {
  useDocumentTitle('Settings')
  const { settings, update } = useSettings()

  return (
    <div className="settings-page">
      <PageHeader title="Settings" subtitle="Preferences are saved on this device and applied straight away." />

      <div className="settings-stack">
        <Panel title="Appearance">
          <fieldset className="theme-picker">
            <legend className="field-label">Theme</legend>
            <div className="theme-options">
              {THEMES.map((theme) => (
                <label key={theme.value} className={`theme-option${settings.theme === theme.value ? ' is-selected' : ''}`}>
                  <input type="radio" name="theme" value={theme.value} checked={settings.theme === theme.value}
                    onChange={() => update({ theme: theme.value })} />
                  <Icon name={theme.icon} size={18} />
                  <span>{theme.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="settings-divider" />
          <Toggle label="Compact layout" description="Tighter type and spacing so more fits on screen."
            checked={settings.compactMode} onChange={(compactMode) => update({ compactMode })} />
        </Panel>

        <Panel title="Writing" description="Applies to the document editor.">
          <Toggle label="Keep a recovery copy while I write"
            description="Stores unsaved changes in this browser so a closed tab or crash never loses your draft. Use Save to put the document in your workspace."
            checked={settings.autoSave} onChange={(autoSave) => update({ autoSave })} />
          <div className="settings-divider" />
          <Toggle label="Check spelling as I type" checked={settings.spellcheck} onChange={(spellcheck) => update({ spellcheck })} />
          <div className="settings-divider" />
          <div className="settings-grid">
            <SelectField label="Default page size" value={settings.pageSize} onChange={(e) => update({ pageSize: e.target.value })}>
              <option value="a4">A4</option><option value="letter">Letter</option><option value="legal">Legal</option>
              <option value="a3">A3</option><option value="a5">A5</option>
            </SelectField>
            <SelectField label="Orientation" value={settings.orientation} onChange={(e) => update({ orientation: e.target.value })}>
              <option value="portrait">Portrait</option><option value="landscape">Landscape</option>
            </SelectField>
            <SelectField label="Margins" value={settings.margins} onChange={(e) => update({ margins: e.target.value })}>
              <option value="normal">Normal (1 in)</option><option value="narrow">Narrow (0.5 in)</option>
            </SelectField>
          </div>
        </Panel>

        <Panel title="Your data">
          <ul className="settings-facts">
            <li><Icon name="database" size={18} /><span>Projects, documents, references, questionnaires and datasets are stored in <code>backend/analyze.db</code> on this computer. To back everything up, copy that file.</span></li>
            <li><Icon name="assistant" size={18} /><span>AI features send your prompt, and the project context you select, to Google Gemini. Add <code>GEMINI_API_KEY</code> to the <code>.env</code> file in the project folder and restart the backend to enable them.</span></li>
          </ul>
        </Panel>
      </div>
    </div>
  )
}
