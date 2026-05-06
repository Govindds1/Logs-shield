'use client'

import type { ReactNode } from 'react'

export type FilePickerTriggerProps = {
  fileInputId: string
  onBeforePick?: () => void
  className?: string
  children: ReactNode
}

/**
 * Opens a hidden `<input type="file" id={fileInputId}>` via a real button.
 * Prefer this over `<label htmlFor>` here: label activation can cause odd
 * focus/scroll behavior (sometimes mistaken for a full page reload).
 */
export function FilePickerTrigger({ fileInputId, onBeforePick, className, children }: FilePickerTriggerProps) {
  return (
    <button
      type="button"
      className={className}
      onMouseDown={() => {
        onBeforePick?.()
      }}
      onClick={(e) => {
        e.preventDefault()
        const el = document.getElementById(fileInputId)
        if (el instanceof HTMLInputElement && el.type === 'file') {
          el.click()
        }
      }}
    >
      {children}
    </button>
  )
}
