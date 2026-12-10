import { Link } from 'react-router-dom'
import Icon from '../Icon/Icon'
import './Button.css'

/**
 * variant: primary | secondary | ghost | danger     size: sm | md
 * Pass `to` to render a router link styled as a button. `loading` disables and shows a spinner.
 */
export default function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  to,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  const classes = `btn btn-${variant} btn-${size}${loading ? ' is-loading' : ''} ${className}`.trim()
  const content = (
    <>
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={size === 'sm' ? 15 : 17} />}
      {children && <span className="btn-label">{children}</span>}
      {iconRight && !loading && <Icon name={iconRight} size={size === 'sm' ? 15 : 17} />}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    )
  }
  return (
    <button type={type} className={classes} disabled={rest.disabled || loading} {...rest}>
      {content}
    </button>
  )
}

/** Square icon-only button. `label` is required for accessibility. */
export function IconButton({ icon, label, size = 'md', variant = 'ghost', className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`btn btn-icon btn-${variant} btn-${size} ${className}`.trim()}
      aria-label={label}
      title={label}
      {...rest}
    >
      <Icon name={icon} size={size === 'sm' ? 16 : 18} />
    </button>
  )
}
