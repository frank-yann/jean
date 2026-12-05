import { getModifierSymbol, isClientMacOS } from '@/lib/platform'
import { isNativeApp } from '@/lib/environment'
import { edgeNeutral, edgePrimary, raised } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { Kbd } from '@/components/ui/kbd'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useIsMobile } from '@/hooks/use-mobile'
import { useT } from '@/i18n'

interface SendCancelButtonProps {
  isSending: boolean
  canSend: boolean
  /** When true, the secondary action steers into the running turn instead of queueing. */
  willSteer?: boolean
  /** When true, the primary modifier is held, so the action is modifier plus Enter. */
  actionWithModifier?: boolean
  /** When true, the running backend accepts a manual steer action. */
  canSteer?: boolean
  queuedMessageCount?: number
  onCancel: () => void
  onSteer?: () => void
  onQueue?: () => void
}

export function SendCancelButton({
  isSending,
  canSend,
  willSteer = false,
  actionWithModifier = false,
  canSteer = false,
  queuedMessageCount,
  onCancel,
  onSteer,
  onQueue,
}: SendCancelButtonProps) {
  const isMobile = useIsMobile()
  const t = useT()

  if (isSending) {
    const cancelButton = (
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onCancel}
            className={cn(
              'flex h-8 items-center justify-center gap-1.5 px-3 text-xs font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 [--btn-edge:color-mix(in_oklab,var(--destructive)_55%,black)]',
              raised
            )}
          >
            <span>
              {queuedMessageCount ? t('send.skipToNext') : t('send.cancel')}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent>
          {t(
            queuedMessageCount
              ? 'send.skipToNextTooltip'
              : 'send.cancelTooltip',
            {
              shortcut: isClientMacOS
                ? `${getModifierSymbol()}+Option+Backspace`
                : 'Ctrl+Alt+Backspace',
            }
          )}
        </TooltipContent>
      </Tooltip>
    )

    if (canSend) {
      // Without a held modifier (mobile, web), offer the opposite of the
      // main action as a separate button.
      const showAlternate = canSteer && (isMobile || !isNativeApp())
      const alternateLabel = willSteer ? t('send.queue') : t('send.steer')
      const actionLabel = willSteer ? t('send.steer') : t('send.queue')
      const actionShortcut = actionWithModifier
        ? isClientMacOS
          ? `${getModifierSymbol()}↵`
          : `${getModifierSymbol()}+Enter`
        : 'Enter'
      const actionTooltip = willSteer
        ? isMobile
          ? t('send.steerTooltip')
          : t('send.steerTooltipShortcut', { shortcut: actionShortcut })
        : isMobile
          ? t('send.queueTooltip')
          : t('send.queueTooltipShortcut', { shortcut: actionShortcut })

      return (
        <div className="flex items-center gap-1.5">
          {cancelButton}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="submit"
                aria-label={actionLabel}
                className={cn(
                  'flex h-8 items-center justify-center gap-1.5 px-2.5 text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90',
                  raised,
                  edgePrimary
                )}
              >
                <span>{actionLabel}</span>
                {!isMobile && (
                  <Kbd modHint={actionWithModifier}>{actionShortcut}</Kbd>
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>{actionTooltip}</TooltipContent>
          </Tooltip>
          {showAlternate && (
            <>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={alternateLabel}
                    onClick={willSteer ? onQueue : onSteer}
                    className={cn(
                      'flex h-8 items-center justify-center px-2.5 text-xs font-medium bg-muted text-foreground hover:bg-muted/80',
                      raised,
                      edgeNeutral
                    )}
                  >
                    {alternateLabel}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {willSteer ? t('send.queueTooltip') : t('send.steerTooltip')}
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </div>
      )
    }

    return cancelButton
  }

  // On desktop, holding ⌘/Ctrl turns the button into its Mod+Enter action:
  // send in the background and open a new session (see App.css).
  const backgroundArmable = canSend && !isMobile
  const backgroundShortcut = isClientMacOS
    ? `${getModifierSymbol()}↵`
    : `${getModifierSymbol()}+Enter`

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="submit"
          disabled={!canSend}
          className={cn(
            'flex h-8 items-center justify-center px-3 text-xs font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
            canSend
              ? cn(
                  raised,
                  edgePrimary,
                  'bg-primary text-primary-foreground hover:bg-primary/90'
                )
              : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground',
            backgroundArmable && 'send-background-armable'
          )}
        >
          <span className="send-label">{t('send.send')}</span>
          {backgroundArmable && (
            <span
              aria-hidden
              className="send-background-label items-center gap-1.5"
            >
              <span>{t('send.sendInBackground')}</span>
              <Kbd>{backgroundShortcut}</Kbd>
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent>
        {isMobile
          ? t('send.sendMessage')
          : t('send.sendMessageTooltip', { shortcut: backgroundShortcut })}
      </TooltipContent>
    </Tooltip>
  )
}
