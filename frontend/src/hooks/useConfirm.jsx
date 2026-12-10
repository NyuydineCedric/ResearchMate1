import { useCallback, useRef, useState } from 'react'
import ConfirmDialog from '../components/ui/ConfirmDialog/ConfirmDialog'

/**
 * Promise-based replacement for window.confirm with a proper dialog.
 *
 *   const [confirm, confirmDialog] = useConfirm()
 *   if (await confirm({ title: 'Delete project?', message: '…', confirmLabel: 'Delete', danger: true })) …
 *   return <>…{confirmDialog}</>
 */
export function useConfirm() {
  const [options, setOptions] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback(
    (config) =>
      new Promise((resolve) => {
        resolver.current = resolve
        setOptions(config)
      }),
    [],
  )

  const settle = (answer) => {
    resolver.current?.(answer)
    resolver.current = null
    setOptions(null)
  }

  const dialog = (
    <ConfirmDialog
      open={Boolean(options)}
      {...(options ?? {})}
      onConfirm={() => settle(true)}
      onCancel={() => settle(false)}
    />
  )
  return [confirm, dialog]
}
