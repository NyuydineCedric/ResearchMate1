import './DataTable.css'

/** Scrollable, accessible table shell. Pass numeric column indexes via `numericColumns` to right-align. */
export default function DataTable({ columns, rows, numericColumns = [], caption, maxHeight }) {
  return (
    <div className="data-table-wrap" style={maxHeight ? { maxHeight } : undefined} tabIndex={0} role="region" aria-label={caption}>
      <table className="data-table">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>{columns.map((column, i) => <th key={`${column}-${i}`} scope="col" className={numericColumns.includes(i) ? 'is-num' : ''}>{column}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>{row.map((cell, c) => <td key={c} className={numericColumns.includes(c) ? 'is-num' : ''}>{cell}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
