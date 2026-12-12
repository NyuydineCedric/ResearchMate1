import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { projectsApi } from '../../api'
import Button from '../../components/ui/Button/Button'
import Icon from '../../components/ui/Icon/Icon'
import ProgressBar from '../../components/ui/ProgressBar/ProgressBar'
import { TextareaField, TextField, SelectField } from '../../components/ui/Field/Field'
import { ErrorMessage, Skeleton } from '../../components/ui/Spinner/Spinner'
import StatusChip from '../../components/ui/StatusChip/StatusChip'
import { useToast } from '../../context/ToastContext'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { useFetch } from '../../hooks/useFetch'
import { describeDeadline, formatDate, relativeTime } from '../../utils/format'
import './ProjectWorkspace.css'

const EMPTY_BRIEF = {
  topic: '',
  background: '',
  problem: '',
  objectives: '',
  questions: '',
  hypotheses: '',
  location: '',
  targetPopulation: '',
}

const BRIEF_FIELDS = [
  { key: 'topic', label: 'Research topic or title', maxLength: 1500 },
  { key: 'background', label: 'Background of the study', maxLength: 6000, rows: 4 },
  { key: 'problem', label: 'Statement of the problem', maxLength: 6000, rows: 4 },
  { key: 'objectives', label: 'Research objectives', maxLength: 5000, rows: 3 },
  { key: 'questions', label: 'Research questions', maxLength: 5000, rows: 3 },
  { key: 'hypotheses', label: 'Research hypotheses', maxLength: 3000, rows: 3, optional: true },
  { key: 'location', label: 'Research location', maxLength: 500 },
  { key: 'targetPopulation', label: 'Target population', maxLength: 3000, rows: 2 },
]

const MILESTONE_STATUS_LABELS = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed',
}

const STAGE_LINKS = {
  topic: (id) => ({ to: `/assistant?projectId=${id}`, label: 'Refine topic with AI' }),
  proposal: (id) => ({ to: `/editor?projectId=${id}`, label: 'Draft your proposal' }),
  literature: (id) => ({ to: `/references?projectId=${id}`, label: 'Manage references' }),
  methodology: (id) => ({ to: `/methodology?projectId=${id}`, label: 'Build methodology' }),
  questionnaire: (id) => ({ to: `/questionnaires?projectId=${id}`, label: 'Create a questionnaire' }),
  data_collection: (id) => ({ to: `/questionnaires?projectId=${id}`, label: 'Collect responses' }),
  analysis: (id) => ({ to: `/analysis?projectId=${id}`, label: 'Analyse project data' }),
  discussion: (id) => ({ to: `/assistant?projectId=${id}`, label: 'Interpret results with AI' }),
  writing: (id) => ({ to: `/editor?projectId=${id}`, label: 'Write a chapter' }),
  supervisor_review: (id) => ({ to: `/editor?projectId=${id}`, label: 'Open documents and reviews' }),
}

const RESOURCE_LINKS = [
  { key: 'documents', label: 'Documents', icon: 'editor', route: (id) => `/editor?projectId=${id}`, value: (r) => r.documents.count },
  { key: 'references', label: 'References', icon: 'references', route: (id) => `/references?projectId=${id}`, value: (r) => r.references.papersWithPdf ? `${r.references.count} · ${r.references.papersWithPdf} PDFs` : r.references.count },
  { key: 'methodologies', label: 'Methodology drafts', icon: 'references', route: (id) => `/methodology?projectId=${id}`, value: (r) => r.methodologies.count },
  { key: 'questionnaires', label: 'Questionnaires', icon: 'questionnaire', route: (id) => `/questionnaires?projectId=${id}`, value: (r) => r.questionnaires.count },
  { key: 'datasets', label: 'Datasets', icon: 'database', route: (id) => `/analysis?projectId=${id}`, value: (r) => r.datasets.count },
  { key: 'conversations', label: 'AI conversations', icon: 'assistant', route: (id) => `/assistant?projectId=${id}`, value: (r) => r.conversations.count },
]

function milestoneSnapshot(milestones) {
  return Object.fromEntries(milestones.map((milestone) => [
    milestone.stageKey,
    { status: milestone.status, dueDate: milestone.dueDate ?? '' },
  ]))
}

function ResourceCard({ item, resources, projectId }) {
  return (
    <Link className="workspace-resource" to={item.route(projectId)}>
      <span className="workspace-resource-icon"><Icon name={item.icon} size={19} /></span>
      <span className="workspace-resource-label">{item.label}</span>
      <strong>{item.value(resources)}</strong>
      <Icon name="chevronRight" size={16} className="workspace-resource-chevron" />
    </Link>
  )
}

function ResearchBrief({ brief, onChange, onSave, saving, dirty }) {
  return (
    <form className="workspace-brief" onSubmit={(event) => { event.preventDefault(); onSave() }}>
      <div className="workspace-section-heading">
        <div>
          <h2>Research brief</h2>
          <p>Keep the core study details here so linked AI tools can reuse them.</p>
        </div>
        <Button type="submit" variant="primary" loading={saving} disabled={!dirty}>
          Save research brief
        </Button>
      </div>
      <div className="workspace-brief-grid">
        {BRIEF_FIELDS.map((field) => {
          const Component = field.rows ? TextareaField : TextField
          return (
            <Component
              key={field.key}
              label={field.label}
              optional={field.optional}
              rows={field.rows}
              maxLength={field.maxLength}
              value={brief[field.key] ?? ''}
              onChange={(event) => onChange(field.key, event.target.value)}
            />
          )
        })}
      </div>
    </form>
  )
}

function StageCard({ milestone, snapshot, projectId, onChange, onSave, saving }) {
  const saved = snapshot[milestone.stageKey]
  const current = saved ?? { status: milestone.status, dueDate: milestone.dueDate ?? '' }
  const changed = current.status !== milestone.status || current.dueDate !== (milestone.dueDate ?? '')
  const action = STAGE_LINKS[milestone.stageKey](projectId)
  const deadline = current.dueDate ? describeDeadline(current.dueDate) : null

  return (
    <article className={`workspace-stage${current.status === 'completed' ? ' is-complete' : ''}`}>
      <div className="workspace-stage-head">
        <span className="workspace-stage-number" aria-hidden="true">
          {current.status === 'completed' ? <Icon name="check" size={16} /> : milestone.order}
        </span>
        <div className="workspace-stage-title">
          <h3>{milestone.title}</h3>
          <span className={`workspace-stage-status status-${current.status}`}>
            {MILESTONE_STATUS_LABELS[current.status]}
          </span>
        </div>
      </div>
      <div className="workspace-stage-controls">
        <SelectField
          label="Stage status"
          value={current.status}
          onChange={(event) => onChange(milestone.stageKey, { ...current, status: event.target.value })}
        >
          {Object.entries(MILESTONE_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </SelectField>
        <TextField
          label="Target date"
          type="date"
          optional
          value={current.dueDate}
          onChange={(event) => onChange(milestone.stageKey, { ...current, dueDate: event.target.value })}
        />
      </div>
      {deadline && current.status !== 'completed' && (
        <p className={`workspace-stage-deadline due-${deadline.tone}`}>
          <Icon name="calendar" size={14} /> {formatDate(current.dueDate)} · {deadline.label}
        </p>
      )}
      <div className="workspace-stage-actions">
        <Link className="workspace-stage-link" to={action.to}>{action.label}<Icon name="arrow" size={15} /></Link>
        {changed && (
          <Button size="sm" variant="ghost" loading={saving} onClick={() => onSave(milestone.stageKey, current)}>
            Save milestone
          </Button>
        )}
      </div>
    </article>
  )
}

function WorkspaceResources({ resources, projectId }) {
  return (
    <section className="workspace-panel" aria-labelledby="workspace-resources-title">
      <div className="workspace-section-heading">
        <div>
          <h2 id="workspace-resources-title">Project resources</h2>
          <p>Tools and records already linked to this project.</p>
        </div>
      </div>
      <div className="workspace-resource-grid">
        {RESOURCE_LINKS.map((item) => (
          <ResourceCard key={item.key} item={item} resources={resources} projectId={projectId} />
        ))}
      </div>
      {(resources.documents.pendingReviews > 0 || resources.documents.comments > 0) && (
        <div className="workspace-review-note" role="status">
          <Icon name="chat" size={17} />
          <span>
            {resources.documents.pendingReviews > 0
              ? `${resources.documents.pendingReviews} supervisor correction${resources.documents.pendingReviews === 1 ? '' : 's'} awaiting review`
              : `${resources.documents.comments} supervisor comment${resources.documents.comments === 1 ? '' : 's'} on project documents`}
          </span>
          <Link to={`/editor?projectId=${projectId}`}>Open project documents</Link>
        </div>
      )}
    </section>
  )
}

function RecentActivity({ resources, projectId }) {
  const recentDocuments = resources.documents.recent
  const recentReferences = resources.references.recent
  const recentMethodologies = resources.methodologies.recent
  const recentQuestionnaires = resources.questionnaires.recent
  const recentDatasets = resources.datasets.recent
  const recentConversations = resources.conversations.recent
  const empty = !recentDocuments.length && !recentReferences.length
    && !recentMethodologies.length && !recentQuestionnaires.length
    && !recentDatasets.length && !recentConversations.length

  return (
    <section className="workspace-panel" aria-labelledby="workspace-activity-title">
      <div className="workspace-section-heading">
        <div>
          <h2 id="workspace-activity-title">Recent project work</h2>
          <p>Open linked items directly in their existing tools.</p>
        </div>
      </div>
      {empty ? (
        <p className="workspace-activity-empty">Project documents, references, questionnaires, and datasets will appear here as you create them.</p>
      ) : (
        <ul className="workspace-activity-list">
          {recentDocuments.map((item) => (
            <li key={`document-${item.id}`}>
              <Link to={`/editor/${item.id}`}>
                <Icon name={item.pendingChangeCount ? 'chat' : 'editor'} size={17} />
                <span>{item.title}</span>
                {item.pendingChangeCount > 0 && <strong>{item.pendingChangeCount} pending</strong>}
                <small>{relativeTime(item.updatedAt)}</small>
              </Link>
            </li>
          ))}
          {recentReferences.map((item) => (
            <li key={`reference-${item.id}`}>
              <Link to={`/references?projectId=${projectId}`}>
                <Icon name="references" size={17} />
                <span>{item.title}</span>
                <small>{[item.authors, item.year].filter(Boolean).join(' · ') || 'Reference'}</small>
              </Link>
            </li>
          ))}
          {recentMethodologies.map((item) => (
            <li key={`methodology-${item.id}`}>
              <Link to={`/methodology?projectId=${projectId}`}>
                <Icon name="references" size={17} />
                <span>{item.title}</span>
                <small>Methodology draft · {relativeTime(item.updatedAt)}</small>
              </Link>
            </li>
          ))}
          {recentQuestionnaires.map((item) => (
            <li key={`questionnaire-${item.id}`}>
              <Link to={`/questionnaires/${item.id}?projectId=${projectId}`}>
                <Icon name="questionnaire" size={17} />
                <span>{item.title}</span>
                <small>{item.responseCount} responses · {item.questionCount} questions</small>
              </Link>
            </li>
          ))}
          {recentDatasets.map((item) => (
            <li key={`dataset-${item.sourceName}`}>
              <Link to={`/analysis?projectId=${projectId}`}>
                <Icon name="database" size={17} />
                <span>{item.sourceName}</span>
                <small>{item.rowCount.toLocaleString()} rows · {item.columnCount} variables</small>
              </Link>
            </li>
          ))}
          {recentConversations.map((item) => (
            <li key={`conversation-${item.id}`}>
              <Link to={`/assistant?projectId=${projectId}&conversationId=${item.id}`}>
                <Icon name="assistant" size={17} />
                <span>{item.title}</span>
                <small>{relativeTime(item.updatedAt)}</small>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function ProjectWorkspace() {
  const { projectId: projectIdParam } = useParams()
  const projectId = Number(projectIdParam)
  const validProjectId = Number.isSafeInteger(projectId) && projectId > 0
  const toast = useToast()
  const {
    data: workspace,
    loading,
    error,
    reload,
    setData,
  } = useFetch(
    () => validProjectId
      ? projectsApi.workspace(projectId)
      : Promise.reject(new Error('Choose a valid research project.')),
    [projectId],
  )
  const [brief, setBrief] = useState(EMPTY_BRIEF)
  const [briefBaseline, setBriefBaseline] = useState(EMPTY_BRIEF)
  const [milestoneEdits, setMilestoneEdits] = useState({})
  const [savingBrief, setSavingBrief] = useState(false)
  const [savingMilestone, setSavingMilestone] = useState('')

  useDocumentTitle(workspace?.project?.title ? `${workspace.project.title} · Workspace` : 'Project workspace')

  useEffect(() => {
    if (!workspace) return
    const nextBrief = { ...EMPTY_BRIEF, ...workspace.researchContext }
    setBrief(nextBrief)
    setBriefBaseline(nextBrief)
    setMilestoneEdits(milestoneSnapshot(workspace.milestones))
  }, [workspace])

  const stageCompletion = useMemo(() => {
    const milestones = workspace?.milestones ?? []
    const complete = milestones.filter((item) => item.status === 'completed').length
    return { complete, total: milestones.length, percent: milestones.length ? Math.round((complete / milestones.length) * 100) : 0 }
  }, [workspace?.milestones])

  const briefDirty = JSON.stringify(brief) !== JSON.stringify(briefBaseline)

  const changeBrief = (key, value) => setBrief((current) => ({ ...current, [key]: value }))

  const saveBrief = async () => {
    setSavingBrief(true)
    try {
      const saved = await projectsApi.updateResearchContext(projectId, brief)
      setData(saved)
      toast.success('Research brief saved. Linked AI tools will use the updated context.')
    } catch (cause) {
      toast.error(`Research brief was not saved. ${cause.message}`)
    } finally {
      setSavingBrief(false)
    }
  }

  const changeMilestone = (stageKey, value) => {
    setMilestoneEdits((current) => ({ ...current, [stageKey]: value }))
  }

  const saveMilestone = async (stageKey, value) => {
    setSavingMilestone(stageKey)
    try {
      const saved = await projectsApi.updateMilestone(projectId, stageKey, {
        status: value.status,
        dueDate: value.dueDate || null,
      })
      setData((current) => ({
        ...current,
        milestones: current.milestones.map((milestone) => (
          milestone.stageKey === stageKey ? saved : milestone
        )),
      }))
      setMilestoneEdits((current) => ({ ...current, [stageKey]: { status: saved.status, dueDate: saved.dueDate ?? '' } }))
      toast.success('Milestone updated.')
    } catch (cause) {
      toast.error(`Milestone was not updated. ${cause.message}`)
    } finally {
      setSavingMilestone('')
    }
  }

  if (loading && !workspace) {
    return (
      <div className="project-workspace-page">
        <Skeleton height="8rem" />
        <Skeleton height="5rem" />
        <Skeleton height="20rem" />
      </div>
    )
  }
  if (error || !workspace) {
    return (
      <div className="project-workspace-page">
        <ErrorMessage onRetry={reload}>{error ?? 'Research project not found.'}</ErrorMessage>
        <Button to="/projects" variant="ghost">Back to projects</Button>
      </div>
    )
  }

  const { project, resources, milestones } = workspace
  const outstanding = milestones.filter((milestone) => milestone.status !== 'completed')
  const nextDeadline = milestones
    .filter((milestone) => milestone.dueDate && milestone.status !== 'completed')
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate))[0]
  const primaryNext = outstanding.find((milestone) => milestone.status === 'in_progress') ?? outstanding[0]

  return (
    <div className="project-workspace-page">
      <div className="workspace-breadcrumb">
        <Link to="/projects"><Icon name="chevronLeft" size={16} /> All projects</Link>
      </div>
      <header className="workspace-header">
        <div className="workspace-header-copy">
          <div className="workspace-title-row">
            <h1>{project.title}</h1>
            <StatusChip status={project.status} />
          </div>
          <p>{project.researchArea || 'Research project'}{project.description ? ` · ${project.description}` : ''}</p>
          <div className="workspace-deadline">
            <Icon name="calendar" size={15} />
            <span>Project deadline: {formatDate(project.dueDate)}</span>
            {project.dueDate && project.status !== 'completed' && (
              <span className={`workspace-deadline-label due-${describeDeadline(project.dueDate).tone}`}>
                {describeDeadline(project.dueDate).label}
              </span>
            )}
          </div>
        </div>
        <div className="workspace-header-action">
          <Link className="workspace-assistant-link" to={`/assistant?projectId=${project.id}`}>
            <Icon name="assistant" size={18} /> Ask about this project
          </Link>
        </div>
      </header>

      <section className="workspace-overview" aria-label="Research progress">
        <div className="workspace-overview-top">
          <div>
            <h2>Research journey</h2>
            <p>{stageCompletion.complete} of {stageCompletion.total} stages completed</p>
          </div>
          <strong>{stageCompletion.percent}%</strong>
        </div>
        <ProgressBar value={stageCompletion.percent} label="Research journey completion" tone="ok" />
        <div className="workspace-overview-bottom">
          <span>{outstanding.length} outstanding stage{outstanding.length === 1 ? '' : 's'}</span>
          {nextDeadline && (
            <span className={`workspace-next-deadline due-${describeDeadline(nextDeadline.dueDate).tone}`}>
              Next milestone: {nextDeadline.title} · {formatDate(nextDeadline.dueDate)}
            </span>
          )}
        </div>
      </section>

      <div className="workspace-summary-grid">
        <article className="workspace-summary-card">
          <span>Outstanding work</span>
          <strong>{outstanding.length}</strong>
          <small>{primaryNext ? `Next: ${primaryNext.title}` : 'All stages marked complete'}</small>
        </article>
        <article className="workspace-summary-card">
          <span>Questionnaire responses</span>
          <strong>{resources.questionnaires.responses.toLocaleString()}</strong>
          <small>{resources.questionnaires.count} questionnaire{resources.questionnaires.count === 1 ? '' : 's'}</small>
        </article>
        <article className="workspace-summary-card">
          <span>Collected data rows</span>
          <strong>{resources.datasets.rows.toLocaleString()}</strong>
          <small>{resources.datasets.count} linked dataset{resources.datasets.count === 1 ? '' : 's'}</small>
        </article>
        <article className="workspace-summary-card">
          <span>Supervisor feedback</span>
          <strong>{resources.documents.pendingReviews.toLocaleString()}</strong>
          <small>Pending document corrections</small>
        </article>
      </div>

      <ResearchBrief
        brief={brief}
        onChange={changeBrief}
        onSave={saveBrief}
        saving={savingBrief}
        dirty={briefDirty}
      />

      <WorkspaceResources resources={resources} projectId={project.id} />

      <section className="workspace-panel" aria-labelledby="workspace-stages-title">
        <div className="workspace-section-heading">
          <div>
            <h2 id="workspace-stages-title">Research stages and milestones</h2>
            <p>Track each part of the research journey, set target dates, and continue in the existing tool.</p>
          </div>
        </div>
        <div className="workspace-stage-grid">
          {milestones.map((milestone, index) => (
            <StageCard
              key={milestone.stageKey}
              milestone={{ ...milestone, order: index + 1 }}
              snapshot={milestoneEdits}
              projectId={project.id}
              onChange={changeMilestone}
              onSave={saveMilestone}
              saving={savingMilestone === milestone.stageKey}
            />
          ))}
        </div>
      </section>

      <RecentActivity resources={resources} projectId={project.id} />
    </div>
  )
}
