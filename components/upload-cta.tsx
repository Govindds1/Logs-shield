'use client'

import { FilePickerTrigger } from '@/components/file-picker-trigger'
import { cn } from '@/lib/utils'

const DEFAULT_FILE_INPUT_ID = 'log-upload'

type UploadCTAProps = {
  fileInputId?: string
  onBeforePick?: () => void
}

export function UploadCTA({ fileInputId = DEFAULT_FILE_INPUT_ID, onBeforePick }: UploadCTAProps) {
  return (
    <div className="bg-primary rounded-xl p-8 mb-12">
      <div className="max-w-2xl">
        <h2 className="text-3xl font-bold text-primary-foreground mb-2">
          Ready to Analyze Your Logs?
        </h2>
        <p className="text-primary-foreground/80 mb-6">
          Upload your server data now to get instant threat detection and comprehensive security insights.
        </p>

        <div className="flex gap-3">
          <FilePickerTrigger
            fileInputId={fileInputId}
            onBeforePick={onBeforePick}
            className={cn(
              'flex-1 px-4 py-3 rounded-lg bg-primary-foreground/20 text-primary-foreground border border-primary-foreground/30 hover:bg-primary-foreground/30 transition-colors text-left font-medium cursor-pointer select-none'
            )}
          >
            Choose .log, .json, or .csv…
          </FilePickerTrigger>
          <FilePickerTrigger
            fileInputId={fileInputId}
            onBeforePick={onBeforePick}
            className="bg-primary-foreground hover:bg-primary-foreground/90 text-primary px-8 py-3 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer select-none inline-flex items-center justify-center"
          >
            Upload &amp; Analyze
          </FilePickerTrigger>
        </div>

        <p className="text-primary-foreground/60 text-xs mt-3">
          Supported formats: .log, .txt, .json, .csv • Max file size: 100MB
        </p>
      </div>
    </div>
  )
}
