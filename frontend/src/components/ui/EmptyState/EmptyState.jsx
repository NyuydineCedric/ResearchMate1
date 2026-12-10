import Icon from '../Icon/Icon'
import './EmptyState.css'

/** An empty screen is an invitation: say what belongs here and offer the next step. */
export default function EmptyState({ icon = 'file', title, message, action, compact = false }) {
  return (
    <div className={`empty-state${compact ? ' is-compact' : ''}`}>
      <span className="empty-icon"><Icon name={icon} size={compact ? 20 : 24} /></span>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  )
}
