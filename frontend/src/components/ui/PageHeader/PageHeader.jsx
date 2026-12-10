import './PageHeader.css'

export default function PageHeader({ title, subtitle, meta, actions }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {meta && <p className="page-header-meta">{meta}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}
