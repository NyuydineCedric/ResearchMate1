import { useCallback, useEffect, useRef, useState } from 'react'
import { escapeHtml } from '../../utils/richText'

const INITIAL_FORMAT = { bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, align: 'left', block: 'p' }
const PT_TO_PX = 4 / 3

/** Plain text -> paragraphs of escaped HTML (for inserting AI text and bibliographies). */
export const textToHtml = (text) =>
  text.replace(/\r\n?/g, '\n').split(/\n{2,}/).filter(Boolean).map((block) => `<p>${escapeHtml(block.trim()).replace(/\n/g, '<br>')}</p>`).join('')

/**
 * Wraps document.execCommand for a contenteditable element.
 *
 * Toolbar controls (selects, colour inputs, dialogs) steal focus, so the last selection that was
 * inside the editor is remembered and restored before every command. It also reports the
 * formatting at the caret so toolbar buttons can show their active state.
 */
export function useEditorCommands(editorRef, { onChange }) {
  const savedRange = useRef(null)
  const [format, setFormat] = useState(INITIAL_FORMAT)
  const [caretPage, setCaretPage] = useState(1)
  const pageHeightRef = useRef(1123)

  const inEditor = useCallback((node) => Boolean(node && editorRef.current?.contains(node)), [editorRef])

  const readFormat = useCallback(() => {
    const q = (command) => { try { return document.queryCommandState(command) } catch { return false } }
    const align = q('justifyCenter') ? 'center' : q('justifyRight') ? 'right' : q('justifyFull') ? 'justify' : 'left'
    let block = 'p'
    try {
      const value = String(document.queryCommandValue('formatBlock')).toLowerCase().replace(/[<>]/g, '')
      if (['h1', 'h2', 'h3', 'blockquote'].includes(value)) block = value
    } catch { /* unsupported in this browser state */ }
    const next = { bold: q('bold'), italic: q('italic'), underline: q('underline'), strike: q('strikeThrough'), ul: q('insertUnorderedList'), ol: q('insertOrderedList'), align, block }
    setFormat((previous) => (Object.keys(next).every((k) => previous[k] === next[k]) ? previous : next))
  }, [])

  useEffect(() => {
    const onSelectionChange = () => {
      const selection = window.getSelection()
      if (!selection?.rangeCount || !inEditor(selection.anchorNode)) return
      savedRange.current = selection.getRangeAt(0).cloneRange()
      readFormat()
      const editor = editorRef.current
      const rect = savedRange.current.getBoundingClientRect()
      const top = editor.getBoundingClientRect().top
      if (rect.height || rect.top) {
        const anchor = selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement
        const page = anchor?.closest('.paper-sheet')
        let pageIndex = page ? Array.from(editor.children).indexOf(page) : -1
        if (pageIndex < 0 && selection.anchorNode === editor) {
          pageIndex = Math.max(0, Math.min(selection.anchorOffset - 1, editor.children.length - 1))
        }
        if (pageIndex >= 0) setCaretPage(pageIndex + 1)
        else {
          const zoom = parseFloat(getComputedStyle(editor.parentElement).zoom) || 1
          setCaretPage(Math.max(1, Math.floor((rect.top - top) / zoom / pageHeightRef.current) + 1))
        }
      }
    }
    document.addEventListener('selectionchange', onSelectionChange)
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [editorRef, inEditor, readFormat])

  const restore = useCallback(() => {
    const editor = editorRef.current
    if (!editor) return
    editor.focus({ preventScroll: true })
    const range = savedRange.current
    if (range && editor.contains(range.commonAncestorContainer)) {
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }, [editorRef])

  const exec = useCallback((command, value = null, { css = false } = {}) => {
    restore()
    document.execCommand('styleWithCSS', false, css)
    document.execCommand(command, false, value)
    readFormat()
    onChange()
  }, [restore, readFormat, onChange])

  const setBlock = useCallback((tag) => exec('formatBlock', tag === 'p' ? '<p>' : `<${tag}>`), [exec])

  /** Font size in points. Uses the legacy size=7 marker, then swaps it for an exact px style. */
  const setFontSize = useCallback((points) => {
    restore()
    document.execCommand('styleWithCSS', false, false)
    document.execCommand('fontSize', false, '7')
    const px = `${Math.round(points * PT_TO_PX)}px`
    editorRef.current?.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement('span')
      span.style.fontSize = px
      while (font.firstChild) span.append(font.firstChild)
      font.replaceWith(span)
    })
    onChange()
  }, [restore, editorRef, onChange])

  const insertHtml = useCallback((html) => exec('insertHTML', html), [exec])
  const insertText = useCallback((text) => exec('insertText', text), [exec])

  const insertLink = useCallback((rawUrl) => {
    const trimmed = rawUrl.trim()
    if (!trimmed) return false
    const url = /^(https?:|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`
    try { new URL(url) } catch { return false }
    const hasSelection = savedRange.current && !savedRange.current.collapsed
    if (hasSelection) exec('createLink', url)
    else insertHtml(`<a href="${escapeHtml(url)}">${escapeHtml(trimmed)}</a>&nbsp;`)
    return true
  }, [exec, insertHtml])

  const selectedText = useCallback(() => savedRange.current?.toString() ?? '', [])
  const selectedHtml = useCallback(() => {
    const range = savedRange.current
    if (!range) return ''
    const container = document.createElement('div')
    container.append(range.cloneContents())
    return container.innerHTML
  }, [])
  /** Moves the remembered caret to the end of the selection so the next insert goes after it. */
  const collapseToEnd = useCallback(() => { savedRange.current?.collapse(false) }, [])
  const setPageHeight = useCallback((height) => { pageHeightRef.current = height }, [])

  return { format, caretPage, exec, setBlock, setFontSize, insertHtml, insertText, insertLink, restore, selectedText, selectedHtml, collapseToEnd, setPageHeight }
}
