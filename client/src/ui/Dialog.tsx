import { useEffect, useRef, type ReactNode } from 'react'
import styles from './Dialog.module.css'

/** The browser's own modal: it traps focus and closes on Escape by itself. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <div className={styles.body}>
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
