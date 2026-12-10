import './StatusChip.css'

export const STATUS_LABELS = {
  planning: 'Planning',
  active: 'In progress',
  paused: 'Paused',
  completed: 'Completed',
}

export default function StatusChip({ status }) {
  return <span className={`status-chip status-${status}`}>{STATUS_LABELS[status] ?? status}</span>
}
