import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useTheme } from '@/hooks/use-theme'
import { usePreferences, usePatchPreferences } from '@/services/preferences'
import {
  uiFontOptions,
  chatFontOptions,
  fontWeightOptions,
  syntaxThemeDarkOptions,
  syntaxThemeLightOptions,
  terminalBackgroundOptions,
  FONT_SIZE_DEFAULT,
  FONT_WEIGHT_DEFAULT,
  uiFontScaleTicks,
  chatFontScaleTicks,
  zoomLevelTicks,
  type UIFont,
  type ChatFont,
  type FontWeight,
  type SyntaxTheme,
  type TerminalBackgroundMode,
} from '@/types/preferences'
import { getModifierSymbol, isClientMacOS } from '@/lib/platform'
import { invoke } from '@/lib/transport'
import { toast } from 'sonner'
import { Input } from '@/components/ui/input'
import { isValidHex } from '@/lib/terminal-theme'
import { Button } from '@/components/ui/button'
import { serializeCustomTheme } from '@/lib/custom-themes'
import { copyToClipboard, readFromClipboard } from '@/lib/clipboard'
import { isClippingFilename, readClipping } from '@/lib/macos-clipping'
import { importThemeFiles, type ThemeFile } from '@/lib/vscode-themes'
import { THEME_PRESETS } from '@/lib/theme-presets'
import { generateId } from '@/lib/uuid'
import { readClientPreferences } from '@/lib/client-preferences'
import { useClientPreferences } from '@/hooks/useClientPreferences'
import { useClientZoom } from '@/lib/client-zoom'
import { SettingsSection } from '../SettingsSection'
import { ThemeColourEditor } from './ThemeColourEditor'
import { IconStylesFields } from './IconStylesFields'
import { InlineField } from '../InlineField'
import {
  LOCALES,
  translate,
  useLocale,
  useT,
  type LocalePreference,
  type MessageKey,
} from '@/i18n'

const ScalingField: React.FC<{
  label: string
  description?: string
  children: React.ReactNode
}> = ({ label, description, children }) => (
  <div className="space-y-2">
    <div className="space-y-0.5">
      <Label className="text-sm text-foreground">{label}</Label>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
    </div>
    {children}
  </div>
)

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const modKey = getModifierSymbol()
const TERMINAL_BACKGROUND_LABELS: Record<string, MessageKey> = {
  auto: 'appearance.terminalAuto',
  light: 'appearance.light',
  dark: 'appearance.dark',
  custom: 'appearance.customColor',
}
const FONT_WEIGHT_LABELS: Record<string, MessageKey> = {
  light: 'appearance.weightLight',
  normal: 'appearance.weightNormal',
  medium: 'appearance.weightMedium',
}
const UI_FONT_LABELS: Record<string, MessageKey> = {
  system: 'appearance.systemDefault',
}
const NO_CUSTOM_THEME = 'none'
const PRESET_PREFIX = 'preset:'

export const AppearancePane: React.FC = () => {
  const { theme, setTheme } = useTheme()
  const t = useT()
  const [locale, setLocale] = useLocale()
  const optionLabel = (
    labels: Record<string, MessageKey>,
    option: { value: string; label: string }
  ) => {
    const key = labels[option.value]
    return key ? t(key) : option.label
  }
  const { data: preferences } = usePreferences()
  const patchPreferences = usePatchPreferences()
  const [isVibrancyPending, setIsVibrancyPending] = useState(false)

  // Zoom is client-local (issue #622) — not written to shared AppPreferences.
  // Commit-only slider updates avoid flickering the webview during drag.
  const hasPreferences = preferences != null
  const zoomSeed = useMemo(
    () =>
      preferences
        ? {
            zoom_level: preferences.zoom_level,
            mobile_zoom_level: preferences.mobile_zoom_level,
            sync_zoom_levels: preferences.sync_zoom_levels,
          }
        : null,
    [
      preferences?.zoom_level,
      preferences?.mobile_zoom_level,
      preferences?.sync_zoom_levels,
      hasPreferences,
    ]
  )
  const {
    zoom_level: desktopZoom,
    mobile_zoom_level: savedMobileZoom,
    sync_zoom_levels: syncZoomLevels,
    updateZoom,
  } = useClientZoom(zoomSeed)
  const [localDesktopZoom, setLocalDesktopZoom] = useState<number | null>(null)
  const [localMobileZoom, setLocalMobileZoom] = useState<number | null>(null)
  const desktopZoomValue = localDesktopZoom ?? desktopZoom
  const mobileZoomValue = syncZoomLevels
    ? desktopZoomValue
    : (localMobileZoom ?? savedMobileZoom)

  const handleThemeChange = useCallback(
    async (value: 'light' | 'dark' | 'system') => {
      setTheme(value)
      patchPreferences.mutate({ theme: value })
    },
    [setTheme, patchPreferences]
  )

  const { preferences: clientPreferences, update: updateClientPreferences } =
    useClientPreferences()
  const themeFileInputRef = useRef<HTMLInputElement>(null)
  // Presets already in use show once, as a stored theme.
  const availablePresets = useMemo(
    () =>
      THEME_PRESETS.filter(
        preset =>
          !clientPreferences.custom_themes.some(t => t.name === preset.name)
      ),
    [clientPreferences.custom_themes]
  )

  const handleCustomThemeImport = useCallback(
    (files: ThemeFile[]) => {
      const { themes, errors } = importThemeFiles(files)
      if (themes.length > 0) {
        let { custom_themes } = readClientPreferences()
        let selected = ''
        for (const imported of themes) {
          // Re-importing a theme with the same name updates it in place.
          const existing = custom_themes.find(t => t.name === imported.name)
          const theme = existing ? { ...imported, id: existing.id } : imported
          custom_themes = existing
            ? custom_themes.map(t => (t.id === existing.id ? theme : t))
            : [...custom_themes, theme]
          selected = theme.id
        }
        updateClientPreferences({ custom_themes, custom_theme: selected })
        toast.success(
          themes.length === 1
            ? translate('appearance.importedTheme', {
                name: themes[0]?.name ?? '',
              })
            : translate('appearance.importedThemes', { count: themes.length })
        )
      }
      if (errors.length > 0) {
        toast.error(translate('appearance.couldNotImportTheme'), {
          description: errors.join('\n'),
        })
      }
    },
    [updateClientPreferences]
  )

  const handleCustomThemeSelect = useCallback(
    (value: string) => {
      if (value === NO_CUSTOM_THEME) {
        updateClientPreferences({ custom_theme: null })
        return
      }
      if (!value.startsWith(PRESET_PREFIX)) {
        updateClientPreferences({ custom_theme: value })
        return
      }
      // A preset is copied into the stored themes on first use, so it
      // persists, exports and boots like an imported theme.
      const preset = THEME_PRESETS.find(
        p => p.name === value.slice(PRESET_PREFIX.length)
      )
      if (!preset) return
      const { custom_themes } = readClientPreferences()
      const existing = custom_themes.find(t => t.name === preset.name)
      if (existing) {
        updateClientPreferences({ custom_theme: existing.id })
        return
      }
      const theme = { ...preset, id: generateId() }
      updateClientPreferences({
        custom_themes: [...custom_themes, theme],
        custom_theme: theme.id,
      })
    },
    [updateClientPreferences]
  )

  const handleCustomThemePaste = useCallback(async () => {
    let text: string
    try {
      text = await readFromClipboard()
    } catch (error) {
      toast.error(translate('appearance.couldNotReadClipboard'), {
        description: getErrorMessage(error),
      })
      return
    }
    if (!text.trim()) {
      toast.error(translate('appearance.clipboardIsEmpty'), {
        description: translate('appearance.copyTheThemeJsonThen'),
      })
      return
    }
    handleCustomThemeImport([{ fileName: 'Clipboard', text }])
  }, [handleCustomThemeImport])

  const handleCustomThemeExport = useCallback(async () => {
    const { custom_themes, custom_theme } = readClientPreferences()
    const theme = custom_themes.find(t => t.id === custom_theme)
    if (!theme) return
    try {
      await copyToClipboard(serializeCustomTheme(theme))
      toast.success(translate('appearance.copiedTheme', { name: theme.name }))
    } catch (error) {
      toast.error(translate('appearance.couldNotCopyTheme'), {
        description: getErrorMessage(error),
      })
    }
  }, [])

  const handleCustomThemeRemove = useCallback(() => {
    const { custom_themes, custom_theme } = readClientPreferences()
    updateClientPreferences({
      custom_themes: custom_themes.filter(t => t.id !== custom_theme),
      custom_theme: null,
    })
  }, [updateClientPreferences])

  const handleFontSizeChange = useCallback(
    (field: 'ui_font_size' | 'chat_font_size', value: number) => {
      if (!isNaN(value) && value > 0) {
        patchPreferences.mutate({ [field]: value })
      }
    },
    [patchPreferences]
  )

  const handleZoomCommit = useCallback(
    (target: 'desktop' | 'mobile', value: number) => {
      if (target === 'desktop') {
        setLocalDesktopZoom(null)
        updateZoom(
          syncZoomLevels
            ? { zoom_level: value, mobile_zoom_level: value }
            : { zoom_level: value }
        )
      } else {
        setLocalMobileZoom(null)
        updateZoom({ mobile_zoom_level: value })
      }
    },
    [syncZoomLevels, updateZoom]
  )

  const handleSyncZoomLevelsChange = useCallback(
    (checked: boolean | 'indeterminate') => {
      const shouldSync = checked === true
      setLocalDesktopZoom(null)
      setLocalMobileZoom(null)
      updateZoom({
        sync_zoom_levels: shouldSync,
        mobile_zoom_level: desktopZoom,
      })
    },
    [desktopZoom, updateZoom]
  )

  const handleFontChange = useCallback(
    (field: 'ui_font' | 'chat_font', value: UIFont | ChatFont) => {
      patchPreferences.mutate({ [field]: value })
    },
    [patchPreferences]
  )

  const handleFontWeightChange = useCallback(
    (value: FontWeight) => {
      patchPreferences.mutate({ font_weight: value })
    },
    [patchPreferences]
  )

  const handleSyntaxThemeChange = useCallback(
    (field: 'syntax_theme_dark' | 'syntax_theme_light', value: SyntaxTheme) => {
      patchPreferences.mutate({ [field]: value })
    },
    [patchPreferences]
  )

  const handleTerminalBackgroundModeChange = useCallback(
    (value: TerminalBackgroundMode) => {
      patchPreferences.mutate({ terminal_background: value })
    },
    [patchPreferences]
  )

  // Custom terminal color: keep an uncommitted draft so the hex field can be
  // typed into character by character, and debounce persistence so dragging
  // the native color picker does not flood the backend with disk writes.
  const terminalMode = preferences?.terminal_background ?? 'auto'
  const savedCustomColor = preferences?.terminal_background_custom ?? null
  const [customColorDraft, setCustomColorDraft] = useState<string | null>(null)
  const customSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const customColorValue = customColorDraft ?? savedCustomColor ?? ''

  // Drop the draft whenever the mode is no longer "custom" so the field
  // re-syncs to the saved value next time it is shown.
  useEffect(() => {
    if (terminalMode !== 'custom') setCustomColorDraft(null)
  }, [terminalMode])

  useEffect(() => {
    return () => {
      if (customSaveTimer.current) clearTimeout(customSaveTimer.current)
    }
  }, [])

  const scheduleCustomColorSave = useCallback(
    (value: string | null) => {
      if (customSaveTimer.current) clearTimeout(customSaveTimer.current)
      customSaveTimer.current = setTimeout(() => {
        customSaveTimer.current = null
        patchPreferences.mutate({ terminal_background_custom: value })
      }, 200)
    },
    [patchPreferences]
  )

  const handleCustomColorPick = useCallback(
    (value: string) => {
      setCustomColorDraft(value)
      scheduleCustomColorSave(value)
    },
    [scheduleCustomColorSave]
  )

  const handleCustomColorText = useCallback(
    (value: string) => {
      setCustomColorDraft(value)
      const trimmed = value.trim()
      if (trimmed === '') {
        scheduleCustomColorSave(null)
      } else if (isValidHex(trimmed)) {
        scheduleCustomColorSave(trimmed)
      }
    },
    [scheduleCustomColorSave]
  )

  const handleCustomColorBlur = useCallback(() => {
    if (customSaveTimer.current) {
      clearTimeout(customSaveTimer.current)
      customSaveTimer.current = null
    }
    const trimmed = (customColorDraft ?? '').trim()
    if (customColorDraft !== null) {
      if (trimmed === '') {
        patchPreferences.mutate({ terminal_background_custom: null })
      } else if (isValidHex(trimmed)) {
        patchPreferences.mutate({ terminal_background_custom: trimmed })
      }
    }
    // Resync the field to the persisted value (discards invalid drafts).
    setCustomColorDraft(null)
  }, [customColorDraft, patchPreferences])

  const handleVibrancyChange = useCallback(
    async (checked: boolean) => {
      const previous = preferences?.window_vibrancy ?? false
      if (checked === previous) return

      setIsVibrancyPending(true)
      try {
        await patchPreferences.mutateAsync({ window_vibrancy: checked })
      } catch {
        setIsVibrancyPending(false)
        return
      }

      try {
        await invoke('set_window_vibrancy', { enabled: checked })
      } catch (error) {
        try {
          await invoke('set_window_vibrancy', { enabled: previous })
          await patchPreferences.mutateAsync({ window_vibrancy: previous })
        } catch (rollbackError) {
          toast.error(translate('appearance.windowTransparencyWasNotApplied'), {
            description: getErrorMessage(rollbackError),
          })
          return
        }

        toast.error(translate('appearance.windowTransparencyWasNotApplied2'), {
          description: getErrorMessage(error),
        })
      } finally {
        setIsVibrancyPending(false)
      }
    },
    [patchPreferences, preferences?.window_vibrancy]
  )

  return (
    <div className="space-y-10">
      <SettingsSection
        title={t('appearance.theme')}
        anchorId="pref-appearance-section-theme"
      >
        <InlineField
          label={t('language.label')}
          description={t('language.description')}
        >
          <Select
            value={locale}
            onValueChange={value => setLocale(value as LocalePreference)}
          >
            <SelectTrigger aria-label={t('language.label')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="system">{t('language.system')}</SelectItem>
              {LOCALES.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        <InlineField
          label={t('appearance.colorTheme')}
          description={t('appearance.chooseYourPreferredColorScheme')}
        >
          <Select
            value={theme}
            onValueChange={handleThemeChange}
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectTheme')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">{t('appearance.light')}</SelectItem>
              <SelectItem value="dark">{t('appearance.dark')}</SelectItem>
              <SelectItem value="system">{t('appearance.system')}</SelectItem>
            </SelectContent>
          </Select>
        </InlineField>

        <InlineField
          layout="stacked"
          label={t('appearance.customTheme')}
          description={t('appearance.presetOrImportedJeanVs')}
        >
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={clientPreferences.custom_theme ?? NO_CUSTOM_THEME}
              onValueChange={handleCustomThemeSelect}
            >
              <SelectTrigger className="w-full sm:w-80">
                <SelectValue placeholder={t('appearance.none')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CUSTOM_THEME}>
                  {t('appearance.none')}
                </SelectItem>
                {clientPreferences.custom_themes.map(custom => (
                  <SelectItem key={custom.id} value={custom.id}>
                    {custom.name}
                  </SelectItem>
                ))}
                {availablePresets.length > 0 && (
                  <>
                    <SelectSeparator />
                    <SelectGroup>
                      <SelectLabel>{t('appearance.presets')}</SelectLabel>
                      {availablePresets.map(preset => (
                        <SelectItem
                          key={preset.name}
                          value={`${PRESET_PREFIX}${preset.name}`}
                        >
                          {preset.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </>
                )}
              </SelectContent>
            </Select>
            <input
              ref={themeFileInputRef}
              type="file"
              accept="application/json,.json,.jsonc,.textClipping"
              multiple
              className="hidden"
              onChange={async e => {
                const files = [...(e.target.files ?? [])]
                e.target.value = ''
                if (files.length === 0) return
                handleCustomThemeImport(
                  await Promise.all(
                    files.map(async file => ({
                      fileName: file.name,
                      text:
                        (isClippingFilename(file.name)
                          ? readClipping(
                              new Uint8Array(await file.arrayBuffer())
                            )
                          : undefined) ?? (await file.text()),
                    }))
                  )
                )
              }}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => themeFileInputRef.current?.click()}
            >
              {t('appearance.import')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleCustomThemePaste()}
            >
              {t('appearance.paste')}
            </Button>
            {clientPreferences.custom_theme && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCustomThemeExport()}
                >
                  {t('appearance.export')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCustomThemeRemove}
                >
                  {t('appearance.remove')}
                </Button>
              </>
            )}
          </div>
        </InlineField>

        <InlineField
          layout="stacked"
          label={t('appearance.themeColours')}
          description={t('appearance.themeColoursDescription')}
        >
          <ThemeColourEditor />
        </InlineField>

        <IconStylesFields />

        <InlineField
          label={t('appearance.syntaxThemeDark')}
          description={t('appearance.highlightingThemeForCodeIn')}
        >
          <Select
            value={preferences?.syntax_theme_dark ?? 'vitesse-black'}
            onValueChange={value =>
              handleSyntaxThemeChange('syntax_theme_dark', value as SyntaxTheme)
            }
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectTheme')} />
            </SelectTrigger>
            <SelectContent>
              {syntaxThemeDarkOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        <InlineField
          label={t('appearance.syntaxThemeLight')}
          description={t('appearance.highlightingThemeForCodeIn2')}
        >
          <Select
            value={preferences?.syntax_theme_light ?? 'github-light'}
            onValueChange={value =>
              handleSyntaxThemeChange(
                'syntax_theme_light',
                value as SyntaxTheme
              )
            }
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectTheme')} />
            </SelectTrigger>
            <SelectContent>
              {syntaxThemeLightOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        {isClientMacOS && (
          <InlineField
            label={t('appearance.windowTransparency')}
            description={t('appearance.translucentWindowWithDesktopBlur')}
            help={t('appearance.usesSignificantGpuAndCan')}
          >
            <Switch
              aria-label={t('appearance.windowTransparency')}
              checked={preferences?.window_vibrancy ?? false}
              onCheckedChange={handleVibrancyChange}
              disabled={patchPreferences.isPending || isVibrancyPending}
            />
          </InlineField>
        )}

        <InlineField
          label={t('appearance.finishedSessionAnimation')}
          description={t('appearance.bellAnimationOnTheFinished')}
        >
          <Switch
            aria-label={t('appearance.finishedSessionAnimation')}
            checked={preferences?.finished_session_animation_enabled ?? true}
            onCheckedChange={checked =>
              patchPreferences.mutate({
                finished_session_animation_enabled: checked,
              })
            }
            disabled={patchPreferences.isPending}
          />
        </InlineField>

        <InlineField
          label={t('appearance.terminalBackground')}
          description={t('appearance.pickABackgroundColorFor')}
        >
          <Select
            value={terminalMode}
            onValueChange={value =>
              handleTerminalBackgroundModeChange(
                value as TerminalBackgroundMode
              )
            }
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.select')} />
            </SelectTrigger>
            <SelectContent>
              {terminalBackgroundOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {optionLabel(TERMINAL_BACKGROUND_LABELS, option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        {terminalMode === 'custom' && (
          <InlineField
            label={t('appearance.customTerminalColor')}
            description={t('appearance.chooseAnyColorYouLike')}
          >
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={
                  isValidHex(customColorValue) ? customColorValue : '#101010'
                }
                onChange={e => handleCustomColorPick(e.target.value)}
                className="h-9 w-12 cursor-pointer rounded border"
                aria-label={t('appearance.pickTerminalBackgroundColor')}
              />
              <Input
                value={customColorValue}
                onChange={e => handleCustomColorText(e.target.value)}
                onBlur={handleCustomColorBlur}
                placeholder="#101010"
                className="font-mono"
                spellCheck={false}
              />
            </div>
          </InlineField>
        )}
      </SettingsSection>

      <SettingsSection
        title={t('appearance.fonts')}
        anchorId="pref-appearance-section-fonts"
      >
        <InlineField
          label={t('appearance.uiFont')}
          description={t('appearance.fontForInterfaceText')}
        >
          <Select
            value={preferences?.ui_font ?? 'geist'}
            onValueChange={value =>
              handleFontChange('ui_font', value as UIFont)
            }
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectFont')} />
            </SelectTrigger>
            <SelectContent>
              {uiFontOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {optionLabel(UI_FONT_LABELS, option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        <InlineField
          label={t('appearance.chatFont')}
          description={t('appearance.fontForChatMessages')}
        >
          <Select
            value={preferences?.chat_font ?? 'jetbrains-mono'}
            onValueChange={value =>
              handleFontChange('chat_font', value as ChatFont)
            }
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectFont')} />
            </SelectTrigger>
            <SelectContent>
              {chatFontOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>

        <InlineField
          label={t('appearance.fontWeight')}
          description={t('appearance.textWeightForUiAnd')}
          help={t('appearance.lightSoftensEmphasisForLong')}
        >
          <Select
            value={preferences?.font_weight ?? FONT_WEIGHT_DEFAULT}
            onValueChange={value => handleFontWeightChange(value as FontWeight)}
            disabled={patchPreferences.isPending}
          >
            <SelectTrigger>
              <SelectValue placeholder={t('appearance.selectWeight')} />
            </SelectTrigger>
            <SelectContent>
              {fontWeightOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  {optionLabel(FONT_WEIGHT_LABELS, option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InlineField>
        <div className="space-y-1 rounded-lg border border-border p-3">
          <p className="font-sans text-sm">{t('appearance.fontPreviewUi')}</p>
          <p className="font-mono">{t('appearance.fontPreviewChat')}</p>
        </div>
      </SettingsSection>
      <SettingsSection
        title={t('appearance.scaling')}
        anchorId="pref-appearance-section-scaling"
      >
        <ScalingField
          label={t('appearance.uiFontScaling')}
          description={t('appearance.increaseOrDecreaseTheSize')}
        >
          <Slider
            ticks={uiFontScaleTicks}
            value={preferences?.ui_font_size ?? FONT_SIZE_DEFAULT}
            onValueChange={value => handleFontSizeChange('ui_font_size', value)}
            disabled={patchPreferences.isPending}
          />
        </ScalingField>

        <ScalingField
          label={t('appearance.chatFontScaling')}
          description={t('appearance.increaseOrDecreaseTheSize2')}
        >
          <Slider
            ticks={chatFontScaleTicks}
            value={preferences?.chat_font_size ?? FONT_SIZE_DEFAULT}
            onValueChange={value =>
              handleFontSizeChange('chat_font_size', value)
            }
            disabled={patchPreferences.isPending}
          />
        </ScalingField>

        <div className="flex items-center gap-2">
          <Checkbox
            id="sync-zoom-levels"
            checked={syncZoomLevels}
            onCheckedChange={handleSyncZoomLevelsChange}
          />
          <Label htmlFor="sync-zoom-levels" className="cursor-pointer text-sm">
            {t('appearance.syncDesktopAndMobileScaling')}
          </Label>
        </div>

        <ScalingField
          label={t('appearance.desktopZoomLevel')}
          description={t('appearance.interfaceSizeOnThisDevice')}
        >
          <Slider
            ticks={zoomLevelTicks}
            value={desktopZoomValue}
            onValueChange={setLocalDesktopZoom}
            onValueCommit={value => handleZoomCommit('desktop', value)}
          />
          <p className="text-xs text-muted-foreground">
            {t('appearance.zoomHelp', { mod: modKey })}
          </p>
        </ScalingField>

        <ScalingField
          label={t('appearance.mobileZoomLevel')}
          description={
            syncZoomLevels
              ? t('appearance.syncedWithTheDesktopZoom')
              : t('appearance.adjustTheInterfaceSizeOn')
          }
        >
          <Slider
            ticks={zoomLevelTicks}
            value={mobileZoomValue}
            onValueChange={setLocalMobileZoom}
            onValueCommit={value => handleZoomCommit('mobile', value)}
            disabled={syncZoomLevels}
          />
        </ScalingField>
      </SettingsSection>
    </div>
  )
}
