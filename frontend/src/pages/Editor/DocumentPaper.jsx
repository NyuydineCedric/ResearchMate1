import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { countWords, htmlToPlainText, sanitizeHtml } from '../../utils/richText'
import { textToHtml } from './useEditorCommands'
import './DocumentPaper.css'

const PAGE_CLASS = 'paper-sheet'

function createPage() {
  const page = document.createElement('div')
  page.className = PAGE_CLASS
  return page
}

function pageContentHtml(root) {
  return Array.from(root.children)
    .map((page) => page.classList.contains(PAGE_CLASS) ? page.innerHTML : page.outerHTML)
    .join('')
}

export default function DocumentPaper({ ref, editableRef, geometry, zoom, spellcheck, readOnly = false, onInput, onMetrics }) {
  const localRef = useRef(null)
  const el = editableRef ?? localRef
  const [pages, setPages] = useState(1)
  const [empty, setEmpty] = useState(true)
  const stageRef = useRef(null)
  const [stageWidth, setStageWidth] = useState(0)
  const metricsTimer = useRef(null)
  const pageCountRef = useRef(1)

  const updatePageCount = (count) => {
    pageCountRef.current = count
    setPages((current) => current === count ? current : count)
  }

  const paginate = () => {
    const root = el.current
    if (!root) return

    let pageNodes = Array.from(root.children).filter((child) => child.classList.contains(PAGE_CLASS))
    const directContent = Array.from(root.childNodes).filter(
      (child) => !(child instanceof Element && child.classList.contains(PAGE_CLASS)),
    )
    if (directContent.length) {
      if (!pageNodes.length) {
        const page = createPage()
        root.append(page)
        pageNodes = [page]
      }
      directContent.forEach((child) => pageNodes[0].append(child))
    }
    if (!pageNodes.length) {
      const page = createPage()
      page.innerHTML = '<p><br></p>'
      root.append(page)
      pageNodes = [page]
    }

    const overflow = (page) => {
      const last = page.lastChild
      if (!last) return false
      const range = document.createRange()
      range.selectNodeContents(last)
      const bottom = range.getBoundingClientRect().bottom
      const pageBottom = page.getBoundingClientRect().top + (geometry.height - geometry.margin) * effectiveZoom
      return bottom > pageBottom + 1
    }

    for (let index = 0; index < pageNodes.length; index += 1) {
      const page = pageNodes[index]
      while (page.childNodes.length > 1 && overflow(page)) {
        let next = pageNodes[index + 1]
        if (!next) {
          next = createPage()
          page.after(next)
          pageNodes.splice(index + 1, 0, next)
        }
        next.insertBefore(page.lastChild, next.firstChild)
      }
    }

    for (let index = 0; index < pageNodes.length - 1; index += 1) {
      const page = pageNodes[index]
      const next = pageNodes[index + 1]
      while (next.firstChild) {
        const first = next.firstChild
        page.append(first)
        if (overflow(page)) {
          next.insertBefore(first, next.firstChild)
          break
        }
      }
    }

    while (pageNodes.length > 1 && !pageNodes[pageNodes.length - 1].hasChildNodes()) {
      pageNodes.pop().remove()
    }
    updatePageCount(pageNodes.length)
  }

  const measure = () => {
    const node = el.current
    if (!node) return
    const html = pageContentHtml(node)
    const text = htmlToPlainText(html)
    setEmpty(!text && !node.querySelector('img, hr, li'))
    onMetrics?.({ words: countWords(text), chars: text.replace(/\s/g, '').length, pages: pageCountRef.current })
  }

  useImperativeHandle(ref, () => ({
    setHtml(html) {
      const root = el.current
      root.innerHTML = ''
      const page = createPage()
      page.innerHTML = sanitizeHtml(html || '<p><br></p>')
      root.append(page)
      paginate()
      measure()
    },
    appendHtml(html) {
      const root = el.current
      const pages = Array.from(root.children).filter((child) => child.classList.contains(PAGE_CLASS))
      const page = pages[pages.length - 1]
      const target = page ?? createPage()
      if (!page) root.append(target)
      const fragment = document.createElement('div')
      fragment.innerHTML = sanitizeHtml(html)
      while (fragment.firstChild) target.append(fragment.firstChild)
      paginate()
      measure()
      onInput?.()
      return pageCountRef.current
    },
    getHtml: () => pageContentHtml(el.current),
    getText: () => htmlToPlainText(pageContentHtml(el.current)),
    getPageCount: () => pageCountRef.current,
    focus: () => el.current.focus(),
  }))

  useEffect(() => {
    document.execCommand('defaultParagraphSeparator', false, 'p')
    if (!el.current.children.length) {
      const page = createPage()
      page.innerHTML = '<p><br></p>'
      el.current.append(page)
    }
    paginate()
    measure()
    return () => window.clearTimeout(metricsTimer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    paginate()
    measure()
  }, [geometry.height, geometry.margin, geometry.width]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onMetrics?.({ pages }) }, [pages]) // eslint-disable-line react-hooks/exhaustive-deps

  // On narrow screens shrink the page to fit instead of forcing sideways scrolling.
  useEffect(() => {
    const stage = stageRef.current
    const observer = new ResizeObserver(() => setStageWidth(stage.clientWidth))
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])
  const fit = stageWidth ? (stageWidth - 32) / geometry.width : 1
  const effectiveZoom = Math.min(zoom, fit)

  useEffect(() => {
    const root = el.current
    if (!root) return undefined
    const handleImageLoad = (event) => {
      if (event.target instanceof HTMLImageElement) {
        paginate()
        measure()
      }
    }
    root.addEventListener('load', handleImageLoad, true)
    return () => root.removeEventListener('load', handleImageLoad, true)
  }, [el, geometry.height, geometry.margin, geometry.width, effectiveZoom]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleInput = () => {
    onInput?.()
    window.clearTimeout(metricsTimer.current)
    metricsTimer.current = window.setTimeout(() => {
      paginate()
      measure()
    }, 180)
  }

  /** Pasted content is reduced to the same safe subset the editor can save. */
  const handlePaste = (event) => {
    event.preventDefault()
    const html = event.clipboardData.getData('text/html')
    const text = event.clipboardData.getData('text/plain')
    const clean = html ? sanitizeHtml(html) : textToHtml(text)
    if (clean) document.execCommand('insertHTML', false, clean)
    handleInput()
  }

  const style = {
    '--page-w': `${geometry.width}px`,
    '--page-h': `${geometry.height}px`,
    '--page-margin': `${geometry.margin}px`,
  }

  return (
    <div className="paper-stage" ref={stageRef}>
      <div className="paper-zoom" style={{ zoom: effectiveZoom }}>
        <div className="paper" style={style}>
          <div
            ref={el}
            className="paper-editable"
            contentEditable={!readOnly}
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-readonly={readOnly}
            aria-label="Document content"
            spellCheck={spellcheck}
            data-empty={empty}
            onInput={handleInput}
            onPaste={handlePaste}
          />
        </div>
      </div>
    </div>
  )
}
