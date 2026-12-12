/** Single source of truth for the sidebar, route titles and the dashboard's quick links. */
export const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/projects', label: 'Projects', icon: 'projects' },
  { to: '/editor', label: 'Documents', icon: 'editor' },
  { to: '/references', label: 'References', icon: 'references' },
  { to: '/questionnaires', label: 'Questionnaires', icon: 'questionnaire' },
  { to: '/analysis', label: 'Data analysis', icon: 'analysis' },
  { to: '/assistant', label: 'AI assistant', icon: 'assistant' },
  { to: '/methodology', label: 'Methodology assistant', icon: 'references' },
]

export const FOOTER_ITEMS = [{ to: '/settings', label: 'Settings', icon: 'settings' }]
