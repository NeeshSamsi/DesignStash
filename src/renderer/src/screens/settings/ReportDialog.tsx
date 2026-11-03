import { useEffect, useState } from 'react'
import { IPC_CHANNELS } from '@shared/ipc'
import type { FeedbackKind } from '@shared/ipc/app'
import { Button } from '../../components/Button'
import { CategoryPill } from '../../components/CategoryPill'
import { Checkbox } from '../../components/Checkbox'
import { Textarea } from '../../components/Textarea'
import { DialogFrame, DialogHeading } from '../../lib/dialog-shell'
import { toast } from '../../stores/toastStore'
import type { FeedbackRequest } from '../../stores/uiStore'

const MESSAGE_MAX = 4000

const KINDS: { kind: FeedbackKind; label: string; placeholder: string }[] = [
  { kind: 'problem', label: 'Problem', placeholder: 'What happened?' },
  { kind: 'idea', label: 'Idea', placeholder: 'What would you like DesignStash to do?' },
  { kind: 'other', label: 'Other', placeholder: 'What’s on your mind?' }
]

interface ReportDialogProps {
  open: boolean
  onClose: () => void
  /** What it opens with: the type, the error it came from and the window picture taken just before. */
  request: FeedbackRequest
}

/**
 * Send feedback: a type (Problem, Idea, Other), the message, an optional screenshot of the window
 * and the exact text that goes with it (shown in full, expandable). Send works with usage data
 * off: the person sees what goes before pressing it. If it cannot be sent, the report is kept for
 * the next launch or offered as Copy.
 */
export function ReportDialog({ open, onClose, request }: ReportDialogProps) {
  const [sending, setSending] = useState(false)
  const close = () => {
    if (!sending) onClose()
  }
  return (
    <DialogFrame
      open={open}
      dataDs="ReportDialog"
      className="w-160 max-w-full"
      onDismiss={close}
      showCloseButton
    >
      {/* The form mounts with the dialog, so every opening starts clean. */}
      <ReportForm sending={sending} setSending={setSending} onClose={onClose} request={request} />
    </DialogFrame>
  )
}

interface ReportFormProps {
  sending: boolean
  setSending: (sending: boolean) => void
  onClose: () => void
  request: FeedbackRequest
}

function ReportForm({ sending, setSending, onClose, request }: ReportFormProps) {
  const { context, screenshot } = request
  const [kind, setKind] = useState<FeedbackKind>(request.kind)
  const [withScreenshot, setWithScreenshot] = useState(false)
  const [message, setMessage] = useState('')
  const [details, setDetails] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const [unsent, setUnsent] = useState(false)

  useEffect(() => {
    void window.api
      .invoke(IPC_CHANNELS.REPORT_COPY, { action: 'preview', ...(context && { context }) })
      .then((res) => {
        setDetails(res.success ? (res.data.text ?? '') : '')
      })
  }, [context])

  const close = () => {
    if (!sending) onClose()
  }

  const send = async () => {
    setSending(true)
    const res = await window.api
      .invoke(IPC_CHANNELS.REPORT_COPY, {
        action: 'send',
        message,
        kind,
        from: request.from,
        ...(context && { context }),
        ...(withScreenshot && screenshot && { screenshot })
      })
      .catch(() => null)
    setSending(false)
    const outcome = res?.success ? res.data.outcome : 'unavailable'
    if (outcome === 'sent') {
      toast({
        variant: 'success',
        message: 'Thanks, your feedback was sent',
        description: 'It was anonymous, and only the text you saw went.'
      })
      onClose()
    } else if (outcome === 'queued') {
      toast({
        variant: 'success',
        message: 'Saved for later',
        description: 'You’re offline. It will send next time DesignStash opens.'
      })
      onClose()
    } else {
      setUnsent(true)
    }
  }

  const copy = async () => {
    const res = await window.api
      .invoke(IPC_CHANNELS.REPORT_COPY, {
        action: 'copy-full',
        message,
        ...(context && { context })
      })
      .catch(() => null)
    if (res?.success && res.data.copied) {
      toast({
        variant: 'success',
        message: 'Copied your feedback',
        description: 'Paste it into your message. No files are included.'
      })
      onClose()
    } else {
      toast({
        variant: 'error',
        message: 'Couldn’t copy the report',
        description: 'Try again in a moment.',
        report: false
      })
    }
  }

  return (
    <>
      <DialogHeading
        title="Send feedback"
        description="Only what you see below is sent, and it’s anonymous."
      />
      <div role="group" aria-label="Type of feedback" className="flex items-center gap-2">
        {KINDS.map((option) => (
          <CategoryPill
            key={option.kind}
            label={option.label}
            showCount={false}
            active={kind === option.kind}
            onClick={() => setKind(option.kind)}
          />
        ))}
      </div>
      {context && (
        <p className="type-caption-xs-regular text-muted-foreground">
          About this error: {context.title}
        </p>
      )}
      <Textarea
        aria-label="Your feedback"
        placeholder={KINDS.find((option) => option.kind === kind)?.placeholder ?? ''}
        rowRange="4-6"
        maxLength={MESSAGE_MAX}
        value={message}
        onChange={(event) => setMessage(event.target.value)}
      />
      {screenshot && (
        <div className="flex flex-col gap-2">
          <Checkbox
            label="Include a screenshot of the window"
            state={withScreenshot ? 'checked' : 'unchecked'}
            onCheckedChange={(checked) => setWithScreenshot(checked === true)}
          />
          <p className="type-caption-xs-regular text-tertiary">
            It may show your mockups’ covers. Nothing is attached unless you tick this.
          </p>
          <img
            src={screenshot}
            alt="Preview of the screenshot"
            data-testid="report-screenshot"
            className={
              withScreenshot ? 'h-24 w-fit rounded-lg' : 'h-24 w-fit rounded-lg opacity-50'
            }
          />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="type-body-sm-medium text-foreground">Also sent with it</p>
          <Button
            variant="secondary"
            size="sm"
            label={expanded ? 'Hide' : 'Show all'}
            onClick={() => setExpanded((v) => !v)}
          />
        </div>
        <p className="type-caption-xs-regular text-tertiary">
          Your app version, system, library counts and the last 200 log lines. No file names, titles
          or tags.
        </p>
        {expanded && (
          <pre
            data-testid="report-details"
            className="max-h-modal-body overflow-y-auto rounded-lg bg-surface-1 p-3 type-caption-xs-regular whitespace-pre-wrap text-muted-foreground"
          >
            {details ?? 'Loading…'}
          </pre>
        )}
      </div>
      {unsent && (
        <p role="status" className="type-body-sm-regular text-muted-foreground">
          Couldn’t send it. Copy the report and paste it into a message instead.
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        {unsent && <Button variant="secondary" label="Copy report" onClick={() => void copy()} />}
        <Button variant="secondary" label="Cancel" disabled={sending} onClick={close} />
        <Button
          variant="primary"
          label="Send"
          loading={sending}
          disabled={sending || details === null}
          onClick={() => void send()}
        />
      </div>
    </>
  )
}
