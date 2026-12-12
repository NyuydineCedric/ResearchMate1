import { downloadFile, safeFileName } from '../../utils/download'
import { escapeHtml, htmlToPlainText } from '../../utils/richText'
import { pageGeometry } from './pageSetup'

export const EXPORT_FORMATS = [
  { value: 'doc', label: 'Word document (.doc)', help: 'Opens in Microsoft Word, LibreOffice and Google Docs.' },
  { value: 'pdf', label: 'PDF (via print)', help: 'Opens your browser’s print dialog. Choose “Save as PDF” as the printer.' },
  { value: 'html', label: 'Web page (.html)', help: 'A standalone page you can open in any browser.' },
  { value: 'txt', label: 'Plain text (.txt)', help: 'Text only, without formatting.' },
]

function buildHtml({ title, html, setup, word }) {
  const page = pageGeometry(setup)
  const namespaces = word
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"'
    : ''
  return `<!doctype html>
<html${namespaces} lang="en">
<head>
<meta charset="utf-8">
<meta name="ProgId" content="Word.Document">
<meta name="Generator" content="ResearchMate">
<title>${escapeHtml(title)}</title>
<style>
  @page {
    size: ${page.label} ${page.landscape ? 'landscape' : 'portrait'};
    margin: ${page.marginInches};
    @bottom-right { content: "Page " counter(page); font: 9pt Arial, sans-serif; color: #586575; }
  }
  body { color: #1b2233; font-family: Literata, Georgia, 'Times New Roman', serif; font-size: 11pt; line-height: 1.6; }
  h1, h2, h3 { font-family: Arial, Helvetica, sans-serif; line-height: 1.2; page-break-after: avoid; }
  header { margin-bottom: 1.5em; padding-bottom: .6em; border-bottom: 1px solid #c3ccdb; }
  footer { margin-top: 2em; padding-top: .5em; border-top: 1px solid #c3ccdb; color: #586575; font-size: 9pt; }
  blockquote { margin-left: 1em; padding-left: 1em; border-left: 3px solid #b6c8d9; color: #586575; }
  pre, code { font-family: Consolas, monospace; }
  table { width: 100%; border-collapse: collapse; margin: 1em 0; }
  th, td { border: 1px solid #c3ccdb; padding: 0.45em 0.6em; text-align: left; vertical-align: top; }
  img { display: block; max-width: 100%; height: auto; margin: 1rem auto; }
  figcaption { margin-top: 0.4em; color: #586575; font-size: 0.9em; text-align: center; }
</style>
</head>
<body>
<main>${html || '<p></p>'}</main>
</body>
</html>`
}

/** Prints through a hidden iframe (no pop-up blocker problems). */
function printHtml(content) {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  document.body.append(frame)
  const doc = frame.contentDocument
  doc.open()
  doc.write(content)
  doc.close()
  const cleanup = () => window.setTimeout(() => frame.remove(), 1000)
  frame.contentWindow.addEventListener('afterprint', cleanup)
  window.setTimeout(() => {
    frame.contentWindow.focus()
    frame.contentWindow.print()
  }, 250)
  window.setTimeout(cleanup, 120_000)
}

/** Exports the given editor HTML. Returns a short message describing what happened. */
export function exportDocument({ format, title, html, setup }) {
  const name = safeFileName(title)
  if (format === 'pdf') {
    printHtml(buildHtml({ title, html, setup }))
    return 'Print dialog opened. Choose “Save as PDF” to finish.'
  }
  if (format === 'doc') {
    downloadFile(`${name}.doc`, buildHtml({ title, html, setup, word: true }), 'application/msword')
    return 'Word document exported.'
  }
  if (format === 'html') {
    downloadFile(`${name}.html`, buildHtml({ title, html, setup }), 'text/html')
    return 'Web page exported.'
  }
  downloadFile(`${name}.txt`, htmlToPlainText(html), 'text/plain')
  return 'Plain text exported.'
}
