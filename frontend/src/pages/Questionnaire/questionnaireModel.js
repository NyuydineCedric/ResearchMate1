/** Draft model for the builder. Items carry a stable client `key` and an `optionsText` string
 *  (one option per line) so typing in the textarea never fights with array normalisation. */
let counter = 0
const uid = () => `q${Date.now().toString(36)}${(counter++).toString(36)}`

export const SCALE_OPTIONS = ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree']
export const CHOICE_OPTIONS = ['Option 1', 'Option 2']

export const QUESTION_TYPES = [
  { value: 'text', label: 'Short text' },
  { value: 'multiple-choice', label: 'Multiple choice' },
  { value: 'scale', label: 'Likert scale' },
]

export const defaultOptionsFor = (type) =>
  type === 'scale' ? SCALE_OPTIONS.join('\n') : type === 'multiple-choice' ? CHOICE_OPTIONS.join('\n') : ''

export const newItem = (type = 'text') => ({ key: uid(), prompt: '', type, optionsText: defaultOptionsFor(type), required: false })

export const emptyDraft = (projectId = null) => ({ id: null, title: '', projectId, items: [] })

export const fromApiItems = (items) =>
  items.map((i) => ({ key: uid(), prompt: i.prompt, type: i.type, optionsText: (i.options ?? []).join('\n'), required: i.required }))

export const parseOptions = (text) => text.split('\n').map((o) => o.trim()).filter(Boolean)

export const toApiItems = (items) =>
  items.map((i) => ({
    prompt: i.prompt.trim(),
    type: i.type,
    options: i.type === 'text' ? [] : parseOptions(i.optionsText),
    required: i.required,
  }))

export const fromApiQuestionnaire = (q) => ({ id: q.id, title: q.title, projectId: q.projectId, items: fromApiItems(q.items) })

/** Returns a human-readable problem, or null when the draft can be saved. */
export function validateDraft(draft) {
  if (!draft.title.trim()) return 'Give the questionnaire a title.'
  for (let i = 0; i < draft.items.length; i++) {
    const item = draft.items[i]
    if (!item.prompt.trim()) return `Question ${i + 1} needs a prompt.`
    if (item.type !== 'text' && parseOptions(item.optionsText).length < 2) {
      return `Question ${i + 1} needs at least two options, one per line.`
    }
  }
  return null
}

/** Cheap structural comparison used to detect unsaved changes. */
export const draftSignature = (draft) =>
  JSON.stringify({ t: draft.title.trim(), p: draft.projectId, i: toApiItems(draft.items) })
