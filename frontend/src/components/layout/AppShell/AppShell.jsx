import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../Sidebar/Sidebar'
import { IconButton } from '../../ui/Button/Button'
import { Spinner } from '../../ui/Spinner/Spinner'
import { ProjectsProvider } from '../../../context/ProjectsContext'
import './AppShell.css'

export default function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()

  // Close the mobile drawer on navigation and return to the top of the new page.
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  return (
    <ProjectsProvider>
      <div className="shell">
        <a className="skip-link" href="#main">Skip to content</a>
        <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
        {menuOpen && <button type="button" className="scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}

        <div className="shell-body">
          <div className="mobile-bar">
            <IconButton icon="menu" label="Open menu" onClick={() => setMenuOpen(true)} />
            <span className="mobile-title">ResearchMate</span>
          </div>
          <main id="main" className="shell-main" tabIndex={-1}>
            <Suspense fallback={<div className="shell-loading"><Spinner label="Loading…" /></div>}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </ProjectsProvider>
  )
}
