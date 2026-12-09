import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { useLocaleTag, useT } from '@/i18n'
import { invokeForOptionalServer } from '@/lib/transport'
import { useOptionalSettingsTargetServerId } from '@/lib/settings-target'
import { formatPlanName, toEpochMs } from '@/lib/usage-format'
import { useClaudeUsage } from '@/services/claude-cli'
import { useCodexUsage } from '@/services/codex-cli'
import { useGrokUsage } from '@/services/grok-cli'

interface UsageWindow {
  usedPercent: number
  resetsAt: number | null
  limitWindowSeconds?: number | null
}

interface AntigravityQuota {
  group: string
  window: string
  remainingFraction: number
  resetTime: string | null
}

export function CountersPanel() {
  const t = useT()
  const locale = useLocaleTag()
  const serverId = useOptionalSettingsTargetServerId()
  const claude = useClaudeUsage()
  const codex = useCodexUsage()
  const grok = useGrokUsage()
  const antigravity = useQuery({
    queryKey: ['antigravity-usage', serverId ?? 'local'],
    queryFn: () =>
      invokeForOptionalServer<AntigravityQuota[]>(
        serverId,
        'get_antigravity_usage'
      ),
    retry: false,
    staleTime: 60_000,
  })
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 })
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  })
  const reset = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  })
  const missing = '—'
  const formatReset = (time: number | null) =>
    time != null && Number.isFinite(time) ? reset.format(time) : missing
  const windows = (
    session?: UsageWindow | null,
    weekly?: UsageWindow | null
  ) => [
    {
      label: session?.limitWindowSeconds
        ? `${session.limitWindowSeconds / 3600} h`
        : t('counters.session'),
      quota: session,
    },
    { label: t('counters.week'), quota: weekly },
  ]
  const renderUsage = (
    name: string,
    query: typeof claude | typeof codex | typeof grok
  ) => {
    const data = query.data
    const plan = data && formatPlanName(data.planType)
    const account = plan ? `${name} · ${plan}` : name
    const rows = windows(data?.session, data?.weekly)
    if (name === 'Claude' && claude.data?.sonnetWeekly) {
      rows.push({
        label: `Sonnet · ${t('counters.week')}`,
        quota: claude.data.sonnetWeekly,
      })
    }
    const credits = name === 'Codex' ? codex.data?.creditsRemaining : null
    return (
      <tbody key={name}>
        {rows
          .filter(row => row.quota)
          .map(
            ({ label, quota }) =>
              quota && (
                <tr key={label}>
                  <td>{account}</td>
                  <td>{label}</td>
                  <td>{percent.format(quota.usedPercent / 100)}</td>
                  <td>{percent.format(1 - quota.usedPercent / 100)}</td>
                  <td>
                    {formatReset(
                      quota.resetsAt == null ? null : toEpochMs(quota.resetsAt)
                    )}
                  </td>
                </tr>
              )
          )}
        {credits != null && (
          <tr>
            <td>{account}</td>
            <td>{t('counters.credits')}</td>
            <td>{missing}</td>
            <td>{number.format(credits)}</td>
            <td>{missing}</td>
          </tr>
        )}
        {!rows.some(row => row.quota) && credits == null && (
          <tr>
            <td>{account}</td>
            <td colSpan={4} title={query.error?.message}>
              {t(query.isPending ? 'counters.loading' : 'counters.unavailable')}
            </td>
          </tr>
        )}
      </tbody>
    )
  }
  const sources = [claude, codex, antigravity, grok]
  return (
    <div className="h-full overflow-auto p-3">
      <Button
        size="sm"
        variant="outline"
        disabled={sources.some(source => source.isFetching)}
        onClick={() => {
          void Promise.allSettled(sources.map(source => source.refetch()))
        }}
      >
        {t('counters.refresh')}
      </Button>
      <table className="mt-3 w-full text-left text-xs [&_td]:p-2 [&_th]:p-2 [&_tr]:border-b">
        <thead>
          <tr>
            <th scope="col">{t('counters.account')}</th>
            <th scope="col">{t('counters.limit')}</th>
            <th scope="col">{t('counters.used')}</th>
            <th scope="col">{t('counters.remaining')}</th>
            <th scope="col">{t('counters.reset')}</th>
          </tr>
        </thead>
        {renderUsage('Claude', claude)}
        {renderUsage('Codex', codex)}
        <tbody>
          {antigravity.data?.map(quota => (
            <tr key={`${quota.group}-${quota.window}`}>
              <td>Antigravity · {quota.group}</td>
              <td>
                {quota.window === 'weekly'
                  ? t('counters.week')
                  : quota.window.replace(/^(\d+)h$/, '$1 h')}
              </td>
              <td>{percent.format(1 - quota.remainingFraction)}</td>
              <td>{percent.format(quota.remainingFraction)}</td>
              <td>
                {formatReset(
                  quota.resetTime ? Date.parse(quota.resetTime) : null
                )}
              </td>
            </tr>
          ))}
          {!antigravity.data?.length && (
            <tr>
              <td>Antigravity</td>
              <td colSpan={4} title={antigravity.error?.message}>
                {t(
                  antigravity.isPending
                    ? 'counters.loading'
                    : 'counters.unavailable'
                )}
              </td>
            </tr>
          )}
        </tbody>
        {renderUsage('Grok', grok)}
      </table>
    </div>
  )
}
