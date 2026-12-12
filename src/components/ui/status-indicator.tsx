import type { ReactElement } from 'react'
import { cn } from '@/lib/utils'
import { AlertCircle, Check, Loader } from '@/components/icons/reicon'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'

function StatusTooltip({
  label,
  children,
}: {
  label?: string
  children: ReactElement
}) {
  if (!label) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export type IndicatorStatus =
  | 'idle'
  | 'running'
  | 'waiting'
  | 'plan_approval'
  | 'input_required'
  | 'permission'
  | 'review'
  | 'completed'
  | 'cancelled'
  | 'crashed'
  | 'scheduled'

export type IndicatorShape = 'circle' | 'square' | 'diamond' | 'ring'

interface StatusIndicatorProps {
  status: IndicatorStatus
  shape?: IndicatorShape
  /** Accessible name describing the status. Shown in the shared tooltip. */
  label?: string
  className?: string
}

function resolveShape(
  status: IndicatorStatus,
  shape?: IndicatorShape
): IndicatorShape {
  if (shape) return shape
  switch (status) {
    case 'plan_approval':
      return 'square'
    case 'input_required':
      return 'diamond'
    case 'permission':
      return 'square'
    case 'cancelled':
      return 'ring'
    case 'crashed':
      return 'square'
    case 'scheduled':
      return 'diamond'
    case 'waiting':
      return 'diamond'
    default:
      return 'circle'
  }
}

function shapeClasses(shape: IndicatorShape): string {
  switch (shape) {
    case 'square':
      return 'rounded-sm'
    case 'diamond':
      return 'rounded-sm rotate-45'
    case 'ring':
      return 'rounded-full border-2 border-current bg-transparent'
    case 'circle':
    default:
      return 'rounded-full'
  }
}

/** Accessibility props shared by labelled and decorative indicators. */
function a11yProps(label?: string) {
  return label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const }
}

/**
 * Activity indicator shown for running sessions/agents: a 3-bar waveform
 * ('dots' style) or a spinner ('icons' style).
 */
export function WorkingWaveform({
  label,
  className,
}: {
  label?: string
  className?: string
}) {
  const { preferences } = useClientPreferences()

  if (preferences.status_icon_style === 'icons') {
    return (
      <StatusTooltip label={label}>
        <span
          {...a11yProps(label)}
          data-status-icon="running"
          className={cn(
            'inline-flex shrink-0 items-center justify-center text-status-running forced-colors:text-[Highlight]',
            className
          )}
        >
          <Loader className="size-2.5 animate-spin" />
        </span>
      </StatusTooltip>
    )
  }

  return (
    <StatusTooltip label={label}>
      <span
        {...a11yProps(label)}
        className={cn(
          'working-waveform shrink-0 text-status-running forced-colors:text-[Highlight]',
          className
        )}
      >
        <span />
        <span />
        <span />
      </span>
    </StatusTooltip>
  )
}

function isWaitingStatus(status: IndicatorStatus): boolean {
  return (
    status === 'waiting' ||
    status === 'plan_approval' ||
    status === 'input_required' ||
    status === 'permission'
  )
}

/** Icon shown in the 'icons' style, or null to keep the dot. */
function statusIcon(status: IndicatorStatus): ReactElement | null {
  switch (status) {
    case 'review':
    case 'completed':
      return (
        <Check
          data-status-icon="done"
          className="size-2.5 text-status-done forced-colors:text-[Highlight]"
        />
      )
    case 'crashed':
      return (
        <AlertCircle
          data-status-icon="error"
          className="size-2.5 text-status-error forced-colors:text-[Mark]"
        />
      )
    default:
      return null
  }
}

export function StatusIndicator({
  status,
  shape,
  label,
  className,
}: StatusIndicatorProps) {
  const { preferences } = useClientPreferences()
  const iconStyle = preferences.status_icon_style === 'icons'
  // 'icons' style: waiting states become a plain pulsing dot.
  const resolvedShape =
    iconStyle && isWaitingStatus(status)
      ? 'circle'
      : resolveShape(status, shape)
  const shapeClass = shapeClasses(resolvedShape)

  // Running state: shared 3-bar waveform. It has a fixed size, so the
  // dot size classes from `className` do not apply here. Static dots sit in
  // a slot of the same size so layouts do not shift between states.
  if (status === 'running') {
    return <WorkingWaveform label={label} />
  }

  // 'icons' style: done/error states get a glyph in the same slot. Size
  // classes from `className` target dots, so they do not apply to icons.
  const icon = iconStyle ? statusIcon(status) : null
  if (icon) {
    return (
      <StatusTooltip label={label}>
        <span
          role="img"
          aria-label={label}
          className="inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center"
        >
          {icon}
        </span>
      </StatusTooltip>
    )
  }

  // Static states: filled/outline shapes with distinct colors + shapes
  const colorClass = isWaitingStatus(status)
    ? 'text-status-waiting animate-blink motion-reduce:animate-none forced-colors:text-[Highlight]'
    : status === 'review' || status === 'completed'
      ? 'text-status-done forced-colors:text-[Highlight]'
      : status === 'crashed'
        ? 'text-status-error forced-colors:text-[Mark]'
        : status === 'scheduled'
          ? 'text-info forced-colors:text-[Highlight]'
          : 'text-status-idle forced-colors:text-[GrayText]'

  // Ring shape already uses border + transparent fill; others fill with currentColor
  const fillClass = resolvedShape === 'ring' ? '' : 'bg-current'

  return (
    <StatusTooltip label={label}>
      <span
        role="img"
        aria-label={label}
        className="inline-flex h-2.5 w-2.5 shrink-0 items-center justify-center"
      >
        <span
          className={cn(
            'shrink-0 block',
            fillClass,
            shapeClass,
            colorClass,
            className
          )}
        />
      </span>
    </StatusTooltip>
  )
}
