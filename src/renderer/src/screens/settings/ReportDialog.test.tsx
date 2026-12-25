import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { IPC_CHANNELS } from '@shared/ipc'
import { ReportDialog } from './ReportDialog'
import type { FeedbackRequest } from '../../stores/uiStore'

const toasts = vi.hoisted(() => ({ toast: vi.fn(), undoToast: vi.fn() }))
vi.mock('../../stores/toastStore', () => toasts)

const SHOT = 'data:image/jpeg;base64,/9j/4AAQ'
const ok = (data: unknown) => ({ success: true, data })
let invoke: ReturnType<typeof vi.fn>

beforeEach(() => {
  toasts.toast.mockClear()
  invoke = vi.fn(async (_channel: string, payload?: { action?: string; context?: unknown }) => {
    if (payload?.action === 'preview') {
      return ok({
        copied: false,
        text: payload.context ? 'Version: 1\nOpened from an error: Import failed' : 'Version: 1'
      })
    }
    return ok({ copied: false, outcome: 'sent' })
  })
  window.api = { invoke, subscribe: () => () => {} } as unknown as typeof window.api
})

const request = (over: Partial<FeedbackRequest> = {}): FeedbackRequest => ({
  from: 'menu',
  kind: 'problem',
  screenshot: SHOT,
  ...over
})
const show = (req: FeedbackRequest = request()) =>
  render(<ReportDialog open onClose={vi.fn()} request={req} />)
const sends = () => invoke.mock.calls.filter(([, p]) => p?.action === 'send').map(([, p]) => p)
const send = async () => {
  await waitFor(() =>
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(false)
  )
  fireEvent.click(screen.getByRole('button', { name: 'Send' }))
  await waitFor(() => expect(sends()).toHaveLength(1))
}

describe('ReportDialog · Send feedback', () => {
  it('is the Send feedback dialog, with Problem picked', async () => {
    show()
    expect(await screen.findByRole('dialog', { name: 'Send feedback' })).not.toBeNull()
    const pressed = (name: string) =>
      screen.getByRole('button', { name }).getAttribute('aria-pressed')
    expect(pressed('Problem')).toBe('true')
    expect(pressed('Idea')).toBe('false')
    expect(pressed('Other')).toBe('false')
  })

  it('sends the chosen kind and where it came from', async () => {
    show(request({ from: 'settings' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Idea' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Your feedback' }), {
      target: { value: 'Let me rename piles' }
    })
    await send()
    expect(sends()[0]).toEqual({
      action: 'send',
      message: 'Let me rename piles',
      kind: 'idea',
      from: 'settings'
    })
    expect(toasts.toast.mock.calls[0]![0].message).toBe('Thanks, your feedback was sent')
  })

  it('leaves the screenshot out unless the box is ticked', async () => {
    show()
    const box = await screen.findByRole('checkbox', { name: /Include a screenshot of the window/ })
    expect(box.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByTestId('report-screenshot').getAttribute('src')).toBe(SHOT)
    expect(screen.getByText(/may show your mockups’ covers/)).not.toBeNull()
    await send()
    expect(sends()[0]).not.toHaveProperty('screenshot')
  })

  it('sends the screenshot when the box is ticked', async () => {
    show()
    fireEvent.click(await screen.findByRole('checkbox', { name: /Include a screenshot/ }))
    await send()
    expect(sends()[0]).toMatchObject({ screenshot: SHOT })
  })

  it('offers no screenshot when the window could not be captured', async () => {
    show(request({ screenshot: null }))
    await screen.findByRole('dialog', { name: 'Send feedback' })
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('opened from an error: shows the error, adds it to the details before Send and sends from error', async () => {
    show(
      request({
        from: 'error',
        context: { title: 'Import failed', screen: 'To sort' }
      })
    )
    expect(await screen.findByText(/About this error: Import failed/)).not.toBeNull()
    expect(invoke).toHaveBeenCalledWith(IPC_CHANNELS.REPORT_COPY, {
      action: 'preview',
      context: { title: 'Import failed', screen: 'To sort' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
    expect((await screen.findByTestId('report-details')).textContent).toContain(
      'Opened from an error: Import failed'
    )
    await send()
    expect(sends()[0]).toMatchObject({
      kind: 'problem',
      from: 'error',
      context: { title: 'Import failed', screen: 'To sort' }
    })
  })

  it('offers Copy report when it could not be sent, without the screenshot', async () => {
    invoke.mockImplementation(async (_c: string, p?: { action?: string }) =>
      p?.action === 'preview'
        ? ok({ copied: false, text: 'Version: 1' })
        : p?.action === 'send'
          ? ok({ copied: false, outcome: 'unavailable' })
          : ok({ copied: true })
    )
    show()
    fireEvent.click(await screen.findByRole('checkbox', { name: /Include a screenshot/ }))
    await send()
    fireEvent.click(await screen.findByRole('button', { name: 'Copy report' }))
    await waitFor(() =>
      expect(invoke).toHaveBeenCalledWith(IPC_CHANNELS.REPORT_COPY, {
        action: 'copy-full',
        message: ''
      })
    )
  })
})
