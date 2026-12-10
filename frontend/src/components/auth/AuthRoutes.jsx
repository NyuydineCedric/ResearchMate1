import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { Spinner } from '../ui/Spinner/Spinner'
import './AuthRoutes.css'

function SessionLoading() {
  return (
    <main className="auth-route-loading" aria-live="polite">
      <Spinner label="Checking your session…" />
    </main>
  )
}

export function RequireAuth() {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <SessionLoading />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

export function GuestOnly() {
  const { user, loading } = useAuth()
  if (loading) return <SessionLoading />
  if (user) return <Navigate to="/dashboard" replace />
  return <Outlet />
}
