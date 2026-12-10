import { useId } from 'react'
import './Field.css'

/** Label + control + hint/error wrapper. Wires htmlFor/aria-describedby for you. */
function FieldShell({ id, label, hint, error, optional, className, children }) {
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className ?? ''}`.trim()}>
      {label && (
        <label className="field-label" htmlFor={id}>
          {label}
          {optional && <span className="field-optional">optional</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="field-error" id={`${id}-msg`} role="alert">{error}</p>
      ) : (
        hint && <p className="field-hint" id={`${id}-msg`}>{hint}</p>
      )}
    </div>
  )
}

const describe = (id, error, hint) => (error || hint ? `${id}-msg` : undefined)

export function TextField({ label, hint, error, optional, className, ...input }) {
  const id = useId()
  return (
    <FieldShell {...{ id, label, hint, error, optional, className }}>
      <input id={id} className="control" aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)} {...input} />
    </FieldShell>
  )
}

export function SelectField({ label, hint, error, optional, className, children, ...select }) {
  const id = useId()
  return (
    <FieldShell {...{ id, label, hint, error, optional, className }}>
      <select id={id} className="control control-select" aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)} {...select}>
        {children}
      </select>
    </FieldShell>
  )
}

export function TextareaField({ label, hint, error, optional, className, ...textarea }) {
  const id = useId()
  return (
    <FieldShell {...{ id, label, hint, error, optional, className }}>
      <textarea id={id} className="control control-textarea" aria-invalid={Boolean(error)} aria-describedby={describe(id, error, hint)} {...textarea} />
    </FieldShell>
  )
}

/** Bare controls for toolbars and tight layouts (no label wrapper). Always pass aria-label. */
export const Input = ({ className = '', ...props }) => <input className={`control ${className}`.trim()} {...props} />
export const Select = ({ className = '', children, ...props }) => (
  <select className={`control control-select ${className}`.trim()} {...props}>{children}</select>
)
export const Textarea = ({ className = '', ...props }) => (
  <textarea className={`control control-textarea ${className}`.trim()} {...props} />
)

/** Inline checkbox/switch row. */
export function Toggle({ label, description, checked, onChange, ...rest }) {
  const id = useId()
  return (
    <label className="toggle" htmlFor={id}>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {description && <span className="toggle-description">{description}</span>}
      </span>
      <input id={id} type="checkbox" role="switch" className="toggle-input" checked={checked} onChange={(e) => onChange(e.target.checked)} {...rest} />
      <span className="toggle-track" aria-hidden="true" />
    </label>
  )
}
