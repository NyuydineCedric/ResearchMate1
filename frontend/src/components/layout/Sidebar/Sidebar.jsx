import { NavLink, useNavigate } from 'react-router-dom'
import Icon from '../../ui/Icon/Icon'
import { useSettings } from '../../../context/SettingsContext'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { FOOTER_ITEMS, NAV_ITEMS } from '../navigation'
import './Sidebar.css'

function NavItem({ item, onNavigate }) {
  return (
    <NavLink to={item.to} end={item.end} className="nav-link" onClick={onNavigate}>
      {({ isActive }) => (
        <>
          <Icon name={item.icon} size={19} />
          <span className={isActive ? 'marked' : ''}>{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

export default function Sidebar({ open, onNavigate }) {
  const { settings, update } = useSettings()
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const isDark =
    settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)

  const signOut = async () => {
    try {
      await logout()
      onNavigate()
      navigate('/')
    } catch (error) {
      toast.error(`Could not sign out. ${error.message}`)
    }
  }

  return (
    <aside className={`sidebar${open ? ' is-open' : ''}`} aria-label="Primary">
      <NavLink to="/dashboard" className="brand" onClick={onNavigate} aria-label="ResearchMate dashboard">
        <span className="brand-mark" aria-hidden="true">
          <span className="brand-swipe" />
          <span className="brand-letter">R</span>
        </span>
        <span className="brand-name">ResearchMate</span>
      </NavLink>

      <nav className="nav" aria-label="Main">
        {NAV_ITEMS.map((item) => <NavItem key={item.to} item={item} onNavigate={onNavigate} />)}
      </nav>

      <div className="sidebar-footer">
        {FOOTER_ITEMS.map((item) => <NavItem key={item.to} item={item} onNavigate={onNavigate} />)}
        <button type="button" className="nav-link" onClick={signOut}>
          <Icon name="logout" size={19} />
          <span>Sign out</span>
        </button>
        <button
          type="button"
          className="nav-link theme-toggle"
          onClick={() => update({ theme: isDark ? 'light' : 'dark' })}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        >
          <Icon name={isDark ? 'sun' : 'moon'} size={19} />
          <span>{isDark ? 'Light theme' : 'Dark theme'}</span>
        </button>
        <p className="sidebar-note">{user?.email}</p>
      </div>
    </aside>
  )
}
