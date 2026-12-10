import { useEffect, useRef } from 'react'
import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'
import Button from '../../components/ui/Button/Button'
import { useSettings } from '../../context/SettingsContext'
import { formatNumber } from '../../utils/format'
import { safeFileName } from '../../utils/download'

// Register only what a bar chart needs (keeps the bundle small).
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

/** Histogram for numeric variables, top-category bars for categorical ones. */
export default function DistributionChart({ variable }) {
  const canvasRef = useRef(null)
  const { settings } = useSettings() // re-draw with the right colours when the theme changes
  const numeric = variable.kind === 'numeric'

  useEffect(() => {
    const labels = numeric
      ? (variable.histogram ?? []).map((bin) => `${formatNumber(bin.start, 2)} – ${formatNumber(bin.end, 2)}`)
      : (variable.frequencies ?? []).map((item) => item.value)
    const counts = numeric
      ? (variable.histogram ?? []).map((bin) => bin.count)
      : (variable.frequencies ?? []).map((item) => item.count)
    const color = numeric ? css('--pen') : css('--ai')

    const chart = new Chart(canvasRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: numeric ? 'Observations' : 'Responses', data: counts, backgroundColor: color, borderRadius: 4, maxBarThickness: 46 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        plugins: { legend: { display: false }, tooltip: { intersect: false } },
        scales: {
          x: { grid: { display: false }, ticks: { color: css('--ink-2'), maxRotation: 0, autoSkip: true }, title: { display: true, text: numeric ? variable.name : 'Category', color: css('--ink-3') } },
          y: { beginAtZero: true, grid: { color: css('--line') }, border: { display: false }, ticks: { color: css('--ink-2'), precision: 0 }, title: { display: true, text: 'Responses', color: css('--ink-3') } },
        },
      },
    })
    return () => chart.destroy()
  }, [variable, numeric, settings.theme])

  const downloadPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const link = document.createElement('a')
    link.download = `${safeFileName(variable.name, 'distribution')}-distribution.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <div className="distribution-chart">
      <canvas ref={canvasRef} role="img" aria-label={`Distribution of ${variable.name}`} />
      <Button size="sm" icon="download" onClick={downloadPng}>Download chart PNG</Button>
    </div>
  )
}
