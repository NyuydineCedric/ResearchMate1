import './ProgressBar.css'

export default function ProgressBar({ value, label, tone = 'pen', className = '' }) {
  const safe = Math.max(0, Math.min(100, value))
  return (
    <div
      className={`progress progress-${tone} ${className}`.trim()}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safe}
    >
      <span className="progress-fill" style={{ width: `${safe}%` }} />
    </div>
  )
}
