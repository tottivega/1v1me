import type { ButtonHTMLAttributes } from 'react'
import { sfx } from '../lib/sound'
import styles from './Button.module.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: 'primary' | 'plain' | 'win'
  size?: 'normal' | 'big' | 'small'
}

/** A chunky key that presses down onto its own shadow. */
export function Button({
  look = 'plain',
  size = 'normal',
  className = '',
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`${styles.button} ${styles[look]} ${styles[size]} ${className}`}
      onClick={(event) => {
        sfx.tap()
        onClick?.(event)
      }}
    />
  )
}

/** A round button that holds one icon. Always needs a label. */
export function IconButton({
  label,
  className = '',
  onClick,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      title={label}
      className={`${styles.icon} ${className}`}
      onClick={(event) => {
        sfx.tap()
        onClick?.(event)
      }}
    />
  )
}
