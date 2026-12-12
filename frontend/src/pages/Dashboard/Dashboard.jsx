import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { dashboardApi, datasetsApi, questionnairesApi, referencesApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import ProgressBar from '../../components/ui/ProgressBar/ProgressBar'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import StatusChip from '../../components/ui/StatusChip/StatusChip'
import ProjectFormModal from '../../components/shared/ProjectFormModal/ProjectFormModal'
import { useProjects } from '../../context/ProjectsContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { daysUntil, describeDeadline, formatLongDate, greeting, parseDateOnly, relativeTime } from '../../utils/format'
import './Dashboard.css'

/* ------------------------------------------------------------------ data */

/** One request fan-out: the dashboard summary plus the counts the checklist needs.
 *  Secondary lists fall back to [] so one failing endpoint never blanks the page. */
async function loadDashboard() {
  const [dashboard, references, datasets, questionnaires] = await Promise.all([
    dashboardApi.get(),
    referencesApi.list().catch(() => []),
    datasetsApi.list().catch(() => []),
    questionnairesApi.list().catch(() => []),
  ])
  return {
    ...dashboard,
    counts: { references: references.length, datasets: datasets.length, questionnaires: questionnaires.length },
  }
}

function deadlineSentence(project) {
  const days = daysUntil(project.dueDate)
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`
  return `“${project.title}” is due ${when}.`
}

/* ------------------------------------------------------------ small parts */

function Tile({ icon, tone = 'pen', size = 20 }) {
  return (
    <span className={`dash-tile tone-${tone}`} aria-hidden="true">
      <Icon name={icon} size={size} />
    </span>
  )
}

function StatCard({ icon, tone, label, value, hint, to }) {
  return (
    <Link to={to} className="dash-stat">
      <div className="dash-stat-top">
        <span className="dash-stat-label">{label}</span>
        <Tile icon={icon} tone={tone} />
      </div>
      <strong className="dash-stat-value">{value}</strong>
      <span className="dash-stat-hint">{hint}</span>
    </Link>
  )
}

function DueBadge({ dueDate, status }) {
  if (!dueDate || status === 'completed') return null
  const { label, tone } = describeDeadline(dueDate)
  return (
    <span className={`dash-due due-${tone}`}>
      <Icon name="calendar" size={14} />
      {label}
    </span>
  )
}

function InlineEmpty({ icon, text, action }) {
  return (
    <div className="dash-empty">
      <Tile icon={icon} tone="muted" />
      <p>{text}</p>
      {action}
    </div>
  )
}

function Section({ title, link, children }) {
  return (
    <section className="dash-section">
      <header className="dash-section-head">
        <h2>{title}</h2>
        {link && (
          <Link to={link.to} className="dash-section-link">
            {link.label}
            <Icon name="arrow" size={15} />
          </Link>
        )}
      </header>
      {children}
    </section>
  )
}

/* --------------------------------------------------------------- checklist */

function GetStarted({ steps, onDismiss }) {
  const done = steps.filter((s) => s.done).length
  return (
    <section className="dash-start" aria-label="Get started">
      <header className="dash-start-head">
        <div>
          <h2>Set up your research workspace</h2>
          <p>{done === 0 ? 'Five quick steps to get the most out of ResearchMate.' : `${done} of ${steps.length} done. Keep going.`}</p>
        </div>
        <div className="dash-start-side">
          <div className="dash-start-meter" aria-hidden="true">
            <ProgressBar value={(done / steps.length) * 100} label="Setup progress" tone="ok" />
            <span>{done}/{steps.length}</span>
          </div>
          <button type="button" className="dash-start-hide" onClick={onDismiss}>Hide</button>
        </div>
      </header>
      <ol className="dash-steps">
        {steps.map((step, index) => {
          const body = (
            <>
              <span className="dash-step-mark" aria-hidden="true">
                {step.done ? <Icon name="check" size={15} /> : index + 1}
              </span>
              <span className="dash-step-text">
                <strong>{step.title}</strong>
                <small>{step.text}</small>
              </span>
              <Icon name="chevronRight" size={16} className="dash-step-go" />
            </>
          )
          const cls = `dash-step${step.done ? ' is-done' : ''}`
          return (
            <li key={step.id}>
              {step.to
                ? <Link to={step.to} className={cls}>{body}</Link>
                : <button type="button" className={cls} onClick={step.onClick}>{body}</button>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/* -------------------------------------------------------------- the page */

export default function Dashboard() {
  useDocumentTitle('Dashboard')
  const { projects: allProjects } = useProjects()
  const { data, loading, error, reload } = useFetch(loadDashboard, [])
  const [creating, setCreating] = useState(false)
  const [hidden, setHidden] = useLocalStorage('researchmate.hide-getting-started', false)

  const summary = data?.summary
  const nextDeadline = data?.deadlines?.[0]
  const lastDocument = data?.documents?.[0]

  const steps = useMemo(() => [
    { id: 'project', title: 'Create a project', text: 'Give your research a home', done: allProjects.length > 0, onClick: () => setCreating(true) },
    { id: 'document', title: 'Write a document', text: 'Draft in the editor', done: (summary?.documents ?? 0) > 0, to: '/editor' },
    { id: 'reference', title: 'Add a reference', text: 'Save a source to cite', done: (data?.counts.references ?? 0) > 0, to: '/references' },
    { id: 'questionnaire', title: 'Build a questionnaire', text: 'Design a survey', done: (data?.counts.questionnaires ?? 0) > 0, to: '/questionnaires' },
    { id: 'data', title: 'Analyse some data', text: 'Import and explore a dataset', done: (data?.counts.datasets ?? 0) > 0, to: '/analysis' },
  ], [allProjects.length, summary, data])

  const showStart = !loading && data && !hidden && steps.some((s) => !s.done)

  return (
    <div className="dash">
      <header className="dash-head">
        <div>
          <p className="dash-date">{formatLongDate()}</p>
          <h1>{greeting()}</h1>
          <p className="dash-sub">{nextDeadline ? deadlineSentence(nextDeadline) : 'Here is where your research stands today.'}</p>
        </div>
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>New project</Button>
      </header>

      {error && <ErrorMessage onRetry={reload}>{error}</ErrorMessage>}

      <div className="dash-stats">
        {loading && !data ? (
          [0, 1, 2, 3].map((n) => <Skeleton key={n} height="7.6rem" className="dash-skel" />)
        ) : data && (
          <>
            <StatCard to="/projects" icon="projects" tone="pen" label="Projects in progress" value={summary.activeProjects}
              hint={allProjects.length ? `of ${allProjects.length} ${allProjects.length === 1 ? 'project' : 'projects'}` : 'No projects yet'} />
            <StatCard to="/editor" icon="editor" tone="ok" label="Documents" value={summary.documents}
              hint={lastDocument ? `Edited ${relativeTime(lastDocument.updatedAt).toLowerCase()}` : 'Nothing written yet'} />
            <StatCard to="/references" icon="references" tone="ai" label="References" value={data.counts.references}
              hint={data.counts.references ? 'Ready to cite' : 'Library is empty'} />
            <StatCard to="/projects" icon="calendar" tone="warn" label="Deadlines ahead" value={summary.upcomingDeadlines}
              hint={nextDeadline ? `Next: ${describeDeadline(nextDeadline.dueDate).label.toLowerCase()}` : 'Nothing scheduled'} />
          </>
        )}
      </div>

      {showStart && <GetStarted steps={steps} onDismiss={() => setHidden(true)} />}

      <div className="dash-grid">
        <div className="dash-col">
          <Section title="Your projects" link={{ to: '/projects', label: 'All projects' }}>
            {loading && !data ? (
              <Skeleton height="7rem" />
            ) : data?.projects.length ? (
              <ul className="dash-list">
                {data.projects.map((project) => (
                  <li key={project.id}>
                    <Link to={`/projects/${project.id}`} className="dash-project">
                      <Tile icon="projects" tone={project.status === 'active' ? 'pen' : 'muted'} />
                      <div className="dash-project-main">
                        <div className="dash-project-top">
                          <strong>{project.title}</strong>
                          <StatusChip status={project.status} />
                        </div>
                        <div className="dash-project-meta">
                          <p>{project.researchArea || 'No research area'}</p>
                          <DueBadge dueDate={project.dueDate} status={project.status} />
                        </div>
                        <div className="dash-project-progress">
                          <ProgressBar value={project.progress} label={`${project.title} progress`} />
                          <span>{project.progress}%</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <InlineEmpty icon="projects" text="No projects yet. Start one to track progress and deadlines."
                action={<Button size="sm" variant="primary" icon="plus" onClick={() => setCreating(true)}>New project</Button>} />
            )}
          </Section>

          <Section title="Recent documents" link={{ to: '/editor', label: 'Open editor' }}>
            {loading && !data ? (
              <Skeleton height="5rem" />
            ) : data?.documents.length ? (
              <ul className="dash-list">
                {data.documents.map((doc) => (
                  <li key={doc.id}>
                    <Link to={`/editor/${doc.id}`} className="dash-doc">
                      <Tile icon="editor" tone="ok" size={18} />
                      <span className="dash-doc-title">{doc.title}</span>
                      <span className="dash-doc-project">{doc.projectTitle ?? 'No project'}</span>
                      <span className="dash-doc-time">{relativeTime(doc.updatedAt)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <InlineEmpty icon="editor" text="Documents you save will appear here."
                action={<Button size="sm" to="/editor" icon="plus">Write a document</Button>} />
            )}
          </Section>
        </div>

        <div className="dash-col">
          <Section title="Upcoming deadlines">
            {loading && !data ? (
              <Skeleton height="6rem" />
            ) : data?.deadlines.length ? (
              <ol className="dash-timeline">
                {data.deadlines.map((project) => {
                  const date = parseDateOnly(project.dueDate)
                  const info = describeDeadline(project.dueDate)
                  return (
                    <li key={project.id}>
                      <time className="dash-day" dateTime={project.dueDate}>
                        <strong>{date.getDate()}</strong>
                        <span>{date.toLocaleDateString(undefined, { month: 'short' })}</span>
                      </time>
                      <div className="dash-timeline-body">
                        <p>{project.title}</p>
                        <span className={`dash-due due-${info.tone}`}>{info.label}</span>
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <InlineEmpty icon="calendar" text="No deadlines coming up. Add a due date to a project to see it here." />
            )}
          </Section>

          <Section title="Quick actions">
            <div className="dash-actions">
              <button type="button" className="dash-action" onClick={() => setCreating(true)}>
                <Tile icon="projects" tone="pen" /><span>New project</span>
              </button>
              <Link to="/editor" className="dash-action"><Tile icon="editor" tone="ok" /><span>Write a document</span></Link>
              <Link to="/references" className="dash-action"><Tile icon="references" tone="ai" /><span>Add a reference</span></Link>
              <Link to="/questionnaires" className="dash-action"><Tile icon="questionnaire" tone="warn" /><span>Build a survey</span></Link>
              <Link to="/analysis" className="dash-action"><Tile icon="analysis" tone="pen" /><span>Analyse data</span></Link>
              <Link to="/assistant" className="dash-action"><Tile icon="assistant" tone="ai" /><span>Ask the AI</span></Link>
            </div>
          </Section>
        </div>
      </div>

      <ProjectFormModal open={creating} onClose={() => setCreating(false)} onSaved={reload} />
    </div>
  )
}