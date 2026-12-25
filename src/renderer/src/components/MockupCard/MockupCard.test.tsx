import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { variantMatrix } from '@renderer/design-system/matrix'
import { MockupCard, type MockupCardProps } from './MockupCard'
import { MOCKUP_CARD_CONTRACT } from './MockupCard.types'

describe('MockupCard', () => {
  it.each(variantMatrix(MOCKUP_CARD_CONTRACT))('renders %s', (_label, props) => {
    const { baseElement } = render(<MockupCard {...(props as MockupCardProps)} />)
    expect(baseElement.querySelector('[data-ds="MockupCard"]')).not.toBeNull()
  })

  it('renders the Figma default text', () => {
    render(<MockupCard />)
    expect(screen.getByText(MOCKUP_CARD_CONTRACT.texts.title)).not.toBeNull()
    expect(screen.getByText(MOCKUP_CARD_CONTRACT.texts.tags)).not.toBeNull()
  })

  it('shows the drop hint only on a group target', () => {
    const { rerender } = render(<MockupCard />)
    expect(screen.queryByText(MOCKUP_CARD_CONTRACT.texts.dropHint)).toBeNull()
    rerender(<MockupCard state="group-target" />)
    expect(screen.getByText(MOCKUP_CARD_CONTRACT.texts.dropHint)).not.toBeNull()
  })

  it('shows a cover that fails to load as missing, and tries again when the cover changes', () => {
    // A cover deleted in Finder mid-session: the launch check has not seen it yet, the image fails.
    const { container, rerender } = render(<MockupCard coverSrc="stash-cover://one/cover.webp" />)
    const cover = () => container.querySelector('[data-ds="CoverImage"]')!
    expect(cover().getAttribute('data-state')).toBe('loaded')
    fireEvent.error(container.querySelector('img')!)
    expect(cover().getAttribute('data-state')).toBe('missing-file')
    expect(screen.getByText('Cover file missing')).not.toBeNull()

    // A new cover is a new try.
    rerender(<MockupCard coverSrc="stash-cover://one/cover-2.webp" />)
    expect(cover().getAttribute('data-state')).toBe('loaded')
  })

  it('keeps a failed cover missing while the card is selected', () => {
    const { container, rerender } = render(<MockupCard coverSrc="stash-cover://one/cover.webp" />)
    fireEvent.error(container.querySelector('img')!)
    rerender(<MockupCard coverSrc="stash-cover://one/cover.webp" state="selected" />)
    expect(container.querySelector('[data-ds="CoverImage"]')?.getAttribute('data-state')).toBe(
      'missing-file'
    )
  })

  describe('library', () => {
    it('offers Open in Photoshop and Edit details, never a bare Open or Zoom', () => {
      const onOpenInPhotoshop = vi.fn()
      const onEditDetails = vi.fn()
      render(<MockupCard onOpenInPhotoshop={onOpenInPhotoshop} onEditDetails={onEditDetails} />)
      fireEvent.click(screen.getByRole('button', { name: 'Open in Photoshop' }))
      fireEvent.click(screen.getByRole('button', { name: 'Edit details' }))
      expect(onOpenInPhotoshop).toHaveBeenCalledOnce()
      expect(onEditDetails).toHaveBeenCalledOnce()
      expect(screen.queryByRole('button', { name: /^Open$/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /zoom|preview/i })).toBeNull()
    })

    it('stacks Edit details (secondary) above Open in Photoshop (primary), both text only', () => {
      render(<MockupCard />)
      const edit = screen.getByRole('button', { name: 'Edit details' })
      const open = screen.getByRole('button', { name: 'Open in Photoshop' })
      expect(edit.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(edit.className).toContain('bg-surface-3')
      expect(open.className).toContain('bg-primary')
      expect(edit.querySelector('svg')).toBeNull()
      expect(open.querySelector('svg')).toBeNull()
    })

    it('shows both hover buttons at the same, smaller size', () => {
      render(<MockupCard />)
      const open = screen.getByRole('button', { name: 'Open in Photoshop' })
      const edit = screen.getByRole('button', { name: 'Edit details' })
      for (const button of [open, edit]) {
        expect(button.className).toContain('py-1 ')
        expect(button.className).not.toContain('py-1.5')
      }
    })

    it('is neutral by default: no +N badge and not starred', () => {
      render(<MockupCard />)
      expect(screen.queryByText(/^\+/)).toBeNull()
      expect(screen.getByRole('button', { name: /^Star / }).getAttribute('aria-pressed')).toBe(
        'false'
      )
    })

    it('shows the whole pile total for a pile and nothing for a single', () => {
      const { rerender } = render(<MockupCard pile={{ memberCount: 3 }} />)
      const badge = screen.getByLabelText('3 mockups in this pile')
      expect(badge.textContent).toBe('3')
      expect(badge.querySelector('svg')).not.toBeNull()
      rerender(<MockupCard pile={null} />)
      expect(screen.queryByLabelText(/in this pile/)).toBeNull()
    })

    it('stars and unstars from the star button', () => {
      const onToggleFavourite = vi.fn()
      const { rerender } = render(
        <MockupCard title="Mug" favourite={false} onToggleFavourite={onToggleFavourite} />
      )
      fireEvent.click(screen.getByRole('button', { name: 'Star Mug' }))
      expect(onToggleFavourite).toHaveBeenLastCalledWith(true)
      rerender(<MockupCard title="Mug" favourite onToggleFavourite={onToggleFavourite} />)
      fireEvent.click(screen.getByRole('button', { name: 'Remove star from Mug' }))
      expect(onToggleFavourite).toHaveBeenLastCalledWith(false)
    })

    it('collapses the more button at rest on a starred card, so the star takes the corner', () => {
      const { rerender } = render(<MockupCard title="Mug" favourite />)
      const more = screen.getByRole('button', { name: 'More actions for Mug' })
      expect(more.className).toContain('w-0')
      expect(more.className).toContain('group-hover/card:w-7')
      expect(more.className).toContain('group-has-focus-visible/card:w-7')
      rerender(<MockupCard title="Mug" favourite={false} />)
      const unstarred = screen.getByRole('button', { name: 'More actions for Mug' })
      expect(unstarred.className).not.toContain('w-0')
      expect(unstarred.className).toContain('size-7')
    })

    it('opens the card menu from the more button', () => {
      const onMore = vi.fn()
      render(<MockupCard title="Mug" onMore={onMore} />)
      fireEvent.click(screen.getByRole('button', { name: 'More actions for Mug' }))
      expect(onMore).toHaveBeenCalledOnce()
    })
  })

  describe('pending-review', () => {
    it('has one Look it over button and no Edit details', () => {
      const onLookItOver = vi.fn()
      render(<MockupCard variant="pending-review" onLookItOver={onLookItOver} />)
      fireEvent.click(screen.getByRole('button', { name: 'Look it over' }))
      expect(onLookItOver).toHaveBeenCalledOnce()
      expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull()
      expect(screen.queryByRole('button', { name: /Star|More actions/ })).toBeNull()
    })

    it('has no hover button when it has no Look it over action (To sort)', () => {
      render(<MockupCard variant="pending-review" />)
      expect(screen.queryByRole('button', { name: 'Look it over' })).toBeNull()
      expect(screen.queryAllByRole('button')).toHaveLength(0)
    })

    it('shows a status badge only when it has a status to show', () => {
      const { rerender } = render(<MockupCard variant="pending-review" />)
      expect(screen.queryByText('Sniffing…')).toBeNull()
      rerender(<MockupCard variant="pending-review" status="Sniffing…" />)
      expect(screen.getByText('Sniffing…')).not.toBeNull()
      rerender(<MockupCard variant="pending-review" status="Sniffing…" showStatus={false} />)
      expect(screen.queryByText('Sniffing…')).toBeNull()
    })
  })

  describe('trash', () => {
    it('has Restore and Delete for good, and no star or more button', () => {
      const onRestore = vi.fn()
      const onDeleteForever = vi.fn()
      render(<MockupCard variant="trash" onRestore={onRestore} onDeleteForever={onDeleteForever} />)
      fireEvent.click(screen.getByRole('button', { name: 'Restore' }))
      fireEvent.click(screen.getByRole('button', { name: 'Delete for good' }))
      expect(onRestore).toHaveBeenCalledOnce()
      expect(onDeleteForever).toHaveBeenCalledOnce()
      expect(screen.queryByRole('button', { name: /Star|More actions/ })).toBeNull()
    })

    it('stacks Delete for good (secondary) above Restore (primary), both text only', () => {
      render(<MockupCard variant="trash" />)
      const del = screen.getByRole('button', { name: 'Delete for good' })
      const restore = screen.getByRole('button', { name: 'Restore' })
      expect(del.compareDocumentPosition(restore) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(del.className).toContain('bg-surface-3')
      expect(restore.className).toContain('bg-primary')
      expect(del.querySelector('svg')).toBeNull()
      expect(restore.querySelector('svg')).toBeNull()
    })

    it('shows both hover buttons at the same, smaller size', () => {
      render(<MockupCard variant="trash" />)
      for (const name of ['Restore', 'Delete for good']) {
        const button = screen.getByRole('button', { name })
        expect(button.className).toContain('py-1 ')
        expect(button.className).not.toContain('py-1.5')
      }
    })

    it('says when it was trashed', () => {
      render(<MockupCard variant="trash" trashedAgo="2 days ago" />)
      expect(screen.getByText('Trashed 2 days ago')).not.toBeNull()
    })
  })

  describe('compact', () => {
    it('has one full-width, text-only Open in Photoshop and nothing else', () => {
      const onOpenInPhotoshop = vi.fn()
      render(<MockupCard variant="compact" onOpenInPhotoshop={onOpenInPhotoshop} />)
      const open = screen.getByRole('button', { name: 'Open in Photoshop' })
      fireEvent.click(open)
      expect(onOpenInPhotoshop).toHaveBeenCalledOnce()
      expect(open.textContent).toBe('Open in Photoshop')
      expect(open.querySelector('svg')).toBeNull()
      expect(open.className).toContain('w-full')
      expect(open.className).toContain('bg-primary')
      expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Edit details' })).toBeNull()
    })
  })

  it('keeps Preview off the library hover too', () => {
    render(<MockupCard />)
    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Edit details' })).not.toBeNull()
    expect(screen.getByRole('button', { name: /More actions/ })).not.toBeNull()
  })

  describe('pile look', () => {
    it('stacks two card edges under a card with variants', () => {
      const { container } = render(<MockupCard pile={{ memberCount: 4 }} />)
      expect(container.querySelectorAll('[data-pile-edge]')).toHaveLength(2)
      expect(container.querySelector('[data-ds="MockupCard"]')!.className).toContain('mb-3')
    })

    it('leaves a single flat', () => {
      const { container } = render(<MockupCard />)
      expect(container.querySelectorAll('[data-pile-edge]')).toHaveLength(0)
      expect(container.querySelector('[data-ds="MockupCard"]')!.className).not.toContain('mb-3')
    })

    it('uses the card spring, the 4:3 cover and the card radii', () => {
      const { container } = render(<MockupCard />)
      const html = container.innerHTML
      expect(html).toContain('ease-card-in')
      expect(html).toContain('ease-card-out')
      expect(html).toContain('aspect-card')
      expect(html).toContain('rounded-card-cover')
    })

    it('keeps a portrait cover inside the 4:3 well', () => {
      // jsdom has no layout; min-h-0 is what stops a tall image stretching an overflow-clip aspect box.
      const { container } = render(<MockupCard />)
      const well = container.querySelector('[data-ds="CoverImage"]')!.parentElement!
      expect(well.className).toContain('aspect-card')
      expect(well.className).toContain('min-h-0')
    })
  })

  describe('selection', () => {
    it('lets a click on the body reach the grid but keeps button clicks to themselves', () => {
      const onClick = vi.fn()
      const onOpenInPhotoshop = vi.fn()
      const { container } = render(
        <MockupCard mockupId="m1" onClick={onClick} onOpenInPhotoshop={onOpenInPhotoshop} />
      )
      fireEvent.click(container.querySelector('[data-mockup-id="m1"]')!)
      expect(onClick).toHaveBeenCalledTimes(1)
      fireEvent.click(screen.getByRole('button', { name: 'Open in Photoshop' }))
      fireEvent.click(screen.getByRole('button', { name: 'Edit details' }))
      fireEvent.click(screen.getByRole('button', { name: 'Star Clay iPhone 15 Pro' }))
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it('does not open Detail from a double-click or Enter on a button', () => {
      const onDoubleClick = vi.fn()
      const onKeyDown = vi.fn()
      render(<MockupCard onDoubleClick={onDoubleClick} onKeyDown={onKeyDown} />)
      const open = screen.getByRole('button', { name: 'Open in Photoshop' })
      fireEvent.doubleClick(open)
      fireEvent.keyDown(open, { key: 'Enter' })
      expect(onDoubleClick).not.toHaveBeenCalled()
      expect(onKeyDown).not.toHaveBeenCalled()
    })

    it('marks a selected card', () => {
      const { container } = render(<MockupCard state="selected" />)
      expect(container.querySelector('[data-ds="MockupCard"]')!.getAttribute('data-state')).toBe(
        'selected'
      )
    })
  })

  it('is a plain, unfocusable skeleton while loading', () => {
    const { container } = render(<MockupCard state="loading" />)
    const card = container.querySelector('[data-ds="MockupCard"]')!
    expect(card.getAttribute('aria-busy')).toBe('true')
    expect(card.getAttribute('tabindex')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(MOCKUP_CARD_CONTRACT.texts.title)).toBeNull()
  })

  describe('fluid width', () => {
    it.each(['library', 'pending-review', 'trash'] as const)(
      '%s fills its grid column',
      (variant) => {
        const { container } = render(<MockupCard variant={variant} />)
        const card = container.querySelector('[data-ds="MockupCard"]')!
        expect(card.className).toContain('w-full')
        expect(card.className).not.toContain('w-card')
      }
    )
  })

  describe('truncated title', () => {
    const cut = (scrollWidth: number, clientWidth: number) => {
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth)
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth)
    }
    afterEach(() => vi.restoreAllMocks())

    it('shows the full title in a tooltip on keyboard focus only when it is cut off', async () => {
      cut(300, 200)
      render(<MockupCard title="A very long mockup title" />)
      fireEvent.focus(screen.getByText('A very long mockup title'))
      expect(await screen.findByRole('tooltip')).not.toBeNull()
    })

    it('shows no tooltip when the title fits', async () => {
      cut(200, 200)
      render(<MockupCard title="Short" />)
      fireEvent.focus(screen.getByText('Short'))
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(screen.queryByRole('tooltip')).toBeNull()
    })
  })
})
