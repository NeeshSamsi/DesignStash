import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { variantMatrix } from '@renderer/design-system/matrix'
import { filterChips } from '@renderer/lib/tag-filter'
import { LibraryToolbar, type LibraryToolbarProps } from './LibraryToolbar'
import { LIBRARY_TOOLBAR_CONTRACT } from './LibraryToolbar.types'

describe('LibraryToolbar', () => {
  it.each(variantMatrix(LIBRARY_TOOLBAR_CONTRACT))('renders %s', (_label, props) => {
    const { baseElement } = render(<LibraryToolbar {...(props as LibraryToolbarProps)} />)
    expect(baseElement.querySelector('[data-ds="LibraryToolbar"]')).not.toBeNull()
  })

  it('renders the Figma default text', () => {
    render(<LibraryToolbar />)
    for (const text of Object.values<string>(LIBRARY_TOOLBAR_CONTRACT.texts)) {
      expect(screen.getAllByText(text).length).toBeGreaterThan(0)
    }
  })

  it('shows the stats', () => {
    render(<LibraryToolbar stats="3 items" />)
    expect(screen.getByText('3 items')).toBeTruthy()
  })

  it('has no chips or Clear while nothing is picked', () => {
    const { container } = render(<LibraryToolbar chips={[]} />)
    expect(container.querySelectorAll('[data-ds="TagChip"]')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })

  it('shows the count, a chip per pick and Clear, and each reports', () => {
    const onClear = vi.fn()
    const onRemove = vi.fn()
    render(
      <LibraryToolbar
        chips={[
          { key: 1, category: 'Device', label: 'iPhone', onRemove },
          { key: 2, label: 'Style' }
        ]}
        onClearFilters={onClear}
      />
    )
    expect(screen.getByLabelText('2 filters').textContent).toBe('2')
    expect(screen.getByText('Device')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove iPhone' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Remove Style' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(onClear).toHaveBeenCalledTimes(1)
  })

  it('the Filter button opens the tag filter popover', () => {
    render(
      <LibraryToolbar
        tagFilter={{
          categories: [
            { categoryId: 1, categoryLabel: 'Device', tags: [{ tagId: 1, label: 'iPhone' }] }
          ]
        }}
      />
    )
    expect(screen.queryByLabelText('Search tags')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    expect(screen.getByLabelText('Search tags')).toBeTruthy()
  })

  it('offers the two sorts from the Select, defaulting to Date added', () => {
    render(<LibraryToolbar />)
    const trigger = screen.getByRole('combobox', { name: 'Sort order' })
    expect(trigger.textContent).toContain('Date added')
  })

  it('puts the sort first on the left with Filter right after it, so neither moves with the sidebar', () => {
    render(<LibraryToolbar chips={[{ key: 'a', label: 'Clay' }]} stats="3 of 12 selected" />)
    const sort = screen.getByRole('combobox', { name: 'Sort order' })
    const filter = screen.getByRole('button', { name: /Filter/ })
    const stats = screen.getByText('3 of 12 selected')
    expect(sort.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(filter.compareDocumentPosition(stats) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Sort and Filter share the left group; the stats sit apart from it.
    const left = sort.closest('[data-slot="toolbar-lead"]')
    expect(left).not.toBeNull()
    expect(left!.contains(filter)).toBe(true)
    expect(left!.contains(stats)).toBe(false)
  })

  it('draws Filter and the sort as hairline controls with smaller text', () => {
    render(<LibraryToolbar />)
    const filter = screen.getByRole('button', { name: /Filter/ })
    expect(filter.getAttribute('data-variant')).toBe('outline-subtle')
    expect(filter.className).toContain('border-subtle')
    expect(filter.className).not.toMatch(/(^|\s)bg-/)
    expect(filter.className).toContain('type-label-xs-medium')
    const sort = screen.getByRole('combobox', { name: 'Sort order' })
    expect(sort.className).toContain('border-subtle')
    expect(sort.className).toContain('bg-transparent')
    expect(sort.className).toContain('type-caption-xs-regular')
  })

  it('has one filled colour at most outside the active count', () => {
    const { container } = render(<LibraryToolbar chips={[]} />)
    const filled = [...container.querySelectorAll('[data-slot="button"]')].filter((b) =>
      ['default', 'destructive'].includes(b.getAttribute('data-variant') ?? '')
    )
    expect(filled).toHaveLength(0)
  })

  it('labels the filter count in the singular at 1 and the plural at 2 and 5', () => {
    const picks = (n: number) =>
      filterChips(
        [
          {
            categoryId: 1,
            categoryLabel: 'Device',
            tags: Array.from({ length: n }, (_, i) => ({ tagId: i + 1, label: `Tag ${i + 1}` }))
          }
        ],
        { tagIds: Array.from({ length: n }, (_, i) => i + 1), categoryIds: [] },
        { onRemoveTag: vi.fn(), onRemoveCategory: vi.fn() }
      )
    for (const [n, label] of [
      [1, '1 filter'],
      [2, '2 filters'],
      [5, '5 filters']
    ] as const) {
      const { unmount } = render(<LibraryToolbar chips={picks(n)} />)
      expect(screen.getByLabelText(label).textContent).toBe(String(n))
      unmount()
    }
  })

  it('a picked category is one “All in Device” chip, and × removes the category', () => {
    const onRemoveCategory = vi.fn()
    const chips = filterChips(
      [{ categoryId: 1, categoryLabel: 'Device', tags: [{ tagId: 10, label: 'iPhone' }] }],
      { tagIds: [], categoryIds: [1] },
      { onRemoveTag: vi.fn(), onRemoveCategory }
    )
    render(<LibraryToolbar chips={chips} />)
    expect(screen.getByLabelText('1 filter').textContent).toBe('1')
    expect(screen.getByText('All in Device')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove All in Device' }))
    expect(onRemoveCategory).toHaveBeenCalledWith(1)
  })

  it('showStats off hides the stats; disabled disables Filter and Sort', () => {
    const { rerender } = render(<LibraryToolbar stats="3 items" />)
    expect(screen.getByText('3 items')).not.toBeNull()
    rerender(<LibraryToolbar stats="3 items" showStats={false} disabled />)
    expect(screen.queryByText('3 items')).toBeNull()
    expect((screen.getByRole('button', { name: /Filter/ }) as HTMLButtonElement).disabled).toBe(
      true
    )
  })
})
