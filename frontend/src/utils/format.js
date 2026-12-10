const DAY_MS = 86_400_000

/** Parses a YYYY-MM-DD string as a local calendar date (avoids the UTC off-by-one bug). */
export function parseDateOnly(value) {
  if (!value) return null
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return null
  return new Date(year, month - 1, day)
}

export function formatDate(value, fallback = 'No deadline') {
  const date = parseDateOnly(value)
  if (!date || Number.isNaN(date.getTime())) return fallback
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Whole days from today to a YYYY-MM-DD date. Negative when it has passed. */
export function daysUntil(value) {
  const target = parseDateOnly(value)
  if (!target) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / DAY_MS)
}

export function describeDeadline(value) {
  const days = daysUntil(value)
  if (days === null) return { label: 'No deadline', tone: 'none' }
  if (days < 0) return { label: `${-days} day${days === -1 ? '' : 's'} overdue`, tone: 'late' }
  if (days === 0) return { label: 'Due today', tone: 'soon' }
  if (days === 1) return { label: 'Due tomorrow', tone: 'soon' }
  if (days <= 7) return { label: `${days} days left`, tone: 'soon' }
  if (days <= 31) return { label: pluralize(Math.max(1, Math.round(days / 7)), 'week') + ' left', tone: 'later' }
  return { label: pluralize(Math.max(1, Math.round(days / 30)), 'month') + ' left', tone: 'later' }
}

/** "Just now", "12 min ago", "Yesterday", "Mar 4" */
export function relativeTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Recently'
  const minutes = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/** relativeTime for use mid-sentence: "Saved just now", "Updated yesterday". */
export function relativeTimeInline(iso) {
  const text = relativeTime(iso)
  return /^(Just|Yesterday)/.test(text) ? text[0].toLowerCase() + text.slice(1) : text
}

export function formatLongDate(date = new Date()) {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 5) return 'Working late?'
  if (hour < 12) return 'Good morning.'
  if (hour < 18) return 'Good afternoon.'
  return 'Good evening.'
}

export function formatNumber(value, maximumFractionDigits = 3) {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—'
  return new Intl.NumberFormat(undefined, { maximumFractionDigits }).format(value)
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count.toLocaleString()} ${count === 1 ? singular : plural}`
}
