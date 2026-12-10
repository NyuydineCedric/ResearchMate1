import Icon from '../../components/ui/Icon/Icon'

/**
 * Toolbar button that never steals focus from the document (mousedown is cancelled), so the
 * text selection survives the click. `icon` or children (e.g. a bold "B") supply the face.
 */
export default function ToolButton({ icon, label, active = false, onClick, children, disabled, className = '' }) {
  return (
    <button
      type="button"
      className={`tool-button${active ? ' is-active' : ''} ${className}`.trim()}
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {icon ? <Icon name={icon} size={17} /> : children}
    </button>
  )
}
