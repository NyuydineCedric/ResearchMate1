import './Panel.css'

/** A titled surface. `flush` removes body padding (for tables/lists that run edge to edge). */
export default function Panel({ title, description, actions, flush = false, className = '', children, as: Tag = 'section', ...rest }) {
  return (
    <Tag className={`panel ${className}`.trim()} {...rest}>
      {(title || actions) && (
        <div className="panel-header">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p className="panel-description">{description}</p>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </div>
      )}
      <div className={`panel-body${flush ? ' is-flush' : ''}`}>{children}</div>
    </Tag>
  )
}
