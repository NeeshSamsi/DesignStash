import { ICON_STROKE } from '@renderer/design-system/icon'
import type { ComponentProps } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { Cancel01Icon, Shield01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { Button } from '@renderer/components/Button'
import { Switch } from '@renderer/components/Switch'
import { cn } from '@renderer/lib/utils'
import { CONSENT_PANEL_DEFAULTS, type ConsentPanelContractProps } from './ConsentPanel.types'
import { consentPanelVariants } from './ConsentPanel.variants'

export interface ConsentPanelProps
  extends
    ConsentPanelContractProps,
    Omit<ComponentProps<'div'>, keyof ConsentPanelContractProps | 'title'> {
  /** `card` is onboarding's choice; `accordion` is Settings › Privacy, headed by its switch. */
  mode?: 'card' | 'accordion'
  title?: string
  description?: string
  /** What we collect, each with a green tick. Figma's list until given. */
  collect?: readonly string[]
  /** What we never collect, each with a red cross. Figma's list until given. */
  neverCollect?: readonly string[]
  /**
   * Card: the two answers, equal in weight and neutral in wording. Giving the card an
   * `onEnabledChange` swaps them for the on-by-default switch (onboarding's opt-out).
   */
  onDecline?: () => void
  onAccept?: () => void
  declineLabel?: string
  acceptLabel?: string
  /** Accordion: the switch. Off collapses the lists. Card: the opt-out switch, when given. */
  enabled?: boolean
  onEnabledChange?: (enabled: boolean) => void
}

const COLLECT = [
  'App and macOS version',
  'Your Mac’s chip and memory',
  'Features used',
  'Crashes and errors'
] as const
const NEVER = [
  'Your files, file names or images',
  'Titles, tags, descriptions or what you search for',
  'Anything that identifies you'
] as const

function List({
  heading,
  items,
  icon,
  tone
}: {
  heading: string
  items: readonly string[]
  icon: typeof Tick02Icon
  tone: 'text-success' | 'text-error'
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <p className="type-label-xs-medium text-tertiary">{heading}</p>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2">
            <HugeiconsIcon
              icon={icon}
              strokeWidth={ICON_STROKE}
              aria-hidden
              className={cn('mt-0.5 size-4 shrink-0', tone)}
            />
            <span className="type-body-sm-regular text-muted-foreground">{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * ConsentPanel — Telemetry disclosure + choice for onboarding (A4): what we collect / never collect,
 * with Don’t share · Share usage data. Settings › Privacy shows the same lists in its usage-data accordion.
 * Figma: https://www.figma.com/design/fB8PHTrzz89lAQOhXbsHMK/DesignStash?node-id=223-4275
 * What we collect gets green ticks and What we never collect red crosses, in both modes.
 * In `accordion` mode the switch heads the container and the lists always show underneath, whatever the switch says.
 */
export function ConsentPanel({
  className,
  mode = 'card',
  title,
  description,
  collect = COLLECT,
  neverCollect = NEVER,
  onDecline,
  onAccept,
  declineLabel = 'Don’t share',
  acceptLabel = 'Share usage data',
  enabled = true,
  onEnabledChange,
  ...rest
}: ConsentPanelProps) {
  const props = { ...CONSENT_PANEL_DEFAULTS, ...rest }
  const accordion = mode === 'accordion'
  const heading = title ?? (accordion ? 'Share anonymous usage data' : 'Help improve DesignStash')
  const line =
    description ??
    (accordion
      ? 'On by default. Helps us squash bugs and decide what to fix next.'
      : onEnabledChange
        ? 'Anonymous usage data is on by default. Switch it off here, or any time in Settings.'
        : 'Just anonymous usage data. Change your mind any time.')

  const lists = (
    <div className="flex items-start gap-6">
      <List heading="What we collect" items={collect} icon={Tick02Icon} tone="text-success" />
      <List
        heading="What we never collect"
        items={neverCollect}
        icon={Cancel01Icon}
        tone="text-error"
      />
    </div>
  )

  if (accordion) {
    return (
      <div
        data-ds="ConsentPanel"
        data-mode="accordion"
        data-state={enabled ? 'on' : 'off'}
        className={cn(consentPanelVariants({ mode }), className)}
        {...props}
      >
        <div className="flex items-center gap-4 px-4 py-3.5">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="type-body-sm-medium text-foreground">{heading}</p>
            <p className="type-body-sm-regular text-muted-foreground">{line}</p>
          </div>
          <Switch
            showLabel={false}
            aria-label={heading}
            checked={enabled}
            onCheckedChange={(next) => onEnabledChange?.(next)}
          />
        </div>
        <div className="flex flex-col gap-3 border-t border-subtle px-4 pt-3.5 pb-4">
          {!enabled && (
            <p className="type-caption-xs-regular text-tertiary">
              Sharing is off, so none of this is sent. This is what would be.
            </p>
          )}
          {lists}
        </div>
      </div>
    )
  }

  return (
    <div
      data-ds="ConsentPanel"
      data-mode="card"
      className={cn(consentPanelVariants({ mode }), className)}
      {...props}
    >
      <div className="flex items-center gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-3">
          <HugeiconsIcon
            icon={Shield01Icon}
            strokeWidth={ICON_STROKE}
            className="size-5 text-foreground"
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="type-body-sm-medium text-foreground">{heading}</p>
          <p className="type-caption-xs-regular text-tertiary">{line}</p>
        </div>
      </div>
      {lists}
      {onEnabledChange ? (
        <div className="flex items-center gap-4 rounded-xl bg-surface-3 px-4 py-3">
          <p className="min-w-0 flex-1 type-body-sm-medium text-foreground">
            Share anonymous usage data
          </p>
          <Switch
            showLabel={false}
            aria-label="Share anonymous usage data"
            checked={enabled}
            onCheckedChange={(next) => onEnabledChange(next)}
          />
        </div>
      ) : (
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" label={declineLabel} onClick={onDecline} />
          <Button variant="secondary" label={acceptLabel} onClick={onAccept} />
        </div>
      )}
    </div>
  )
}
