import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import { useT, type MessageKey } from '@/i18n'
import type {
  FileIconStyle,
  LogoStyle,
  StatusIconStyle,
} from '@/types/preferences'
import { InlineField } from '../InlineField'

interface ChoiceFieldProps<T extends string> {
  label: MessageKey
  description: MessageKey
  value: T
  options: readonly { value: T; label: MessageKey }[]
  onChange: (value: T) => void
}

function ChoiceField<T extends string>({
  label,
  description,
  value,
  options,
  onChange,
}: ChoiceFieldProps<T>) {
  const t = useT()
  return (
    <InlineField label={t(label)} description={t(description)}>
      <Select value={value} onValueChange={next => onChange(next as T)}>
        <SelectTrigger aria-label={t(label)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(option => (
            <SelectItem key={option.value} value={option.value}>
              {t(option.label)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </InlineField>
  )
}

const LOGO_OPTIONS = [
  { value: 'mono', label: 'appearance.logoStyleMono' },
  { value: 'brand', label: 'appearance.logoStyleBrand' },
] as const satisfies readonly { value: LogoStyle; label: MessageKey }[]

const FILE_ICON_OPTIONS = [
  { value: 'mono', label: 'appearance.fileIconStyleMono' },
  { value: 'vscode', label: 'appearance.fileIconStyleVscode' },
] as const satisfies readonly { value: FileIconStyle; label: MessageKey }[]

const STATUS_OPTIONS = [
  { value: 'dots', label: 'appearance.statusIconStyleDots' },
  { value: 'icons', label: 'appearance.statusIconStyleIcons' },
] as const satisfies readonly { value: StatusIconStyle; label: MessageKey }[]

/** Client-local icon choices: agent logos, file icons, status, project colours. */
export function IconStylesFields() {
  const t = useT()
  const { preferences, update } = useClientPreferences()

  return (
    <>
      <ChoiceField<LogoStyle>
        label="appearance.logoStyle"
        description="appearance.logoStyleDescription"
        value={preferences.logo_style}
        options={LOGO_OPTIONS}
        onChange={logo_style => update({ logo_style })}
      />
      <ChoiceField<FileIconStyle>
        label="appearance.fileIconStyle"
        description="appearance.fileIconStyleDescription"
        value={preferences.file_icon_style}
        options={FILE_ICON_OPTIONS}
        onChange={file_icon_style => update({ file_icon_style })}
      />
      <ChoiceField<StatusIconStyle>
        label="appearance.statusIconStyle"
        description="appearance.statusIconStyleDescription"
        value={preferences.status_icon_style}
        options={STATUS_OPTIONS}
        onChange={status_icon_style => update({ status_icon_style })}
      />
      <InlineField
        label={t('appearance.projectColorsAuto')}
        description={t('appearance.projectColorsAutoDescription')}
      >
        <Switch
          aria-label={t('appearance.projectColorsAuto')}
          checked={preferences.project_colors_auto}
          onCheckedChange={project_colors_auto =>
            update({ project_colors_auto })
          }
        />
      </InlineField>
    </>
  )
}
