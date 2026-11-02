import { useId, type ComponentProps, type ReactNode } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import { AiMagicIcon } from '@hugeicons/core-free-icons'
import { ICON_STROKE } from '@renderer/design-system/icon'
import { Input } from '@renderer/components/Input'
import {
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
  Field as UiField
} from '@renderer/ui/field'
import { FIELD_DEFAULTS, type FieldContractProps } from './Field.types'

export interface FieldProps
  extends FieldContractProps, Omit<ComponentProps<'div'>, keyof FieldContractProps | 'children'> {
  /** The control (Figma's control slot). Defaults to an Input; give yours `id={htmlFor}`. */
  children?: ReactNode
  /** id of the control the label points at. */
  htmlFor?: string
  /**
   * For a control made of many (the tag editor): the label is a title with this id, which the
   * control names itself by (aria-labelledby), since a label element points at one control.
   */
  labelId?: string
  /** The control still holds words the AI wrote: a "Written by AI" mark follows the label. */
  aiWritten?: boolean
}

/**
 * Field — Label + control + description + error, so validation always has words.
 * Figma: https://www.figma.com/design/fB8PHTrzz89lAQOhXbsHMK/DesignStash?node-id=212-273
 * Styles live in ui/field.tsx. The error shows only while invalid.
 */
export function Field({ children, htmlFor, labelId, aiWritten = false, ...rest }: FieldProps) {
  const {
    orientation,
    invalid,
    disabled,
    required,
    showDescription,
    label,
    description,
    error,
    ...props
  } = { ...FIELD_DEFAULTS, ...rest }
  const fallbackId = useId()
  const controlId = htmlFor ?? fallbackId

  const labelText = (
    <>
      {label}
      {required && (
        <span aria-hidden className="text-error">
          *
        </span>
      )}
    </>
  )
  const labelOnly =
    labelId !== undefined ? (
      <FieldTitle id={labelId}>{labelText}</FieldTitle>
    ) : (
      <FieldLabel htmlFor={controlId}>{labelText}</FieldLabel>
    )
  // The mark sits beside the label, not inside it, so the control's name stays the label's text.
  const labelRow = aiWritten ? (
    <div data-slot="field-label-row" className="flex items-center gap-2">
      {labelOnly}
      <span
        data-slot="field-ai-written"
        className="flex items-center gap-1 type-caption-xs-regular text-muted-foreground"
      >
        <HugeiconsIcon
          icon={AiMagicIcon}
          strokeWidth={ICON_STROKE}
          className="size-3 shrink-0"
          aria-hidden
        />
        Written by AI
      </span>
    </div>
  ) : (
    labelOnly
  )
  const control = children ?? (
    <Input id={controlId} disabled={disabled} aria-invalid={invalid || undefined} />
  )
  const descriptionText = showDescription && <FieldDescription>{description}</FieldDescription>
  const errorText = invalid && <FieldError>{error}</FieldError>

  return (
    <UiField
      data-ds="Field"
      orientation={orientation}
      data-invalid={invalid || undefined}
      data-disabled={disabled || undefined}
      {...props}
    >
      {orientation === 'horizontal' ? (
        <>
          <FieldContent>
            {labelRow}
            {descriptionText}
          </FieldContent>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {control}
            {errorText}
          </div>
        </>
      ) : (
        <>
          {labelRow}
          {control}
          {descriptionText}
          {errorText}
        </>
      )}
    </UiField>
  )
}
