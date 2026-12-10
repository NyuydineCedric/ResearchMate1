import { toCsv } from '../../utils/csv'

/** One row per response; columns are the distinct question prompts in order of appearance. */
export function buildResponsesCsv(responses) {
  const prompts = []
  responses.forEach((r) => r.answers.forEach((a) => { if (!prompts.includes(a.prompt)) prompts.push(a.prompt) }))
  const ordered = [...responses].reverse() // API returns newest first; export oldest first
  const rows = [
    ['Response ID', 'Submitted at', ...prompts],
    ...ordered.map((r) => [r.id, r.submittedAt, ...prompts.map((p) => r.answers.find((a) => a.prompt === p)?.answer ?? '')]),
  ]
  return toCsv(rows)
}
