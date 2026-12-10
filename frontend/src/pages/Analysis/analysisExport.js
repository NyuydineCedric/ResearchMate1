import { toCsv } from '../../utils/csv'
import { safeFileName } from '../../utils/download'

/** Plain machine-readable number: no thousands separators (they turn into text in many Excel
 *  locales), and float noise such as 3.4110000000000005 trimmed to 6 decimals. */
const plain = (value) => (typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(6)) : '')

/** Summary statistics for every variable, as CSV rows. */
export function buildAnalysisCsv(dataset) {
  const n = (stat, value) => (stat.kind === 'numeric' ? plain(value) : '')
  const rows = [
    ['Dataset', dataset.sourceName],
    ['Project', dataset.projectTitle || 'Unlinked'],
    ['Observations', dataset.rowCount],
    ['Variables', dataset.columnCount],
    ['Duplicate rows', dataset.duplicateRows],
    [],
    ['Variable', 'Type', 'Valid', 'Missing', 'Mean', 'Median', 'Standard deviation', 'Variance', 'Minimum', 'Q1', 'Q2', 'Q3', 'Maximum', 'Distinct values', 'Top categories'],
    ...dataset.columnStats.map((s) => [
      s.name, s.kind, s.nonMissing, s.missing,
      n(s, s.mean), n(s, s.median), n(s, s.standardDeviation), n(s, s.variance),
      n(s, s.min), n(s, s.quartiles?.q1), n(s, s.quartiles?.q2), n(s, s.quartiles?.q3), n(s, s.max),
      s.kind === 'categorical' ? s.unique ?? 0 : '',
      s.kind === 'categorical' ? (s.frequencies ?? []).map((f) => `${f.value} (${f.count}; ${plain(f.percentage)}%)`).join(' | ') : '',
    ]),
  ]
  const base = safeFileName(dataset.sourceName.replace(/\.[^.]+$/, ''), 'dataset')
  return { filename: `${base}-analysis.csv`, content: toCsv(rows) }
}

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

export function buildAnalysisHtml(dataset) {
  const base = safeFileName(dataset.sourceName.replace(/\.[^.]+$/, ''), 'dataset')
  const tableRows = dataset.columnStats.map((stat) => `
    <tr>
      <td>${escapeHtml(stat.name)}</td><td>${escapeHtml(stat.kind)}</td>
      <td>${stat.nonMissing}</td><td>${stat.missing}</td>
      <td>${stat.kind === 'numeric' ? plain(stat.mean) : ''}</td>
      <td>${stat.kind === 'numeric' ? plain(stat.median) : ''}</td>
      <td>${stat.kind === 'numeric' ? plain(stat.min) : ''}</td>
      <td>${stat.kind === 'numeric' ? plain(stat.max) : stat.unique ?? ''}</td>
    </tr>`).join('')
  const warnings = dataset.qualityWarnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join('')
  const content = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Analysis report - ${escapeHtml(dataset.sourceName)}</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;max-width:1100px;margin:40px auto;padding:0 20px;color:#1b2430}
h1,h2{line-height:1.2}dl{display:flex;gap:2rem;flex-wrap:wrap}dt{color:#566273}dd{margin:0;font-size:1.25rem;font-weight:650}
table{width:100%;border-collapse:collapse;margin:1rem 0}th,td{text-align:left;padding:.45rem;border:1px solid #d6dbe2}th{background:#edf0f5}
@media print{body{margin:0;max-width:none}}
</style></head><body>
<h1>Data analysis report</h1><p><strong>${escapeHtml(dataset.sourceName)}</strong></p>
<dl><div><dt>Observations</dt><dd>${dataset.rowCount}</dd></div><div><dt>Variables</dt><dd>${dataset.columnCount}</dd></div><div><dt>Duplicate rows</dt><dd>${dataset.duplicateRows}</dd></div></dl>
<h2>Variable summaries</h2><table><thead><tr><th>Variable</th><th>Type</th><th>Valid</th><th>Missing</th><th>Mean</th><th>Median</th><th>Minimum</th><th>Maximum / distinct</th></tr></thead><tbody>${tableRows}</tbody></table>
<h2>Data quality notes</h2><ul>${warnings}</ul>
<p>Descriptive results only. Review assumptions and source data before drawing conclusions.</p>
</body></html>`
  return { filename: `${base}-analysis.html`, content }
}