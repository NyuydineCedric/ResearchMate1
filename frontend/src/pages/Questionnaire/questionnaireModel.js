/** Draft model for the builder. Items carry a stable client `key` and an `optionsText` string
 *  (one option per line) so typing in the textarea never fights with array normalisation. */
let counter = 0
const uid = () => `q${Date.now().toString(36)}${(counter++).toString(36)}`

export const SCALE_OPTIONS = ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree']
export const CHOICE_OPTIONS = ['Option 1', 'Option 2']

export const QUESTION_TYPES = [
  { value: 'short_text', label: 'Short answer' },
  { value: 'long_text', label: 'Long answer' },
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'checkboxes', label: 'Checkboxes (select all)' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'likert', label: 'Likert scale' },
  { value: 'linear_scale', label: 'Linear scale' },
  { value: 'yes_no', label: 'Yes / No' },
  { value: 'date', label: 'Date' },
]

export const CHOICE_TYPES = new Set([
  'multiple_choice', 'checkboxes', 'dropdown', 'likert', 'linear_scale',
])

const typeAliases = {
  text: 'short_text',
  'multiple-choice': 'multiple_choice',
  scale: 'likert',
}

export const normalizeQuestionType = (type) => typeAliases[type] ?? type

export const defaultOptionsFor = (type) => {
  if (type === 'likert') return SCALE_OPTIONS.join('\n')
  if (type === 'linear_scale') return ['1', '2', '3', '4', '5'].join('\n')
  if (type === 'yes_no') return ['Yes', 'No'].join('\n')
  return CHOICE_TYPES.has(type) ? CHOICE_OPTIONS.join('\n') : ''
}

export const newItem = (type = 'short_text') => ({
  key: uid(), prompt: '', type, optionsText: defaultOptionsFor(type), required: false,
  objective: '', variable: '', demographic: false, branchKey: null, branchEquals: '',
})

export const emptyDraft = (projectId = null) => ({
  id: null, title: '', projectId, instructions: '', consent: '',
  settings: { anonymous: true, preventDuplicates: false, responseLimit: '', deadline: '' },
  items: [],
})

export const fromApiItems = (items) => {
  const mapped = items.map((i) => ({
    key: uid(), id: i.id, prompt: i.prompt, type: normalizeQuestionType(i.type),
    optionsText: (i.options ?? defaultOptionsFor(normalizeQuestionType(i.type)).split('\n')).join('\n'),
    required: i.required, objective: i.objective ?? '', variable: i.variable ?? '',
    demographic: i.demographic ?? false,
    branchKey: null, branchEquals: i.branch?.equals ?? '',
  }))
  const keyById = new Map(mapped.map((item) => [item.id, item.key]))
  mapped.forEach((item, index) => {
    const branch = items[index].branch
    if (branch) item.branchKey = keyById.get(branch.questionId) ?? null
  })
  return mapped
}

export const parseOptions = (text) => text.split('\n').map((o) => o.trim()).filter(Boolean)

export const toApiItems = (items) => {
  const questionIdByKey = new Map()
  let nextId = Math.max(0, ...items.map((item) => Number.isSafeInteger(item.id) ? item.id : 0)) + 1
  items.forEach((item) => {
    const id = Number.isSafeInteger(item.id) && item.id > 0 ? item.id : nextId++
    questionIdByKey.set(item.key, id)
  })
  return items.map((i) => ({
    id: questionIdByKey.get(i.key),
    prompt: i.prompt.trim(),
    type: i.type,
    options: CHOICE_TYPES.has(i.type) || i.type === 'yes_no' ? parseOptions(i.optionsText) : [],
    required: i.required,
    objective: i.objective.trim(),
    variable: i.variable.trim(),
    demographic: Boolean(i.demographic),
    branch: i.branchKey && questionIdByKey.has(i.branchKey)
      ? { questionId: questionIdByKey.get(i.branchKey), equals: i.branchEquals }
      : null,
  }))
}

export const fromApiQuestionnaire = (q) => ({
  id: q.id, title: q.title, projectId: q.projectId,
  instructions: q.instructions ?? '', consent: q.consent ?? '',
  settings: {
    anonymous: q.settings?.anonymous ?? true,
    preventDuplicates: q.settings?.preventDuplicates ?? false,
    responseLimit: q.settings?.responseLimit ?? '',
    deadline: q.settings?.deadline ?? '',
  },
  items: fromApiItems(q.items),
})

/** Returns a human-readable problem, or null when the draft can be saved. */
export function validateDraft(draft) {
  if (!draft.title.trim()) return 'Give the questionnaire a title.'
  for (let i = 0; i < draft.items.length; i++) {
    const item = draft.items[i]
    if (!item.prompt.trim()) return `Question ${i + 1} needs a prompt.`
    if (CHOICE_TYPES.has(item.type) && parseOptions(item.optionsText).length < 2) {
      return `Question ${i + 1} needs at least two options, one per line.`
    }
    if (item.type === 'yes_no' && parseOptions(item.optionsText).join('|') !== 'Yes|No') {
      return `Question ${i + 1} must use the Yes and No options.`
    }
    const parentIndex = item.branchKey
      ? draft.items.findIndex((previous) => previous.key === item.branchKey)
      : -1
    if (item.branchKey && (parentIndex < 0 || parentIndex >= i || !item.branchEquals)) {
      return `Question ${i + 1} needs a complete branching rule.`
    }
  }
  return null
}

/** Cheap structural comparison used to detect unsaved changes. */
export const draftSignature = (draft) =>
  JSON.stringify({
    t: draft.title.trim(), p: draft.projectId,
    instructions: draft.instructions, consent: draft.consent, settings: draft.settings,
    i: toApiItems(draft.items),
  })

export const toApiSettings = (settings) => ({
  anonymous: Boolean(settings.anonymous),
  preventDuplicates: Boolean(settings.preventDuplicates),
  responseLimit: settings.responseLimit === '' ? null : Number(settings.responseLimit),
  deadline: settings.deadline || null,
})
