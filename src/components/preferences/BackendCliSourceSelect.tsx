import { useT } from '@/i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface BackendCliSourceSelectProps {
  value: 'jean' | 'path'
  onValueChange: (value: 'jean' | 'path') => void
  backendName: string
  managedDescription?: string
  path: string | null | undefined
  pathVersion?: string | null
  pathFound: boolean
}

export function BackendCliSourceSelect({
  value,
  onValueChange,
  backendName,
  managedDescription,
  path,
  pathVersion,
  pathFound,
}: BackendCliSourceSelectProps) {
  const t = useT()
  const managedHint =
    managedDescription ?? t('cli.managedHint', { name: backendName })
  const pathHint = pathFound
    ? (path ?? undefined)
    : t('cli.notOnPath', { name: backendName })

  return (
    <Select
      value={value}
      onValueChange={next => {
        if (next === 'jean' || next === 'path') onValueChange(next)
      }}
    >
      <SelectTrigger
        aria-label={t('cli.sourceAria', { name: backendName })}
        title={value === 'jean' ? managedHint : pathHint}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="jean" title={managedHint}>
          {t('cli.jeanManaged')}
        </SelectItem>
        <SelectItem value="path" disabled={!pathFound} title={pathHint}>
          {t('cli.systemPath')}
          {!pathFound
            ? ` (${t('cli.notFound')})`
            : pathVersion
              ? ` (${pathVersion})`
              : ''}
        </SelectItem>
      </SelectContent>
    </Select>
  )
}
