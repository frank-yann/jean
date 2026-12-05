import { useT } from '@/i18n'
import { Loader2 } from '@/components/icons/reicon'
import { Button } from '@/components/ui/button'

/** Sign-in state and action shown in the header of a backend's CLI section. */
export function CliAuthActions({
  installed,
  checking,
  authenticated,
  onSignIn,
  onSignInAgain,
}: {
  installed: boolean
  checking: boolean
  authenticated: boolean
  onSignIn: () => void
  onSignInAgain?: () => void
}) {
  const t = useT()
  if (!installed) {
    return (
      <span className="text-sm text-muted-foreground">
        {t('cli.notInstalled')}
      </span>
    )
  }
  if (checking) {
    return (
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        {t('cli.checking')}
      </span>
    )
  }
  if (authenticated) {
    return (
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        {t('cli.signedIn')}
        {onSignInAgain && (
          <Button variant="outline" size="sm" onClick={onSignInAgain}>
            {t('cli.signInAgain')}
          </Button>
        )}
      </span>
    )
  }
  return (
    <Button variant="outline" size="sm" onClick={onSignIn}>
      {t('cli.signIn')}
    </Button>
  )
}

/** Explains a failed auth check under the CLI section, with a retry for timeouts. */
export function CliAuthProblem({
  timedOut,
  error,
  retrying,
  onRetry,
  manualCommand,
}: {
  timedOut: boolean
  error?: string | null
  retrying: boolean
  onRetry: () => void
  manualCommand: string
}) {
  const t = useT()
  if (timedOut) {
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {t('cli.authTimedOutBefore')} <code>{manualCommand}</code>{' '}
        {t('cli.authTimedOutAfter')}
        <Button
          size="sm"
          variant="outline"
          disabled={retrying}
          onClick={onRetry}
        >
          {retrying ? t('cli.retrying') : t('cli.retry')}
        </Button>
      </div>
    )
  }
  if (!error) return null
  return (
    <p className="text-xs text-muted-foreground">
      {t('cli.notAuthenticated')} · {error}
    </p>
  )
}
