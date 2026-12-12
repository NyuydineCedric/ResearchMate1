import { escapeHtml } from '../../utils/richText'
import { normalizeQuestionType } from './questionnaireModel'

const responseHint = (item) => {
  const type = normalizeQuestionType(item.type)
  if (['multiple_choice', 'likert', 'linear_scale', 'yes_no'].includes(type)) {
    return `<ul>${item.options.map((option) => `<li>&#9675; ${escapeHtml(option)}</li>`).join('')}</ul>`
  }
  if (type === 'checkboxes' || type === 'dropdown') {
    return `<ul>${item.options.map((option) => `<li>&#9744; ${escapeHtml(option)}</li>`).join('')}</ul>`
  }
  if (type === 'date') return '<p>Date: ____________________</p>'
  if (type === 'long_text') return '<p>________________________________________________________________</p><p>________________________________________________________________</p><p>________________________________________________________________</p>'
  return '<p>________________________________________________________________</p>'
}

export function questionnaireToDocumentHtml(questionnaire) {
  const items = questionnaire.items ?? []
  const content = items.map((item) => (
    `<li><p><strong>${escapeHtml(item.prompt)}</strong>${item.required ? ' <em>(Required)</em>' : ''}</p>${responseHint(item)}</li>`
  )).join('')
  const instructions = questionnaire.instructions
    ? `<section><h2>Instructions to participants</h2><p>${escapeHtml(questionnaire.instructions).replace(/\n/g, '<br>')}</p></section>`
    : ''
  const consent = questionnaire.consent
    ? `<section><h2>Informed consent</h2><p>${escapeHtml(questionnaire.consent).replace(/\n/g, '<br>')}</p><p>&#9744; I have read and agree to participate.</p></section>`
    : ''
  return [
    '<header><p><strong>University / Institution:</strong> ________________________________________</p>',
    '<p><strong>Research title:</strong> _______________________________________________________</p>',
    '<p><strong>Researcher name:</strong> __________________________ <strong>Student ID:</strong> ______________</p></header>',
    `<h1>${escapeHtml(questionnaire.title)}</h1>`,
    '<p>Please answer each question as accurately as you can. Your participation is voluntary.</p>',
    instructions,
    consent,
    `<h2>Questions</h2><ol>${content}</ol>`,
    '<p>Thank you for your time and contribution.</p>',
    '<footer><p>Research questionnaire | Page numbering is added when exported or printed</p></footer>',
  ].join('')
}
