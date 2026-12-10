import './Spinner.css'

export function Spinner({ label = 'Loading…' }) {
  return (
    <span className="spinner-wrap" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </span>
  )
}

/** Placeholder block that keeps layout stable while data loads. */
export function Skeleton({ height = '1rem', width = '100%', className = '' }) {
  return <span className={`skeleton ${className}`.trim()} style={{ height, width }} aria-hidden="true" />
}

export function ErrorMessage({ children, onRetry }) {
  return (
    <div className="error-message" role="alert">
      <p>{children}</p>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  )
}
