import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useUiStore } from '@renderer/stores/uiStore'
import { variantMatrix } from '@renderer/design-system/matrix'
import { Banner, type BannerProps } from './Banner'
import { BANNER_CONTRACT } from './Banner.types'

describe('Banner', () => {
  it.each(variantMatrix(BANNER_CONTRACT))('renders %s', (_label, props) => {
    const { baseElement } = render(<Banner {...(props as BannerProps)} />)
    expect(baseElement.querySelector('[data-ds="Banner"]')).not.toBeNull()
  })

  it('renders the Figma default text', () => {
    render(<Banner />)
    for (const text of Object.values<string>(BANNER_CONTRACT.texts)) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    }
  })

  it('shows the action only with a label, and fires it', () => {
    const onAction = vi.fn()
    const { rerender } = render(<Banner action />)
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    rerender(<Banner action actionLabel="Retry" onAction={onAction} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onAction).toHaveBeenCalledTimes(1)
  })

  it('dismisses', () => {
    const onDismiss = vi.fn()
    render(<Banner dismissible onDismiss={onDismiss} />)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('announces errors and keeps the rest polite', () => {
    const { rerender } = render(<Banner tone="error" />)
    expect(screen.getByRole('alert')).toBeTruthy()
    rerender(<Banner tone="info" />)
    expect(screen.getByRole('status')).toBeTruthy()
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

  it('error banners offer it, and it opens the dialog with Problem picked and the error and screen filled in', async () => {
    const { rerender } = render(<Banner tone="error" title="Couldn’t load" message="Try again." />)
    fireEvent.click(screen.getByRole('button', { name: 'Report this' }))
    await waitFor(() => expect(useUiStore.getState().reportOpen).toBe(true))
    expect(useUiStore.getState().reportRequest).toMatchObject({
      from: 'error',
      kind: 'problem',
      context: { title: 'Couldn’t load', screen: 'To sort' }
    })
    rerender(<Banner tone="info" title="Heads up" message="Fine." />)
    expect(screen.queryByRole('button', { name: 'Report this' })).toBeNull()
  })

  it('is left out of a banner the person can fix themselves', () => {
    render(<Banner tone="error" title="Wrong file" message="Try another." showReport={false} />)
    expect(screen.queryByRole('button', { name: 'Report this' })).toBeNull()
  })

  it('is not offered where the app cannot open the feedback dialog', () => {
    useUiStore.setState({ reportHost: false })
    render(<Banner tone="error" title="Couldn’t load" message="Try again." />)
    expect(screen.queryByRole('button', { name: 'Report this' })).toBeNull()
  })
})
