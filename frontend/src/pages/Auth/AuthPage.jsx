import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import './AuthPage.css'

export default function AuthPage({ mode }) {
  const isSignup = mode === 'signup'
  const { login, register, loadError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useDocumentTitle(isSignup ? 'Create account' : 'Log in')

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (isSignup && password !== confirmPassword) {
      setError('Those passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const authenticate = isSignup ? register : login
      await authenticate({ email, password })
      const from = location.state?.from
      const returnTo = typeof from?.pathname === 'string'
        && from.pathname.startsWith('/')
        && !from.pathname.startsWith('//')
        && from.pathname !== '/login'
        && from.pathname !== '/signup'
        ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
        : '/dashboard'
      navigate(returnTo, { replace: true })
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <a className="skip-link" href="#auth-form">Skip to form</a>
      <aside className="auth-showcase">
        <Link to="/" className="auth-brand" aria-label="ResearchMate home">
          <span className="brand-mark" aria-hidden="true">
            <span className="brand-swipe" />
            <span className="brand-letter">R</span>
          </span>
          <span>ResearchMate</span>
        </Link>
        <div className="auth-showcase-copy">
          <span className="auth-eyebrow">A workspace for thoughtful research</span>
          <h1>Make room for the work that matters.</h1>
          <p>Bring your projects, writing, sources and data together, and take the next step with clarity.</p>
        </div>
        <div className="auth-showcase-note">
          <span className="auth-showcase-check"><Icon name="check" size={17} /></span>
          <span><strong>Your work, in its own space.</strong><small>Every account has a separate research workspace.</small></span>
        </div>
        <div className="auth-abstract" aria-hidden="true">
          <span className="auth-abstract-page"><i /><i /><i /><b /></span>
          <span className="auth-abstract-marker" />
        </div>
      </aside>

      <main className="auth-main" id="auth-form">
        <div className="auth-mobile-brand">
          <Link to="/" className="auth-brand" aria-label="ResearchMate home">
            <span className="brand-mark" aria-hidden="true">
              <span className="brand-swipe" />
              <span className="brand-letter">R</span>
            </span>
            <span>ResearchMate</span>
          </Link>
          <Link to="/" className="auth-home-link">Home</Link>
        </div>
        <section className="auth-card" aria-labelledby="auth-title">
          <span className="auth-card-kicker">{isSignup ? 'START YOUR WORKSPACE' : 'WELCOME BACK'}</span>
          <h2 id="auth-title">{isSignup ? 'Create your account' : 'Log in to ResearchMate'}</h2>
          <p className="auth-card-description">
            {isSignup
              ? 'Set up a private space for your research and writing.'
              : 'Pick up where you left off.'}
          </p>

          {loadError && <p className="auth-info" role="status">{loadError}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}

          <form className="auth-form" onSubmit={submit}>
            <label className="auth-field">
              <span>Email address</span>
              <input
                className="control"
                type="email"
                name="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                maxLength={254}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="auth-field">
              <span>Password</span>
              <input
                className="control"
                type="password"
                name="password"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                minLength={isSignup ? 12 : undefined}
                maxLength={128}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {isSignup && <small>Use at least 12 characters.</small>}
            </label>
            {isSignup && (
              <label className="auth-field">
                <span>Confirm password</span>
                <input
                  className="control"
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={128}
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </label>
            )}
            <Button type="submit" variant="primary" className="auth-submit" loading={submitting}>
              {isSignup ? 'Create account' : 'Log in'}
            </Button>
          </form>

          <p className="auth-switch">
            {isSignup ? 'Already have an account?' : 'New to ResearchMate?'}
            {' '}
            <Link to={isSignup ? '/login' : '/signup'} state={location.state}>
              {isSignup ? 'Log in' : 'Create an account'}
            </Link>
          </p>
          {isSignup && (
            <p className="auth-legacy-note">
              On an existing installation, the first account keeps the current workspace. Later accounts start with a separate workspace.
            </p>
          )}
        </section>
        <p className="auth-footer"><Icon name="database" size={15} /> Your research records are kept in your account workspace.</p>
      </main>
    </div>
  )
}
