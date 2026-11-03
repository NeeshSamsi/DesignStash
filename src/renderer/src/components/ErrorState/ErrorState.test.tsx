import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useUiStore } from '@renderer/stores/uiStore'
import { variantMatrix } from '@renderer/design-system/matrix'
import { ErrorState, type ErrorStateProps } from './ErrorState'
import { ERROR_STATE_CONTRACT } from './ErrorState.types'

describe('ErrorState', () => {
  it.each(variantMatrix(ERROR_STATE_CONTRACT))('renders %s', (_label, props) => {
    const { baseElement } = render(<ErrorState {...(props as ErrorStateProps)} />)
    expect(baseElement.querySelector('[data-ds="ErrorState"]')).not.toBeNull()
  })

  it('renders the Figma default text, except the technical code', () => {
    render(<ErrorState />)
    const { code, ...texts } = ERROR_STATE_CONTRACT.texts
    for (const text of Object.values<string>(texts)) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    }
    expect(screen.queryByText(code)).toBeNull()
  })

  it('never renders the code, even with details on', () => {
    for (const variant of ['page', 'full-window'] as const) {
      const { container, unmount } = render(
        <ErrorState variant={variant} showDetails code="LIBRARY_LIST · SQLITE_BUSY" />
      )
      expect(container.textContent).not.toMatch(/SQLITE|LIBRARY_LIST/)
      unmount()
    }
  })

  it('keeps details off by default and offers Copy report when on', () => {
    const onCopyReport = vi.fn()
    const { rerender } = render(<ErrorState variant="page" />)
    expect(screen.queryByRole('button', { name: 'Copy report' })).toBeNull()
    rerender(<ErrorState variant="page" showDetails onCopyReport={onCopyReport} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy report' }))
    expect(onCopyReport).toHaveBeenCalledTimes(1)
  })

  it('retries from every variant', () => {
    for (const variant of ['inline', 'page', 'full-window'] as const) {
      const onRetry = vi.fn()
      const { unmount } = render(
        <ErrorState variant={variant} onRetry={onRetry} retryLabel="Try again" />
      )
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
      expect(onRetry).toHaveBeenCalledTimes(1)
      unmount()
    }
  })

  it('runs the actions light to heavy: the secondary first, the primary on the right', () => {
    const labels = {
      page: ['Check your stash', 'Retry'],
      'full-window': ['Quit', 'Reload']
    } as const
    for (const variant of ['page', 'full-window'] as const) {
      const { unmount } = render(<ErrorState variant={variant} />)
      const names = screen.getAllByRole('button').map((b) => b.textContent)
      expect(names).toEqual(labels[variant])
      unmount()
    }
  })

  it('leaves the primary alone on the right when there is no secondary', () => {
    render(<ErrorState variant="page" secondaryLabel={null} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Retry'])
  })

  it('heads page and full-window errors with an h1, so the screen has a heading', () => {
    for (const variant of ['page', 'full-window'] as const) {
      const { unmount } = render(<ErrorState variant={variant} title="Something broke" />)
      expect(screen.getByRole('heading', { level: 1, name: 'Something broke' })).not.toBeNull()
      unmount()
    }
  })
  it('inline renders a secondaryLabel before Retry and calls onSecondary', () => {
    const onSecondary = vi.fn()
    const onRetry = vi.fn()
    render(
      <ErrorState
        variant="inline"
        secondaryLabel="Close"
        onSecondary={onSecondary}
        retryLabel="Try again"
        onRetry={onRetry}
      />
    )
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Close', 'Try again'])
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onSecondary).toHaveBeenCalledTimes(1)
    expect(onRetry).not.toHaveBeenCalled()
  })

  it('inline shows only Retry when there is no secondaryLabel', () => {
    render(<ErrorState variant="inline" />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Retry'])
  })

  it('showSecondary off hides the secondary on every variant', () => {
    for (const variant of ['inline', 'page', 'full-window'] as const) {
      const { unmount } = render(
        <ErrorState variant={variant} secondaryLabel="Close" showSecondary={false} />
      )
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
      unmount()
    }
  })
})

describe('Report this', () => {
  const invoke = vi.fn(async () => ({ success: true, data: { dataUrl: null } }))
  beforeEach(() => {
    invoke.mockClear()
    window.api = { invoke } as unknown as typeof window.api
    useUiStore.setState({
      reportHost: true,
      reportOpen: false,
      view: 'to-sort',
      settingsOpen: false
    })
  })
  afterEach(() => useUiStore.setState({ reportHost: false, reportOpen: false }))

  it('page and inline errors both offer it with their own title', async () => {
    const { rerender } = render(<ErrorState variant="page" title="Couldn’t open this" />)
    fireEvent.click(screen.getByRole('button', { name: 'Report this' }))
    await waitFor(() => expect(useUiStore.getState().reportOpen).toBe(true))
    expect(useUiStore.getState().reportRequest).toMatchObject({
      from: 'error',
      kind: 'problem',
      context: { title: 'Couldn’t open this', screen: 'To sort' }
    })
    useUiStore.getState().closeReport()
    rerender(<ErrorState variant="inline" title="Couldn’t save" />)
    expect(screen.getAllByRole('button', { name: 'Report this' })).toHaveLength(1)
  })

  it('is not offered where the app cannot open the feedback dialog', () => {
    useUiStore.setState({ reportHost: false })
    render(<ErrorState variant="page" />)
    expect(screen.queryByRole('button', { name: 'Report this' })).toBeNull()
  })
})
