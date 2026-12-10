import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import { useAuth } from '../../context/AuthContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import './Landing.css'

const FEATURES = [
  {
    icon: 'projects',
    title: 'Keep the research on track',
    text: 'Bring questions, milestones and deadlines together in one focused workspace.',
  },
  {
    icon: 'editor',
    title: 'Write with confidence',
    text: 'Draft, format, cite and refine your work without losing sight of your sources.',
  },
  {
    icon: 'analysis',
    title: 'Make sense of your data',
    text: 'Explore datasets, check quality and turn findings into clear reports.',
  },
]

function Brand() {
  return (
    <Link to="/" className="marketing-brand" aria-label="ResearchMate home">
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-swipe" />
        <span className="brand-letter">R</span>
      </span>
      <span>ResearchMate</span>
    </Link>
  )
}

function WorkspacePreview() {
  return (
    <div className="landing-preview" aria-label="Illustration of the ResearchMate workspace">
      <div className="preview-topbar">
        <span className="preview-dot" />
        <span className="preview-dot" />
        <span className="preview-dot" />
        <span className="preview-topbar-title">ResearchMate workspace</span>
      </div>
      <div className="preview-content">
        <aside className="preview-nav" aria-hidden="true">
          <span className="preview-logo">R</span>
          <span className="is-current"><Icon name="dashboard" size={15} /> Overview</span>
          <span><Icon name="projects" size={15} /> Projects</span>
          <span><Icon name="editor" size={15} /> Documents</span>
          <span><Icon name="analysis" size={15} /> Analysis</span>
        </aside>
        <div className="preview-main" aria-hidden="true">
          <div className="preview-heading">
            <div>
              <span className="preview-eyebrow">YOUR RESEARCH</span>
              <strong>Good morning</strong>
            </div>
            <span className="preview-avatar">R</span>
          </div>
          <div className="preview-metrics">
            <div><span>Active projects</span><strong>03</strong><small>Moving forward</small></div>
            <div><span>Documents</span><strong>12</strong><small>Ready to refine</small></div>
            <div><span>Sources</span><strong>28</strong><small>Organised in one place</small></div>
          </div>
          <div className="preview-project">
            <div className="preview-project-heading">
              <span><strong>Study progress</strong><small>Research milestones</small></span>
              <span className="preview-status">ON TRACK</span>
            </div>
            <div className="preview-chart">
              {[34, 48, 41, 66, 55, 78, 70, 92, 82, 100].map((height, index) => (
                <span key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
            <div className="preview-chart-labels"><span>Planning</span><span>Writing</span><span>Analysis</span><span>Complete</span></div>
          </div>
          <div className="preview-note">
            <span className="preview-note-icon"><Icon name="editor" size={16} /></span>
            <span><strong>Literature review</strong><small>Updated just now</small></span>
            <Icon name="arrow" size={16} />
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  const { user } = useAuth()
  useDocumentTitle('ResearchMate — Your research, in one place')

  return (
    <div className="landing">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="marketing-nav">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
        </nav>
        <div className="marketing-nav-actions">
          {user ? (
            <Button to="/dashboard" variant="primary">Open workspace</Button>
          ) : (
            <>
              <Link className="marketing-login" to="/login">Log in</Link>
              <Button to="/signup" variant="primary">Create account</Button>
            </>
          )}
        </div>
      </header>

      <main id="main">
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-kicker"><span /> A calmer way to do research</span>
            <h1>From first question to <span className="marked">final report.</span></h1>
            <p className="landing-lead">
              Plan your work, shape your ideas and understand your data in one research workspace,
              built to help you keep moving.
            </p>
            <div className="landing-hero-actions">
              <Button to={user ? '/dashboard' : '/signup'} variant="primary" icon="arrow">
                {user ? 'Open your workspace' : 'Get started'}
              </Button>
              <a className="landing-secondary" href="#features">Explore the workspace</a>
            </div>
            <div className="landing-trust">
              <span className="trust-check"><Icon name="check" size={14} /></span>
              <span>One private workspace for every account</span>
            </div>
          </div>
          <div className="landing-hero-art">
            <span className="hero-art-orbit hero-art-orbit-one" />
            <span className="hero-art-orbit hero-art-orbit-two" />
            <WorkspacePreview />
            <div className="landing-float-note">
              <span><Icon name="check" size={16} /></span>
              <span><strong>Progress, made visible</strong><small>Small steps add up.</small></span>
            </div>
          </div>
        </section>

        <section className="landing-features" id="features" aria-labelledby="features-title">
          <div className="landing-section-intro">
            <span className="landing-eyebrow">YOUR RESEARCH, CONNECTED</span>
            <h2 id="features-title">Everything you need to move the work forward.</h2>
            <p>Less time juggling tools. More room to think clearly about the work itself.</p>
          </div>
          <div className="landing-feature-grid">
            {FEATURES.map((feature, index) => (
              <article className="landing-feature" key={feature.title}>
                <span className={`feature-icon feature-icon-${index}`}><Icon name={feature.icon} size={21} /></span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
                <span className="feature-number">0{index + 1}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-process" id="how-it-works">
          <div>
            <span className="landing-eyebrow">A THOUGHTFUL WORKFLOW</span>
            <h2>Make progress you can see.</h2>
            <p>Start with a project, build your evidence, then bring the pieces together into work you can stand behind.</p>
          </div>
          <ol className="landing-steps">
            <li><span>01</span><div><strong>Set your direction</strong><p>Capture your research question, scope and next milestone.</p></div></li>
            <li><span>02</span><div><strong>Build your work</strong><p>Draft documents, save references and gather responses.</p></div></li>
            <li><span>03</span><div><strong>Understand the findings</strong><p>Explore your data and prepare a clear report of what you found.</p></div></li>
          </ol>
        </section>

        <section className="landing-cta">
          <div>
            <span className="landing-eyebrow">YOUR NEXT STEP STARTS HERE</span>
            <h2>Give your research a place to grow.</h2>
          </div>
          <Button to={user ? '/dashboard' : '/signup'} variant="primary" icon="arrow">
            {user ? 'Open workspace' : 'Create your account'}
          </Button>
        </section>
      </main>

      <footer className="landing-footer">
        <Brand />
        <span>ResearchMate · A focused workspace for thoughtful research.</span>
        {!user && <Link to="/login">Log in</Link>}
      </footer>
    </div>
  )
}
